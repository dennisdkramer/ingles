"""Audit a Pass-2 WIP fragment and its atom IDs.

The completion set is the WIP HTML with stable `data-lid` IDs. A failure leaves
the WIP file in place. On a pass, the lesson's vocabulary is appended to the
ledger and the HTML is promoted.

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

_GENERATION = ROOT / "generation"
if str(_GENERATION) not in sys.path:
    sys.path.insert(0, str(_GENERATION))
import atom_ids


def _print_errors(errors):
    for error in errors:
        print(f"pass2: {error}")


def _already_complete(paths):
    print(f"pass2: {paths['pass2']} is already complete")
    return 0


def _atom_check(path):
    try:
        text, _ = atom_ids.read_html(path)
    except OSError as exc:
        return {"atoms": []}, [f"cannot read {path}: {exc}"]
    _, inventory, errors = atom_ids.analyze_ids(text, write=False)
    return inventory, errors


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
    inventory, errors = _atom_check(wip)
    if errors:
        _print_errors(errors)
        print(f"pass2: NOT complete — atom IDs failed; {wip} is left for repair")
        return 1
    try:
        words = words_from_source(args)
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        print(f"pass2: the audit and atom checks passed but the ledger could not be updated: {exc}")
        return 1
    if not _install_completion(paths):
        return 1
    if args.words_file:
        try:
            discard_words_file(args.words_file)
        except OSError as exc:
            print(f"pass2: WARNING could not delete {args.words_file}: {exc}", file=sys.stderr)
    print(f"pass2: COMPLETE {final} (+{result['added']} word(s), {result['total']} total; "
          f"atoms: {len(inventory.get('atoms', []))})")
    return 0


if __name__ == "__main__":
    sys.exit(main())