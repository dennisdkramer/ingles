"""batch_author.py — run lesson passes in the terminal, sequentially or rolling.

The batch is a supervisor, not an author. It launches fresh Cline tasks for each
lesson's Pass 0-1 and Pass 2-3 groups, watches the WIP/checkpoint files, opens the
rolling gates, retries a failed pass once, and stops for review after a lesson's
second failure.

Commands:
  python generation/batch_author.py pass --track tracks/Kids --lessons 1-3 --pass 2
      one pass only, sequentially per lesson; prerequisites must already exist.
  python generation/batch_author.py lessons --track tracks/Kids --lessons 1-3
      rolling pipeline, two tasks per lesson (Passes 0-1 then 2-3), up to three concurrent tasks.
  python generation/batch_author.py track --track tracks/Kids
      the rolling pipeline from the first incomplete roadmap lesson to the end, using the same
      two-task grouping.

Options:
  --kv-id ID        VS Code task ID whose .cline-summaries/<taskId>/kv.json is the run KV store
  --kv-file PATH    explicit kv.json path (alternative to --kv-id)
  --jobs N          rolling concurrency (default 3; pass mode is sequential)
  --resume          continue the state file for this track/range
  --start-delay S   seconds between lesson launches (default 2)
  --max-backoff S   cap for rate-limit backoff (default 300)
  --no-commit       pass --no-commit to Pass 3; skip the index commit
  --no-index        do not run the index build at all (Pass 3 and the final batch step)

Every CLI task receives CLINE_CLI_RULES.md followed by generation/cline-system.md and
`.clinerules/STATE-PERSISTENCE.md` through `--system`. The CLI-specific rules start the prompt;
the shared identity follows them, then the state persistence rules.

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

from checks.trackpaths import ROOT, lesson_paths, roadmap_lesson_numbers, track_rel

LOGS = ROOT / "batch logs"
LOGS.mkdir(exist_ok=True)
STATE_DIR = LOGS / "state"
STATE_DIR.mkdir(exist_ok=True)
RUN_STAMP = time.strftime("%Y-%m-%d_%H%M%S")
RUN_LOG_DIR = LOGS / RUN_STAMP
KV_FILE: Path | None = None
CLINE = shutil.which("cline")
CLI_RULES = ROOT / "CLINE_CLI_RULES.md"
SYSTEM_PROMPT = ROOT / "generation" / "cline-system.md"
STATE_PERSISTENCE = ROOT / ".clinerules" / "STATE-PERSISTENCE.md"


def load_system_prompt() -> str:
    """The repository-owned prompt used by every batch CLI task.

    `-s` replaces Cline's whole default prompt, including its environment
    interpolation. The CLI-specific rules are prepended to the shared identity
    and environment template, followed by the state persistence rules.
    """
    rules = CLI_RULES.read_text(encoding="utf-8").strip()
    state_rules = STATE_PERSISTENCE.read_text(encoding="utf-8").strip()
    prompt = rules + "\n\n" + SYSTEM_PROMPT.read_text(encoding="utf-8").strip() + "\n\n" + state_rules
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
        if directory.resolve() == STATE_DIR.resolve():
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
        "state_persistence_sha256": digest(STATE_PERSISTENCE),
        "prompt_sha256": {
            name: digest(ROOT / "generation" / name)
            for name in (
                "pass-1-teaching-prose.md",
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
    if pass_n == 3:
        try:
            paths["pass3_fail"].unlink()
        except FileNotFoundError:
            pass


def refresh(status: dict, track: str, number: int) -> dict:
    paths = lesson_paths(track, number)
    st = status.setdefault(str(number), {
        "pass0": False, "pass1": False, "pass2": False, "pass3": False,
        "failures": 0, "rate_retries": 0,
    })
    st.setdefault("pass0", False)
    before = (st.get("pass0"), st.get("pass1"), st.get("pass2"), st.get("pass3"))
    if paths["pass0"].exists():
        st["pass0"] = True
    if paths["pass1"].exists():
        st["pass0"] = True
        st["pass1"] = True
    if paths["pass2"].exists():
        st["pass0"] = st["pass1"] = st["pass2"] = True
    if paths["final"].exists():
        st["pass0"] = st["pass1"] = st["pass2"] = st["pass3"] = True
    if before != (st.get("pass0"), st.get("pass1"), st.get("pass2"), st.get("pass3")):
        st["rate_retries"] = 0
    return st


def save_state(path: Path, state: dict) -> None:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)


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


def start_task(track: str, number: int, mode: str, pass_n: int = 1, from_pass: int = 1,
               to_pass: int = None, stop_file: Path = None, no_commit: bool = False,
               no_index: bool = False, tag: str = "") -> dict:
    paths = lesson_paths(track, number)
    directory = paths["dir"]
    note_batch(track)
    if mode == "pass":
        remove_wip(track, number, pass_n)
    else:
        for pending in range(from_pass, 4):
            remove_wip(track, number, pending)
    if mode == "pass":
        run_to = pass_n
        prompt = (
            f"Read LESSON_GENERATOR.md and execute: write pass {pass_n} for lesson {number} of "
            f"{track}. Lesson folder: {directory}. Do only this pass."
        )
    else:
        run_to = from_pass if to_pass is None else to_pass
        gates = []
        if (to_pass is None or run_to >= 2) and from_pass <= 2:
            gates.append(
                f'Before Pass 2, run: "{sys.executable}" generation/checks/await_gate.py '
                f'"{paths["pass2_go"]}" --stop "{stop_file}"; if it exits non-zero, stop.'
            )
        if (to_pass is None or run_to >= 3) and from_pass <= 3:
            gates.append(
                f'Before Pass 3, run: "{sys.executable}" generation/checks/await_gate.py '
                f'"{paths["pass3_go"]}" --stop "{stop_file}"; if it exits non-zero, stop.'
            )
        span = f"Pass {from_pass}" if run_to == from_pass else f"Passes {from_pass} through {run_to}"
        prompt = (
            f"Read LESSON_GENERATOR.md and execute only {span} of: write lesson {number} of {track} "
            f"in rolling batch mode. Lesson folder: {directory}. Earlier checkpoints are complete. "
            + " ".join(gates)
        )
    if no_commit:
        prompt += " When running finalize_pass3.py, pass --no-commit."
    if no_index:
        prompt += " When running finalize_pass3.py, pass --no-index."
    stamp = time.strftime("%H%M%S")
    suffix = f"_{tag}" if tag else ""
    RUN_LOG_DIR.mkdir(exist_ok=True)
    log_path = RUN_LOG_DIR / f"{slug(track)}_lesson_{number:02d}{suffix}_{stamp}.log"
    log = log_path.open("a", encoding="utf-8")
    log.write(f"\n=== {time.strftime('%Y-%m-%d %H:%M:%S')} {mode} pass={pass_n} from={from_pass} ===\n")
    log.flush()
    child_env = os.environ.copy()
    if KV_FILE is not None:
        child_env["CLINE_KV_FILE"] = str(KV_FILE)
    proc = subprocess.Popen(
        [CLINE, "-y", "--system", load_system_prompt(), prompt],
        cwd=ROOT, env=child_env, stdout=log, stderr=subprocess.STDOUT,
        creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0),
    )
    log.close()
    return {"process": proc, "log": log_path, "pass": pass_n, "from": from_pass, "to_pass": run_to}


def open_gate(path: Path) -> None:
    if not path.exists():
        path.touch()
        print(f"  gate open: {path.name}")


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


def run_pass_batch(track: str, lessons: list, pass_n: int, start_delay: float,
                  max_backoff: int, no_commit: bool, no_index: bool) -> int:
    """One pass only, sequentially per lesson. Missing prerequisites are refused."""
    for number in lessons:
        if checkpoint(track, number, pass_n):
            print(f"lesson {number}: pass {pass_n} already complete — skipped")
            continue
        if pass_n == 1 and not checkpoint(track, number, 0):
            print(f"lesson {number}: REFUSED — Pass 1 needs {lesson_paths(track, number)['pass0']}")
            return 1
        if pass_n == 2 and not checkpoint(track, number, 1):
            print(f"lesson {number}: REFUSED — Pass 2 needs {lesson_paths(track, number)['pass1']}")
            return 1
        if pass_n == 3 and not checkpoint(track, number, 2):
            print(f"lesson {number}: REFUSED — Pass 3 needs {lesson_paths(track, number)['pass2']}")
            return 1
        failures = 0
        rate_retries = 0
        while True:
            remove_wip(track, number, pass_n)
            proc = start_task(track, number, "pass", pass_n=pass_n, no_commit=no_commit,
                              no_index=no_index, tag=f"p{pass_n}")
            code = proc["process"].wait()
            if checkpoint(track, number, pass_n):
                mark_fixed(proc["log"], track, number)
                print(f"lesson {number}: pass {pass_n} complete")
                break
            if rate_limited(proc["log"]):
                rate_retries += 1
                if rate_retries <= 5:
                    delay = min(max_backoff, 15 * 2 ** (rate_retries - 1))
                    print(f"lesson {number}: rate limited — backing off {delay}s")
                    time.sleep(delay)
                    continue
            failures += 1
            mark_failed(proc["log"], track, number)
            if failures >= 2:
                print(f"lesson {number}: pass {pass_n} failed twice — stopping for review")
                return 1
            print(f"lesson {number}: pass {pass_n} failed (exit {code}) — retrying once")
            time.sleep(start_delay)
        time.sleep(start_delay)
    return 0


def run_rolling(track: str, lessons: list, jobs: int, state_file: Path, resume: bool,
                start_delay: float, max_backoff: int, no_commit: bool, no_index: bool) -> int:
    """Two fresh Cline tasks per lesson: Passes 0-1, then Passes 2-3."""
    state_file = Path(state_file)
    if resume and state_file.exists():
        state = json.loads(state_file.read_text(encoding="utf-8"))
        state["lessons"] = lessons
    else:
        state = {"track": track_rel(track), "lessons": lessons, "status": {}}
    status = state.setdefault("status", {})
    for number in lessons:
        st = refresh(status, track, number)
        st["failures"] = 0
        st["rate_retries"] = 0

    stop_file = Path(state.get("stop_file") or (RUN_LOG_DIR / f"batch_{slug(track)}_{lessons[0]}-{lessons[-1]}.stop"))
    state["stop_file"] = str(stop_file)
    if stop_file.exists():
        stop_file.unlink()
    for number in lessons:
        paths = lesson_paths(track, number)
        for key in ("pass2_go", "pass3_go"):
            try:
                paths[key].unlink()
            except FileNotFoundError:
                pass
    save_state(state_file, state)

    active = {}
    pending_b = []
    next_idx = 0
    halted = False
    last_launch = 0.0

    while True:
        for number in lessons:
            refresh(status, track, number)
        while next_idx < len(lessons) and status[str(lessons[next_idx])]["pass3"]:
            next_idx += 1
        if stop_file.exists():
            halted = True

        if not halted:
            for i, number in enumerate(lessons):
                st = status[str(number)]
                previous = status[str(lessons[i - 1])] if i else None
                paths = lesson_paths(track, number)
                if st["pass1"] and (previous is None or previous["pass2"]):
                    open_gate(paths["pass2_go"])
                if st["pass2"] and (previous is None or previous["pass3"]):
                    open_gate(paths["pass3_go"])

        if (not halted and pending_b and len(active) < jobs
                and time.time() - last_launch >= start_delay):
            for number in list(pending_b):
                if len(active) >= jobs:
                    break
                paths = lesson_paths(track, number)
                if not paths["pass2_go"].exists():
                    continue
                st = status[str(number)]
                from_pass = 3 if st["pass2"] else 2
                active[number] = start_task(
                    track, number, "lesson", from_pass=from_pass, to_pass=3,
                    stop_file=stop_file, no_commit=no_commit, no_index=no_index,
                    tag=f"r{from_pass}",
                )
                pending_b.remove(number)
                last_launch = time.time()
                print(f"lesson {number}: started Passes {from_pass}-3")
                break

        if (not halted and next_idx < len(lessons) and len(active) < jobs
                and time.time() - last_launch >= start_delay):
            number = lessons[next_idx]
            previous = lessons[next_idx - 1] if next_idx else None
            if previous is None or status[str(previous)]["pass1"]:
                st = status[str(number)]
                from_pass = 3 if st["pass2"] else 2 if st["pass1"] else 1 if st["pass0"] else 0
                to_pass = 1 if from_pass <= 1 else 3
                active[number] = start_task(
                    track, number, "lesson", from_pass=from_pass, to_pass=to_pass,
                    stop_file=stop_file, no_commit=no_commit, no_index=no_index,
                    tag=f"r{from_pass}",
                )
                next_idx += 1
                last_launch = time.time()
                print(f"lesson {number}: started Passes {from_pass}-{to_pass}")

        for number, proc in list(active.items()):
            if proc["process"].poll() is None:
                continue
            del active[number]
            st = refresh(status, track, number)
            if st["pass3"]:
                st["failures"] = 0
                mark_fixed(proc["log"], track, number)
                continue
            if halted:
                continue
            if proc["to_pass"] == 1:
                if st["pass1"]:
                    st["failures"] = 0
                    st["rate_retries"] = 0
                    if number not in pending_b:
                        pending_b.append(number)
                    mark_fixed(proc["log"], track, number)
                    print(f"lesson {number}: Passes 0-1 complete")
                    continue
                failed_pass = 0 if not st["pass0"] else 1
            else:
                failed_pass = 2 if not st["pass2"] else 3
            if rate_limited(proc["log"]):
                st["rate_retries"] = st.get("rate_retries", 0) + 1
                if st["rate_retries"] <= 5:
                    delay = min(max_backoff, 15 * 2 ** (st["rate_retries"] - 1))
                    print(f"lesson {number}: rate limited — backing off {delay}s")
                    remove_wip(track, number, failed_pass)
                    time.sleep(delay)
                    active[number] = start_task(
                        track, number, "lesson", from_pass=failed_pass, to_pass=proc["to_pass"],
                        stop_file=stop_file, no_commit=no_commit, no_index=no_index,
                        tag=f"r{failed_pass}rate",
                    )
                    continue
            st["failures"] = st.get("failures", 0) + 1
            mark_failed(proc["log"], track, number)
            if st["failures"] >= 2:
                halted = True
                stop_file.touch()
                print(f"lesson {number}: failed twice — halting after in-flight passes finish")
            else:
                print(f"lesson {number}: pass {failed_pass} failed — retrying once")
                remove_wip(track, number, failed_pass)
                active[number] = start_task(
                    track, number, "lesson", from_pass=failed_pass, to_pass=proc["to_pass"],
                    stop_file=stop_file, no_commit=no_commit, no_index=no_index,
                    tag=f"r{failed_pass}retry",
                )
            save_state(state_file, state)

        if all(status[str(number)]["pass3"] for number in lessons):
            break
        if halted and not active:
            break
        save_state(state_file, state)
        time.sleep(1)

    save_state(state_file, state)
    return 0 if all(status[str(number)]["pass3"] for number in lessons) else 1


def kv_path_for(kv_id: str = "", kv_file: str = "") -> Path:
    if kv_file:
        path = Path(kv_file)
        return path if path.is_absolute() else (ROOT / path).resolve()
    safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", (kv_id or "").strip())
    if not safe_id:
        raise ValueError("--kv-id must not be empty")
    return ROOT / ".cline-summaries" / safe_id / "kv.json"


def build_parser():
    common = argparse.ArgumentParser(add_help=False)
    kv = common.add_mutually_exclusive_group(required=True)
    kv.add_argument("--kv-id", help="Cline task ID whose .cline-summaries/<taskId>/kv.json is the run KV store")
    kv.add_argument("--kv-file", help="Explicit path to the run's kv.json")
    common.add_argument("--start-delay", type=float, default=2.0)
    common.add_argument("--max-backoff", type=int, default=300)
    common.add_argument("--no-commit", action="store_true")
    common.add_argument("--no-index", action="store_true")

    parser = argparse.ArgumentParser(description="Run lesson passes in Cline CLI tasks.")
    sub = parser.add_subparsers(dest="command", required=True)

    one = sub.add_parser("pass", parents=[common], help="one pass, sequentially per lesson")
    one.add_argument("--track", required=True)
    one.add_argument("--lessons", required=True)
    one.add_argument("--pass", dest="pass_n", type=int, choices=(0, 1, 2, 3), required=True)

    rolling = sub.add_parser("lessons", parents=[common], help="rolling pipeline for a range")
    rolling.add_argument("--track", required=True)
    rolling.add_argument("--lessons", required=True)
    rolling.add_argument("--jobs", type=int, default=3)
    rolling.add_argument("--resume", action="store_true")
    rolling.add_argument("--state", default="")

    whole = sub.add_parser("track", parents=[common], help="rolling pipeline for the whole track")
    whole.add_argument("--track", required=True)
    whole.add_argument("--jobs", type=int, default=3)
    whole.add_argument("--resume", action="store_true")
    whole.add_argument("--state", default="")
    return parser


def main(argv=None):
    global CLINE, KV_FILE
    CLINE = shutil.which("cline")
    args = build_parser().parse_args(argv)
    if not CLINE:
        print("batch: 'cline' CLI not found on PATH.")
        return 1
    missing = [p for p in (CLI_RULES, SYSTEM_PROMPT, STATE_PERSISTENCE) if not p.is_file()]
    if missing:
        for path in missing:
            print(f"batch: required prompt file not found: {path}")
        return 1
    try:
        KV_FILE = kv_path_for(args.kv_id or "", args.kv_file or "")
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
        state_file = Path(args.state) if args.state else STATE_DIR / (
            f"batch_{slug(track_rel(args.track))}_{lessons[0]}-{lessons[-1]}.json")
        ok = run_rolling(args.track, lessons, max(1, args.jobs), state_file, args.resume,
                         args.start_delay, args.max_backoff, args.no_commit, args.no_index) == 0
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