"""batch_author.py — run the lesson process described in LESSON_GENERATOR.md.

Two entry points exist for authoring, and they agree because both read the same file:

  LESSON_GENERATOR.md   names the steps and which section of the capability map each one reads:
                         1 · Pass 2   ->  section 1 of extra/lesson1-The Capability Map.html
                         2 · Verify   ->  section 2
                         3 · Align    ->  section 3, once, at the end of the batch
                        and pass 1 itself is `.clinerules/GENERATE.md`.
  this script           drives those steps from a terminal: pass 1 for a lesson, pass 2 for the
                        same lesson, then align + commit for the batch.

Usage
  python scripts/batch_author.py <track> <count>            both passes per lesson, then align
  python scripts/batch_author.py <track> <count> --pass1    drafts only (stops before pass 2)
  python scripts/batch_author.py <track> <count> --pass2    builds the drafts that exist
  python scripts/batch_author.py <track> <count> --no-align both passes, align by hand later
  python scripts/batch_author.py <track> <count> --lesson=<n>
                                                            start at lesson <n>, not the ledger cursor

Alignment is pass 2's closing step, never a pass of its own: a --pass1 run leaves drafts that were
never built, so there is no layout to measure and align is skipped without being asked.

Every pass writes its own log under logs/, so a failure names the pass that failed.
"""
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import time

# A redirected stdout on Windows defaults to the ANSI code page, and cline draws its tool results
# with characters cp1252 has no slot for: the first such line kills print() and takes the run with
# it, one pass after the ledger has already moved on. Pin the stream to UTF-8 instead.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

LESSON_FILE = re.compile(r"lesson[_ ]?0*(\d+)(?!\d)", re.I)

# cline draws its tool results with ANSI colour. The log is read back by every later session looking
# for what went wrong, and the escapes are a large share of its bytes and none of its meaning.
ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")


def cline() -> str:
    binary = shutil.which("cline")
    if not binary:
        print("ERROR: 'cline' CLI not found on PATH.")
        sys.exit(1)
    return binary


def lesson_path(track: str, number: int) -> str:
    """The page for lesson <number>, whatever its file is called."""
    best, newest = None, -1.0
    for path in glob.glob(os.path.join(track, "lessons", "*.html")):
        m = LESSON_FILE.search(os.path.basename(path))
        if not m or int(m.group(1)) != number:
            continue
        age = os.path.getmtime(path)
        if age > newest:
            best, newest = path, age
    return best


