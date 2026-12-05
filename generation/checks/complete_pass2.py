"""Mark a Pass-2 WIP fragment complete, but only if PASS_2_AUDIT passes.

The audit is the gate: a failing run leaves `lesson_<NN>.pass2.wip.html` in place
and Pass 3 never sees a final `lesson_<NN>.pass2.html`. On a pass, the lesson's
vocabulary is appended to the ledger and the WIP file is promoted.

Usage:
  python generation/checks/complete_pass2.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.pass2.words.json
"""

import argparse
import os
import subprocess
import sys

from trackpaths import ROOT, lesson_paths
from ledger_update import add_words_source, discard_words_file, update_ledger, words_from_source


def main(argv=None):
    parser = argparse.ArgumentParser(description="Audit and complete a Pass-2 fragment.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    add_words_source(parser, required=False)
    args = parser.parse_args(argv)

    paths = lesson_paths(args.track, args.lesson)
    wip, final = paths["pass2_wip"], paths["pass2"]
    if not paths["pass1"].exists():
        print(f"pass2: REFUSED — missing Pass-1 checkpoint {paths['pass1']}")
        return 1
    if not wip.exists():
        if final.exists():
            print(f"pass2: {final} is already complete")
            return 0
        print(f"pass2: no WIP fragment at {wip}")
        return 1
    audit = subprocess.run(
        [sys.executable, str(ROOT / "generation" / "checks" / "pass2_audit.py"), str(wip)],
        cwd=ROOT,
    )
    if audit.returncode != 0:
        print(f"pass2: NOT complete — the audit failed; {wip} is left for repair")
        return audit.returncode
    try:
        words = words_from_source(args)
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        print(f"pass2: the audit passed but the ledger could not be updated: {exc}")
        return 1
    os.replace(wip, final)
    if args.words_file:
        try:
            discard_words_file(args.words_file)
        except OSError as exc:
            print(f"pass2: WARNING could not delete {args.words_file}: {exc}", file=sys.stderr)
    print(f"pass2: COMPLETE {final} (+{result['added']} word(s), {result['total']} total)")
    return 0


if __name__ == "__main__":
    sys.exit(main())