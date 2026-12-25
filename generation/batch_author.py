"""batch_author.py — coordinate lesson passes in fresh Cline CLI tasks.

The batch is the coordinator, not an author. Before each pass task it renders the
active pass file from the run KV store; the task reads that rendered file, follows
the pass, and stops. The batch advances only after the pass checkpoint exists,
retries a failed pass once, and stops for review after a second failure.

Commands:
  python generation/batch_author.py pass --track tracks/Kids --lessons 1-3 --pass 2 --kv-id ID
      one pass only, sequentially per lesson; prerequisites must already exist.
  python generation/batch_author.py lessons --track tracks/Kids --lessons 1-3 --kv-id ID
      Passes 0-3 sequentially for each requested lesson.
  python generation/batch_author.py track --track tracks/Kids --kv-id ID
      every roadmap lesson sequentially, skipping completed passes.

Options:
  --kv-id ID        VS Code task ID whose .cline-summaries/<taskId>/kv.json is the run KV store
  --start-delay S   seconds between pass launches (default 2)
  --max-backoff S   cap for rate-limit backoff (default 300)
  --no-commit       pass --no-commit to Pass 3; skip the index commit
  --no-index        do not run the index build at all (Pass 3 and the final batch step)

Every CLI task receives CLINE_CLI_RULES.md followed by generation/cline-system.md and
`.clinerules/KV-PERSISTENCE.md` through `--system`. The CLI-specific rules start the prompt;
the shared identity follows them, then the KV persistence rule. The CLI is launched through
node (`node_modules/cline/bin/cline`) when available, so the prompt bypasses the Windows
`.cmd` shim's 8191-char command-line limit.

Exit 0 = every requested lesson reached its final checkpoint, 1 = failure/halt.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

from checks.pron_spans import swap_spans, write_span_scrape
from checks.trackpaths import ROOT, lesson_paths, roadmap_lesson_numbers, track_rel

TOOLS_DIR = ROOT / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))
from resolver_mcp import kv_path_for_task_id, load_kv_file, render_resolved_file

LOGS = ROOT / "batch logs"
LOGS.mkdir(exist_ok=True)
RUN_STAMP = time.strftime("%Y-%m-%d_%H%M%S")
RUN_LOG_DIR = LOGS / RUN_STAMP
KV_FILE: Path | None = None


def resolve_cline_command() -> list[str]:
    """Argv prefix that launches the Cline CLI.

    On Windows `shutil.which("cline")` finds the npm `.cmd` shim, whose command
    line goes through cmd.exe and is capped at 8191 chars - shorter than the
    ~9k `--system` prompt. When node and the npm package's node entry beside the
    shim exist, launch that entry with node instead; the prompt then travels
    straight to CreateProcess (32767 chars).
    """
    shim = shutil.which("cline")
    if not shim:
        return []
    node = shutil.which("node")
    shim_path = Path(shim)
    if node:
        entry = shim_path.parent / "node_modules" / "cline" / "bin" / "cline"
        if entry.is_file():
            return [node, str(entry)]
    return [shim]


CLINE_CMD: list[str] = resolve_cline_command()
CLI_RULES = ROOT / "CLINE_CLI_RULES.md"
SYSTEM_PROMPT = ROOT / "generation" / "cline-system.md"
KV_RULES = ROOT / ".clinerules" / "KV-PERSISTENCE.md"
PASS_FILES = {
    0: ROOT / "generation" / "pass-0-grammar.md",
    1: ROOT / "generation" / "pass-1-teaching-prose.md",
    2: ROOT / "generation" / "pass-2-media-and-activities.md",
    3: ROOT / "generation" / "pass-3-layout-and-verification.md",
}
PASS1_PRONUNCIATION_FILE = ROOT / "generation" / "pass-1-pronunciation.md"


def load_system_prompt() -> str:
    """The repository-owned prompt used by every batch CLI task.

    `-s` replaces Cline's whole default prompt, including its environment
    interpolation. The CLI-specific rules are prepended to the shared identity
    and environment template, followed by the shared KV persistence rule.
    """
    rules = CLI_RULES.read_text(encoding="utf-8").strip()
    kv_rules = KV_RULES.read_text(encoding="utf-8").strip()
    prompt = (
        rules
        + "\n\n"
        + SYSTEM_PROMPT.read_text(encoding="utf-8").strip()
        + "\n\n"
        + kv_rules
    )
    values = {
        "{{PLATFORM_NAME}}": sys.platform,
        "{{CURRENT_DATE}}": time.strftime("%Y-%m-%d"),
        "{{CWD}}": str(ROOT),
    }
    for token, value in values.items():
        prompt = prompt.replace(token, value)
    return prompt


def _marker(path: Path, kind: str, track: str, number: int) -> Path:
    return path / f".{kind}_{slug(track)}_{number:02d}"


def cleanup_logs() -> None:
    """Apply batch logs/README.md: seven days maximum, or once the same work is fixed."""
    if not LOGS.exists():
        return
    resolved = set()
    for directory in LOGS.iterdir():
        if not directory.is_dir():
            continue
        for marker in directory.glob(".fixed_*"):
            resolved.add(marker.name[len(".fixed_"):])
    current = RUN_LOG_DIR.resolve() if RUN_LOG_DIR.exists() else RUN_LOG_DIR.absolute()
    for directory in LOGS.iterdir():
        if not directory.is_dir():
            continue
        if directory.resolve() == current:
            continue
        try:
            age = time.time() - directory.stat().st_mtime
        except FileNotFoundError:
            continue
        failed = [p.name[len(".failed_"):] for p in directory.glob(".failed_*")]
        fixed_now = bool(failed) and all(item in resolved for item in failed)
        if age > 7 * 86400 or fixed_now:
            shutil.rmtree(directory, ignore_errors=True)
            continue
        for marker in directory.glob(".failed_*"):
            if marker.name[len(".failed_"):] in resolved:
                try:
                    marker.unlink()
                except FileNotFoundError:
                    pass


def mark_failed(log: Path, track: str, number: int) -> None:
    RUN_LOG_DIR.mkdir(exist_ok=True)
    try:
        log.parent.joinpath(_marker(Path("."), "failed", track, number).name).touch()
    except OSError:
        pass


def mark_fixed(log: Path, track: str, number: int) -> None:
    RUN_LOG_DIR.mkdir(exist_ok=True)
    try:
        log.parent.joinpath(_marker(Path("."), "fixed", track, number).name).touch()
    except OSError:
        pass
    cleanup_logs()


def note_batch(track: str) -> None:
    """One small identity file per run; logs themselves are never read for guidance."""
    RUN_LOG_DIR.mkdir(exist_ok=True)
    meta = RUN_LOG_DIR / "batch.json"
    if meta.exists():
        return
    def digest(path: Path) -> str:
        try:
            return hashlib.sha256(path.read_bytes()).hexdigest()[:16]
        except OSError:
            return ""

    data = {
        "started": time.strftime("%Y-%m-%d %H:%M:%S"),
        "track": track_rel(track),
        "command": sys.argv,
        "generator_sha256": digest(ROOT / "LESSON_GENERATOR.md"),
        "cli_rules_sha256": digest(CLI_RULES),
        "system_prompt_sha256": digest(SYSTEM_PROMPT),
        "kv_persistence_sha256": digest(KV_RULES),
        "prompt_sha256": {
            name: digest(ROOT / "generation" / name)
            for name in (
                "pass-1-teaching-prose.md",
                "pass-1-pronunciation.md",
                "pass-2-media-and-activities.md",
                "pass-3-layout-and-verification.md",
            )
        },
        "check_sha256": {
            name: digest(ROOT / "generation" / "checks" / name)
            for name in ("finalize_pass3.py", "pass2_audit.py")
        },
    }
    try:
        head = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "HEAD"],
                              capture_output=True, text=True)
        data["commit"] = head.stdout.strip() if head.returncode == 0 else ""
    except Exception:
        data["commit"] = ""
    meta.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


cleanup_logs()


def parse_lessons(spec: str) -> list:
    out = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            out.update(range(int(a), int(b) + 1))
        else:
            out.add(int(part))
    if not out:
        raise ValueError("no lesson numbers in " + spec)
    return sorted(out)


def slug(text: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "-", text).strip("-") or "track"


def checkpoint(track: str, number: int, pass_n: int) -> bool:
    paths = lesson_paths(track, number)
    if pass_n == 0:
        return paths["pass0"].exists()
    if pass_n == 1:
        return paths["pass1"].exists()
    if pass_n == 2:
        return paths["final"].exists() or paths["pass2"].exists()
    return paths["final"].exists()


def remove_wip(track: str, number: int, pass_n: int) -> None:
    paths = lesson_paths(track, number)
    key = {0: "pass0", 1: "pass1_wip", 2: "pass2_wip", 3: "pass3_wip"}[pass_n]
    try:
        paths[key].unlink()
    except FileNotFoundError:
        pass
    if pass_n == 1:
        try:
            paths["pass1_words"].unlink()
        except FileNotFoundError:
            pass
    if pass_n == 3:
        try:
            paths["pass3_fail"].unlink()
        except FileNotFoundError:
            pass


def tail_text(path: Path, limit: int = 65536) -> str:
    try:
        with path.open("rb") as handle:
            handle.seek(0, os.SEEK_END)
            size = handle.tell()
            handle.seek(max(0, size - limit))
            return handle.read().decode("utf-8", errors="replace")
    except FileNotFoundError:
        return ""


def rate_limited(path: Path) -> bool:
    text = tail_text(path).lower()
    return bool(re.search(r"\b429\b|rate[ -]?limit|too many requests|quota exceeded|overloaded", text))


def extract_pass_kv(pass_n: int, track: str, number: int) -> None:
    commands = {0: ("roadmap",), 1: ("roadmap", "vocabulary")}.get(pass_n, ())
    if not commands:
        return
    if KV_FILE is None:
        raise RuntimeError("KV_FILE is not set")
    for command in commands:
        args = [
            sys.executable,
            str(ROOT / "generation" / "checks" / "extract_kv.py"),
            command,
            "--track", track_rel(track),
            "--lesson", str(number),
            "--kv-file", str(KV_FILE),
        ]
        result = subprocess.run(
            args,
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        if result.returncode != 0:
            detail = (result.stderr or result.stdout).strip()
            raise RuntimeError(f"KV extraction failed for lesson {number} {command}: {detail}")


def pronunciation_display_available(store: dict) -> bool:
    value = store.get("PRONUNCIATION_DISPLAY")
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, (dict, list)):
        return bool(value)
    return True


def render_pass_file(pass_n: int, track: str, number: int, tag: str, stamp: str,
                     source: Path | None = None) -> Path:
    if KV_FILE is None:
        raise RuntimeError("KV_FILE is not set")
    source = source or PASS_FILES.get(pass_n)
    if source is None:
        raise ValueError(f"unknown pass: {pass_n}")
    store = load_kv_file(KV_FILE)
    if pass_n == 1:
        store.pop("LEVEL", None)
        store["PRONUNCIATION_DISPLAY_PRESENT"] = pronunciation_display_available(store)
    rendered = render_resolved_file(str(source), store, inline_containers=True)
    KV_FILE.parent.mkdir(parents=True, exist_ok=True)
    suffix = f"_{tag}" if tag else ""
    out = KV_FILE.parent / (
        f"rendered_pass{pass_n}_{RUN_STAMP}_{slug(track)}_lesson_{number:02d}{suffix}_{stamp}.md"
    )
    out.write_text(rendered, encoding="utf-8")
    return out


def start_task(track: str, number: int, pass_n: int, no_commit: bool = False,
               no_index: bool = False, tag: str = "", source_file: Path | None = None,
               display_name: str | None = None, extra_prompt: str = "",
               clean_wip: bool = True, extract_kv: bool = True) -> dict:
    paths = lesson_paths(track, number)
    directory = paths["dir"]
    note_batch(track)
    if clean_wip:
        remove_wip(track, number, pass_n)
    if extract_kv:
        extract_pass_kv(pass_n, track, number)
    stamp = time.strftime("%H%M%S")
    resolved_pass = render_pass_file(pass_n, track, number, tag, stamp, source=source_file)
    display = display_name or f"Pass {pass_n}"
    prompt = (
        f"Read {resolved_pass.as_posix()} and execute {display} for lesson {number} of "
        f"{track}. Lesson folder: {directory}."
    )
    if extra_prompt:
        prompt += " " + extra_prompt.strip()
    prompt += " Do only this pass."
    if no_commit:
        prompt += " When running finalize_pass3.py, pass --no-commit."
    if no_index:
        prompt += " When running finalize_pass3.py, pass --no-index."
    suffix = f"_{tag}" if tag else ""
    RUN_LOG_DIR.mkdir(exist_ok=True)
    log_path = RUN_LOG_DIR / f"{slug(track)}_lesson_{number:02d}_pass{pass_n}{suffix}_{stamp}.log"
    log = log_path.open("a", encoding="utf-8")
    log.write(f"\n=== {time.strftime('%Y-%m-%d %H:%M:%S')} pass={pass_n} ===\n")
    log.flush()
    child_env = os.environ.copy()
    if KV_FILE is not None:
        child_env["CLINE_KV_FILE"] = str(KV_FILE)
    proc = subprocess.Popen(
        CLINE_CMD + ["-y", "--system", load_system_prompt(), prompt],
        cwd=ROOT, env=child_env, stdout=log, stderr=subprocess.STDOUT,
        creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0),
    )
    log.close()
    return {"process": proc, "log": log_path, "pass": pass_n, "resolved_pass": resolved_pass}


def commit_index(track: str, no_commit: bool) -> int:
    if no_commit:
        return 0
    run = subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
    if run.returncode != 0:
        print("batch: index build failed")
        return 1
    subprocess.run(["git", "-C", str(ROOT), "add", "--", "lessons.json", "tracks.json"], check=False)
    if subprocess.run(["git", "-C", str(ROOT), "diff", "--cached", "--quiet"]).returncode == 0:
        print("batch: index already current")
        return 0
    msg = f"chore: refresh lesson index for {track}"
    commit = subprocess.run(["git", "-C", str(ROOT), "commit", "-m", msg], capture_output=True, text=True)
    if commit.returncode != 0:
        print(commit.stdout + commit.stderr)
        return 1
    print("batch: committed " + msg)
    return 0


def execute_task_stage(track: str, number: int, pass_n: int, label: str,
                       start_delay: float, max_backoff: int, success_check,
                       task_kwargs: dict, post_task=None) -> bool:
    failures = 0
    rate_retries = 0
    while True:
        proc = start_task(track, number, pass_n, **task_kwargs)
        code = proc["process"].wait()
        post_error = None
        if post_task is not None:
            try:
                post_task()
            except Exception as exc:
                post_error = exc
        if post_error is None and success_check():
            mark_fixed(proc["log"], track, number)
            try:
                proc["resolved_pass"].unlink(missing_ok=True)
            except OSError:
                pass
            print(f"lesson {number}: {label} complete")
            return True
        if rate_limited(proc["log"]):
            rate_retries += 1
            if rate_retries <= 5:
                delay = min(max_backoff, 15 * 2 ** (rate_retries - 1))
                print(f"lesson {number}: rate limited — backing off {delay}s")
                time.sleep(delay)
                continue
        failures += 1
        mark_failed(proc["log"], track, number)
        if post_error is not None:
            print(f"lesson {number}: {label} post-processing failed: {post_error}")
        if failures >= 2:
            print(f"lesson {number}: {label} failed twice — stopping for review")
            return False
        print(f"lesson {number}: {label} failed (exit {code}) — retrying once")
        time.sleep(start_delay)


def run_pass1_completion(track: str, number: int, words_file: Path) -> None:
    result = subprocess.run(
        [
            sys.executable,
            str(ROOT / "generation" / "checks" / "complete_pass1.py"),
            track_rel(track),
            str(number),
            "--words-file",
            str(words_file),
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if result.returncode != 0:
        detail = (result.stderr or result.stdout).strip()
        raise RuntimeError(f"Pass 1 completion failed: {detail}")


def pronunciation_temp_paths(track: str, number: int) -> tuple[Path, Path]:
    if KV_FILE is None:
        raise RuntimeError("KV_FILE is not set")
    base = f"pass1_pron_{slug(track)}_{number:02d}_{RUN_STAMP}"
    return KV_FILE.parent / f"{base}_spans.json", KV_FILE.parent / f"{base}_markup.txt"


def run_one_pass(track: str, number: int, pass_n: int, start_delay: float,
                 max_backoff: int, no_commit: bool, no_index: bool) -> bool:
    if checkpoint(track, number, pass_n):
        print(f"lesson {number}: pass {pass_n} already complete — skipped")
        return True
    prerequisites = {
        1: (0, "pass0"),
        2: (1, "pass1"),
        3: (2, "pass2"),
    }
    if pass_n in prerequisites:
        required, key = prerequisites[pass_n]
        if not checkpoint(track, number, required):
            print(f"lesson {number}: REFUSED — Pass {pass_n} needs {lesson_paths(track, number)[key]}")
            return False
    if pass_n == 1:
        paths = lesson_paths(track, number)

        def authoring_done() -> bool:
            return (
                paths["pass1"].exists()
                or (paths["pass1_wip"].exists() and paths["pass1_words"].exists())
            )

        if not execute_task_stage(
            track, number, 1, "pass 1", start_delay, max_backoff, authoring_done,
            dict(no_commit=no_commit, no_index=no_index, tag="p1"),
        ):
            return False
        if checkpoint(track, number, 1):
            return True
        if not pronunciation_display_available(load_kv_file(KV_FILE)):
            try:
                run_pass1_completion(track, number, paths["pass1_words"])
            except Exception as exc:
                print(f"lesson {number}: pass 1 completion failed: {exc}")
                return False
            if checkpoint(track, number, 1):
                print(f"lesson {number}: pass 1 complete (no pronunciation display)")
                return True
            print(f"lesson {number}: pass 1 completion did not produce {paths['pass1']}")
            return False
        span_input, markup_output = pronunciation_temp_paths(track, number)
        try:
            write_span_scrape(paths["pass1_wip"], span_input)
            markup_output.write_text("", encoding="utf-8")
        except Exception as exc:
            print(f"lesson {number}: could not prepare pronunciation spans: {exc}")
            return False
        extra = (
            f"Pronunciation span input: {span_input.as_posix()}. "
            f"Pronunciation replacement output: {markup_output.as_posix()}."
        )

        def finish_pronunciation() -> None:
            swapped = swap_spans(paths["pass1_wip"], span_input, markup_output)
            run_pass1_completion(track, number, paths["pass1_words"])
            print(f"lesson {number}: swapped {swapped} pronunciation span(s)")

        return execute_task_stage(
            track, number, 1, "pass 1b", start_delay, max_backoff,
            lambda: checkpoint(track, number, 1),
            dict(
                source_file=PASS1_PRONUNCIATION_FILE,
                display_name="Pass 1b pronunciation mapping",
                extra_prompt=extra,
                clean_wip=False,
                extract_kv=False,
                tag="p1b",
            ),
            post_task=finish_pronunciation,
        )
    return execute_task_stage(
        track, number, pass_n, f"pass {pass_n}", start_delay, max_backoff,
        lambda: checkpoint(track, number, pass_n),
        dict(no_commit=no_commit, no_index=no_index, tag=f"p{pass_n}"),
    )


def run_pass_batch(track: str, lessons: list, pass_n: int, start_delay: float,
                   max_backoff: int, no_commit: bool, no_index: bool) -> int:
    """One pass only, sequentially per lesson. Missing prerequisites are refused."""
    for number in lessons:
        if not run_one_pass(track, number, pass_n, start_delay, max_backoff, no_commit, no_index):
            return 1
        time.sleep(start_delay)
    return 0


def run_lesson_sequence(track: str, lessons: list, start_delay: float,
                        max_backoff: int, no_commit: bool, no_index: bool) -> int:
    """Passes 0-3 sequentially for each lesson, one fresh task per pass."""
    for number in lessons:
        for pass_n in range(4):
            if not run_one_pass(track, number, pass_n, start_delay, max_backoff,
                                no_commit, no_index):
                return 1
            time.sleep(start_delay)
    return 0


def kv_path_for(kv_id: str = "") -> Path:
    if not (kv_id or "").strip():
        raise ValueError("--kv-id must not be empty")
    return kv_path_for_task_id(kv_id)


def build_parser():
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--kv-id", required=True, help="Cline task ID whose .cline-summaries/<taskId>/kv.json is the run KV store")
    common.add_argument("--start-delay", type=float, default=2.0)
    common.add_argument("--max-backoff", type=int, default=300)
    common.add_argument("--no-commit", action="store_true")
    common.add_argument("--no-index", action="store_true")

    parser = argparse.ArgumentParser(description="Coordinate lesson passes in Cline CLI tasks.")
    sub = parser.add_subparsers(dest="command", required=True)

    one = sub.add_parser("pass", parents=[common], help="one pass, sequentially per lesson")
    one.add_argument("--track", required=True)
    one.add_argument("--lessons", required=True)
    one.add_argument("--pass", dest="pass_n", type=int, choices=(0, 1, 2, 3), required=True)

    lessons = sub.add_parser("lessons", parents=[common], help="Passes 0-3 sequentially for a lesson range")
    lessons.add_argument("--track", required=True)
    lessons.add_argument("--lessons", required=True)

    whole = sub.add_parser("track", parents=[common], help="every roadmap lesson sequentially")
    whole.add_argument("--track", required=True)
    return parser


def main(argv=None):
    global CLINE_CMD, KV_FILE
    CLINE_CMD = resolve_cline_command()
    args = build_parser().parse_args(argv)
    if not CLINE_CMD:
        print("batch: 'cline' CLI not found on PATH.")
        return 1
    missing = [p for p in (CLI_RULES, SYSTEM_PROMPT, KV_RULES) if not p.is_file()]
    if missing:
        for path in missing:
            print(f"batch: required prompt file not found: {path}")
        return 1
    try:
        KV_FILE = kv_path_for(args.kv_id)
        if not KV_FILE.is_file():
            print(f"batch: KV file not found: {KV_FILE}")
            return 1
        if args.command == "pass":
            lessons = parse_lessons(args.lessons)
            known = set(roadmap_lesson_numbers(args.track))
            missing = [n for n in lessons if n not in known]
            if missing:
                print(f"batch: lesson(s) {missing} are not on the {args.track} roadmap")
                return 1
            ok = run_pass_batch(args.track, lessons, args.pass_n, args.start_delay,
                                args.max_backoff, args.no_commit, args.no_index) == 0
            if ok and not args.no_index:
                ok = commit_index(args.track, args.no_commit) == 0
            cleanup_logs()
            return 0 if ok else 1

        if args.command == "lessons":
            lessons = parse_lessons(args.lessons)
        else:
            lessons = roadmap_lesson_numbers(args.track)
            if not lessons:
                print(f"batch: {args.track} has no roadmap lessons")
                return 1
        known = set(roadmap_lesson_numbers(args.track))
        missing = [n for n in lessons if n not in known]
        if missing:
            print(f"batch: lesson(s) {missing} are not on the {args.track} roadmap")
            return 1
        ok = run_lesson_sequence(args.track, lessons, args.start_delay,
                                 args.max_backoff, args.no_commit, args.no_index) == 0
        if ok and not args.no_index:
            ok = commit_index(args.track, args.no_commit) == 0
        cleanup_logs()
        return 0 if ok else 1
    except Exception as exc:
        print(f"batch: {exc}")
        cleanup_logs()
        return 1


if __name__ == "__main__":
    sys.exit(main())