def write_spec() -> str:
    """The activity markup, printed out of the capability map before pass 1 runs.

    Pass 1 writes activity blocks itself, and their markup is the map's (`#markup-controls` and the
    ten activity boxes). Pass 1 may not read the map, so the markup is printed once per batch into
    `.cache/activity.md` and handed to the author as an input. Anything the spec cannot print stops
    the batch here, where the failure names the map rather than a lesson.
    """
    os.makedirs(".cache", exist_ok=True)
    path = os.path.join(".cache", "activity.md")
    spec = subprocess.run(
        [shutil.which("node") or "node", "qa/spec.mjs"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if spec.returncode != 0 or not (spec.stdout or "").strip():
        print("FAILED: `node qa/spec.mjs` printed no activity markup — fix the map's markup boxes first.")
        print((spec.stderr or "").strip()[:400])
        sys.exit(1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(spec.stdout)
    return path


def git(*args: str):
    """stdout of a git command, or None when git cannot answer (absent, or no upstream)."""
    try:
        out = subprocess.run(
            ["git", "--no-pager", *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
    except OSError:
        return None
    return (out.stdout or "").strip() if out.returncode == 0 else None


def batch_state(track: str):
    """(pages still out of git under <track>/lessons, commits not yet on the upstream).

    The align pass is told to commit and push, so a green exit is not the same as a
    published batch: a session can answer that it is done while the pages it aligned are
    still untracked and the branch is still ahead of its upstream. Both are read here.
    """
    dirty = git("status", "--porcelain", "--untracked-files=all", "--", os.path.join(track, "lessons"))
    ahead = git("rev-list", "--count", "@{u}..HEAD")
    return dirty, ahead


def run_pass(binary: str, prompt: str, log_path: str, markers) -> int:
    os.makedirs(os.path.dirname(log_path), exist_ok=True)
    start = time.time()
    print(f"  log -> {log_path}")
    with open(log_path, "w", encoding="utf-8") as log:
        proc = subprocess.Popen(
            [binary, "-y", prompt],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        for line in proc.stdout:
            clean = ANSI.sub("", line)
            log.write(clean)
            log.flush()
            stripped = clean.strip()
            if any(k in stripped for k in markers):
                print(f"  [{int(time.time() - start)}s] {stripped[:120]}")
        proc.wait()
    return proc.returncode

def prompt_pass1(track: str, number: int, path: str, spec: str) -> str:
    return (
        f"Author Lesson {number} for the {track} track: LESSON_GENERATOR.md step 1, which is "
        f"`.clinerules/GENERATE.md` — read only the inputs that file names. The activity markup those "
        f"inputs call for is already printed at {spec} (`node qa/spec.mjs`): read it before you write "
        f"training and copy each block from it. Write the draft into "
        f"{path}. Run `python scripts/audit_draft.py {path} {track}/track_ledger.json {number}` until it "
        f"passes, record the lesson's vocabulary in {track}/track_ledger.json and increment "
        f"current_lesson, then stop. Do not build the page: pass 2 does that."
    )


def prompt_pass2(track: str, number: int, path: str) -> str:
    return (
        f"Build Lesson {number} for the {track} track: LESSON_GENERATOR.md steps 2 and 3 — the draft is "
        f"{path}, and the process reads section 1 of extra/lesson1-The Capability Map.html for pass 2 and "
        f"section 2 for Verify, and nothing else on that page. Build the page, repair everything Verify "
        f"names, then stop. Two commands do that work: `node qa/checks.mjs verify {path}` runs the wrap, "
        f"the page check and a 1440px screenshot in one call, and `node qa/checks.mjs wrap --write {path}` "
        f"rebalances the page in place — a tag finding names its line, so go to that line and never count "
        f"closers by hand. Do not align and do not commit: alignment is the batch's, at the end."
    )


def prompt_align(track: str, first: int, last: int) -> str:
    return (
        f"Align the {track} batch: LESSON_GENERATOR.md step 4 — read section 3 of "
        f"extra/lesson1-The Capability Map.html, run `npm run align -- --track={track} "
        f"--lessons={first}-{last}`, repair what it reports, then run `npm run page` and "
        f"`npm run build:lessons`. Commit and push the batch with the alignment result in the commit "
        f"message."
    )


def run_batch(track: str, count: int, do_pass1: bool, do_pass2: bool, do_align: bool,
              start: int = None) -> None:
    binary = cline()
    os.makedirs("logs", exist_ok=True)
    ledger_path = os.path.join(track, "track_ledger.json")
    authored = []

    # Pass 1 writes activity blocks itself, and their markup is the map's: it is printed once here,
    # into `.cache/activity.md`, so every lesson of the batch is authored against the same spec.
    spec = write_spec() if do_pass1 else ""

    # current_lesson is pass 1's cursor, so it is read once for the batch and the lessons are counted
    # from there: a pass 1 that increments it twice, or another run that moves it mid-batch, would
    # otherwise shift which lesson this batch authors next. --lesson names the first lesson instead,
    # which is how an aborted batch is resumed at the lesson whose pass 2 never ran.
    if start is None:
        with open(ledger_path, "r", encoding="utf-8") as f:
            start = json.load(f)["current_lesson"]

    for i in range(count):
        number = start + i

        print(f"\n=== [{i + 1}/{count}] {track.upper()} lesson {number} ===")

        if do_pass1:
            with open(ledger_path, "r", encoding="utf-8") as f:
                before = json.load(f)["current_lesson"]
            draft = lesson_path(track, number) or f"{track}/lessons/lesson_{number:02d}.html"
            code = run_pass(
                binary,
                prompt_pass1(track, number, draft, spec),
                f"logs/{track}_lesson_{number:02d}_pass1.log",
                ("AUDIT", "PASS", "FAIL", "OOV", "ledger", "Error"),
            )
            if code != 0:
                print(f"FAILED pass 1 on lesson {number}. Inspect logs/{track}_lesson_{number:02d}_pass1.log")
                sys.exit(1)
            with open(ledger_path, "r", encoding="utf-8") as f:
                moved = json.load(f)["current_lesson"]
            if moved != before + 1:
                print(f"FAILED: current_lesson went {before} -> {moved} while authoring lesson {number}; "
                      f"pass 1 owns exactly one step of the cursor, so any other move repeats a lesson or "
                      f"skips one.")
                sys.exit(1)

        if do_pass2:
            path = lesson_path(track, number)
            if not path:
                print(f"FAILED: no draft for lesson {number} under {track}/lessons/ — run pass 1 first.")
                sys.exit(1)
            code = run_pass(
                binary,
                prompt_pass2(track, number, path),
                f"logs/{track}_lesson_{number:02d}_pass2.log",
                ("check2", "PASS", "FAIL", "warn", "Error"),
            )
            if code != 0:
                print(f"FAILED pass 2 on lesson {number}. Inspect logs/{track}_lesson_{number:02d}_pass2.log")
                sys.exit(1)

        authored.append(number)
        print(f"DONE lesson {number}.")
        time.sleep(1)

    if do_align and authored:
        first, last = min(authored), max(authored)
        print(f"\n=== align + commit: {track} lessons {first}-{last} ===")
        code = run_pass(
            binary,
            prompt_align(track, first, last),
            f"logs/{track}_align_{first:02d}-{last:02d}.log",
            ("align", "row", "PASS", "FAIL", "commit", "Error"),
        )
        if code != 0:
            print(f"FAILED alignment. Inspect logs/{track}_align_{first:02d}-{last:02d}.log")
            sys.exit(1)
        dirty, ahead = batch_state(track)
        if dirty is None or ahead is None:
            print(f"WARNING: git did not answer, so the commit and push of {track} lessons "
                  f"{first}-{last} were not verified.")
        elif dirty:
            print(f"FAILED: alignment finished, but these pages are still not committed:\n{dirty}")
            sys.exit(1)
        elif ahead != "0":
            print(f"FAILED: alignment finished, but HEAD is {ahead} commit(s) ahead of its "
                  f"upstream — the batch was not pushed.")
            sys.exit(1)
        print("DONE alignment.")


if __name__ == "__main__":
    argv = sys.argv[1:]
    flags = {a for a in argv if a.startswith("--")}
    args = [a for a in argv if not a.startswith("--")]
    if len(args) < 2:
        print(__doc__)
        sys.exit(1)
    only1, only2 = "--pass1" in flags, "--pass2" in flags
    do_pass2 = only2 or not only1
    if "--lesson" in flags:
        print("--lesson takes its number inline: --lesson=<n>")
        sys.exit(1)
    start = None
    for flag in flags:
        if flag.startswith("--lesson="):
            value = flag.split("=", 1)[1]
            try:
                start = int(value)
            except ValueError:
                print(f"FAILED: --lesson={value} is not a lesson number.")
                sys.exit(1)
    run_batch(
        args[0],
        int(args[1]),
        do_pass1=only1 or not only2,
        do_pass2=do_pass2,
        # align is pass 2's closing step: a --pass1 run has nothing to align, because a draft that
        # was never built has no layout to measure. --no-align stays useful for a full run whose
        # alignment is done by hand.
        do_align=do_pass2 and "--no-align" not in flags,
        start=start,
    )

