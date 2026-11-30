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
            log.write(line)
            log.flush()
            stripped = line.strip()
            if any(k in stripped for k in markers):
                print(f"  [{int(time.time() - start)}s] {stripped[:120]}")
        proc.wait()
    return proc.returncode

def prompt_pass1(track: str, number: int, path: str) -> str:
    return (
        f"Author Lesson {number} for the {track} track: LESSON_GENERATOR.md step 1, which is "
        f"`.clinerules/GENERATE.md` — read only the inputs that file names. Write the draft into "
        f"{path}. Run `python scripts/audit_draft.py {path} {track}/track_ledger.json {number}` until it "
        f"passes, record the lesson's vocabulary in {track}/track_ledger.json and increment "
        f"current_lesson, then stop. Do not build the page: pass 2 does that."
    )


def prompt_pass2(track: str, number: int, path: str) -> str:
    return (
        f"Build Lesson {number} for the {track} track: LESSON_GENERATOR.md steps 2 and 3 — the draft is "
        f"{path}, and the process reads section 1 of extra/lesson1-The Capability Map.html for pass 2 and "
        f"section 2 for Verify, and nothing else on that page. Build the page, repair everything Verify "
        f"names, then stop. Do not align and do not commit: alignment is the batch's, at the end."
    )


def prompt_align(track: str, first: int, last: int) -> str:
    return (
        f"Align the {track} batch: LESSON_GENERATOR.md step 4 — read section 3 of "
        f"extra/lesson1-The Capability Map.html, run `npm run align -- --track={track} "
        f"--lessons={first}-{last}`, repair what it reports, then run `npm run page` and "
        f"`npm run build:lessons`. Commit and push the batch with the alignment result in the commit "
        f"message."
    )


def run_batch(track: str, count: int, do_pass1: bool, do_pass2: bool, do_align: bool) -> None:
    binary = cline()
    os.makedirs("logs", exist_ok=True)
    ledger_path = os.path.join(track, "track_ledger.json")
    authored = []

    for i in range(count):
        with open(ledger_path, "r", encoding="utf-8") as f:
            number = json.load(f)["current_lesson"]

        print(f"\n=== [{i + 1}/{count}] {track.upper()} lesson {number} ===")

        if do_pass1:
            draft = lesson_path(track, number) or f"{track}/lessons/lesson_{number:02d}.html"
            code = run_pass(
                binary,
                prompt_pass1(track, number, draft),
                f"logs/{track}_lesson_{number:02d}_pass1.log",
                ("AUDIT", "PASS", "FAIL", "OOV", "ledger", "Error"),
            )
            if code != 0:
                print(f"FAILED pass 1 on lesson {number}. Inspect logs/{track}_lesson_{number:02d}_pass1.log")
                sys.exit(1)
            with open(ledger_path, "r", encoding="utf-8") as f:
                moved = json.load(f)["current_lesson"]
            if moved <= number:
                print(f"FAILED: current_lesson is still {moved} after lesson {number}. The ledger is the "
                      f"batch's cursor; a pass 1 that does not move it repeats the lesson.")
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
    run_batch(
        args[0],
        int(args[1]),
        do_pass1=only1 or not only2,
        do_pass2=do_pass2,
        # align is pass 2's closing step: a --pass1 run has nothing to align, because a draft that
        # was never built has no layout to measure. --no-align stays useful for a full run whose
        # alignment is done by hand.
        do_align=do_pass2 and "--no-align" not in flags,
    )

