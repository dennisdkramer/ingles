"""Mark a Pass-2 WIP fragment complete, but only if PASS_2_AUDIT passes.

The audit is the gate: a failing run leaves `lesson_<NN>.pass2.wip.html` in place
and Pass 3 never sees a final `lesson_<NN>.pass2.html`. On a pass, the lesson's
vocabulary is appended to the ledger and the WIP file is promoted.

Usage:
  python generation/checks/complete_pass2.py tracks/Kids 01 [--words-json '["word"]']
"""

import argparse
import json
import os
import subprocess
import sys

from trackpaths import ROOT, lesson_paths
from ledger_update import update_ledger


def main(argv=None):
    parser = argparse.ArgumentParser(description="Audit and complete a Pass-2 fragment.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    parser.add_argument("--words-json", default="[]")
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
        words = json.loads(args.words_json)
        if not isinstance(words, list):
            raise ValueError("not a JSON array")
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        print(f"pass2: the audit passed but the ledger could not be updated: {exc}")
        return 1
    os.replace(wip, final)
    print(f"pass2: COMPLETE {final} (+{result['added']} word(s), {result['total']} total)")
    return 0


if __name__ == "__main__":
    sys.exit(main())