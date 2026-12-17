"""Audit a Pass-2 WIP fragment.

The completion set is the WIP HTML. A failure leaves the WIP file in place. On a
pass, the lesson's vocabulary is appended to the ledger and the HTML is promoted.

Usage:
  python generation/checks/complete_pass2.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.pass2.words.json
"""

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from trackpaths import ROOT, lesson_paths
from ledger_update import add_words_source, discard_words_file, update_ledger, words_from_source
from author_gap_widths import apply_gap_widths

def _already_complete(paths):
    print(f"pass2: {paths['pass2']} is already complete")
    return 0


def _install_completion(paths):
    """Install the promoted HTML with rollback on failure."""
    backup = Path(tempfile.mkdtemp(prefix=".pass2-complete-", dir=paths["dir"]))
    final = paths["pass2"]
    saved = backup / final.name
    had_final = final.exists()
    try:
        if had_final:
            os.replace(final, saved)
        os.replace(paths["pass2_wip"], final)
    except OSError as exc:
        if had_final and saved.exists() and not final.exists():
            os.replace(saved, final)
        shutil.rmtree(backup, ignore_errors=True)
        print(f"pass2: NOT complete — could not install checkpoint: {exc}")
        return False
    shutil.rmtree(backup, ignore_errors=True)
    return True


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
            return _already_complete(paths)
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
        apply_gap_widths(wip)
    except OSError as exc:
        print(f"pass2: NOT complete — could not author gap widths: {exc}")
        return 1
    try:
        words = words_from_source(args)
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        print(f"pass2: the audit passed but the ledger could not be updated: {exc}")
        return 1
    if not _install_completion(paths):
        return 1
    if args.words_file:
        try:
            discard_words_file(args.words_file)
        except OSError as exc:
            print(f"pass2: WARNING could not delete {args.words_file}: {exc}", file=sys.stderr)
    print(f"pass2: COMPLETE {final} (+{result['added']} word(s), {result['total']} total)")
    return 0


if __name__ == "__main__":
    sys.exit(main())