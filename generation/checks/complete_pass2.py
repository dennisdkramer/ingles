"""Mark a Pass-2 WIP fragment complete only if its audit and topology seed pass.

The Pass-2 completion set is the WIP HTML, its human topology seed, and the seeded
atom IDs in that HTML. A failure leaves the WIP files in place. On a pass, the
lesson's vocabulary is appended to the ledger and all three checkpoint files are
promoted together.

Usage:
  python generation/checks/complete_pass2.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.pass2.words.json
"""

import argparse
import json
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
import topology_seed


def _print_errors(errors):
    for error in errors:
        print(f"pass2: {error}")


def _read_seed(path):
    return Path(path).read_text(encoding="utf-8-sig")


def _new_record(html_path, seed_path):
    try:
        html_text, _ = topology_seed.read_html(html_path)
    except OSError as exc:
        return None, [f"cannot read {html_path}: {exc}"]
    try:
        seed_text = _read_seed(seed_path)
    except OSError as exc:
        return None, [f"cannot read {seed_path}: {exc}"]
    return topology_seed.compile_seed(html_text, seed_text)


def _already_complete(paths):
    """A completed Pass 2 is current only with its source seed and JSON record."""
    required = [paths["pass2_layout"], paths["pass2_layout_json"]]
    missing = [path for path in required if not path.exists()]
    if missing:
        for path in missing:
            print(f"pass2: NOT complete — missing topology checkpoint {path}")
        return 1
    record, errors = _new_record(paths["pass2"], paths["pass2_layout"])
    if errors:
        _print_errors(errors)
        return 1
    try:
        existing = json.loads(paths["pass2_layout_json"].read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"pass2: cannot read {paths['pass2_layout_json']}: {exc}")
        return 1
    if existing != record:
        print(f"pass2: NOT complete — {paths['pass2_layout_json']} does not match the HTML and seed")
        return 1
    print(f"pass2: {paths['pass2']} is already complete")
    return 0


def _install_completion(paths, json_tmp):
    """Install HTML, seed source, and JSON as one rollback-safe group."""
    pairs = [
        (paths["pass2_layout_wip"], paths["pass2_layout"]),
        (Path(json_tmp), paths["pass2_layout_json"]),
        (paths["pass2_wip"], paths["pass2"]),
    ]
    backup = Path(tempfile.mkdtemp(prefix=".pass2-complete-", dir=paths["dir"]))
    backed_up = []
    installed = []
    try:
        for _, target in pairs:
            if target.exists():
                os.replace(target, backup / target.name)
                backed_up.append(target)
        for source, target in pairs:
            os.replace(source, target)
            installed.append((source, target))
    except OSError as exc:
        for source, target in reversed(installed):
            if target.exists():
                os.replace(target, source)
        for target in reversed(backed_up):
            saved = backup / target.name
            if saved.exists():
                os.replace(saved, target)
        shutil.rmtree(backup, ignore_errors=True)
        print(f"pass2: NOT complete — could not install checkpoint files: {exc}")
        return False
    shutil.rmtree(backup, ignore_errors=True)
    return True


def main(argv=None):
    parser = argparse.ArgumentParser(description="Audit and complete a Pass-2 fragment and its topology seed.")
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
    if not paths["pass2_layout_wip"].exists():
        print(f"pass2: REFUSED — missing topology seed {paths['pass2_layout_wip']}")
        return 1
    audit = subprocess.run(
        [sys.executable, str(ROOT / "generation" / "checks" / "pass2_audit.py"), str(wip)],
        cwd=ROOT,
    )
    if audit.returncode != 0:
        print(f"pass2: NOT complete — the audit failed; {wip} is left for repair")
        return audit.returncode
    record, errors = _new_record(wip, paths["pass2_layout_wip"])
    if errors:
        _print_errors(errors)
        print(f"pass2: NOT complete — the topology seed failed; {wip} is left for repair")
        return 1
    fd, json_tmp = tempfile.mkstemp(prefix=".pass2-layout-", suffix=".json", dir=paths["dir"])
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(topology_seed.json_bytes(record))
    except Exception:
        try:
            os.unlink(json_tmp)
        except OSError:
            pass
        raise
    try:
        words = words_from_source(args)
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        try:
            os.unlink(json_tmp)
        except OSError:
            pass
        print(f"pass2: the audit and topology seed passed but the ledger could not be updated: {exc}")
        return 1
    if not _install_completion(paths, json_tmp):
        try:
            os.unlink(json_tmp)
        except OSError:
            pass
        return 1
    if args.words_file:
        try:
            discard_words_file(args.words_file)
        except OSError as exc:
            print(f"pass2: WARNING could not delete {args.words_file}: {exc}", file=sys.stderr)
    print(f"pass2: COMPLETE {final} (+{result['added']} word(s), {result['total']} total; "
          f"topology: {paths['pass2_layout']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())