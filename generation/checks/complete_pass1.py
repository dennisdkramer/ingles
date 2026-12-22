"""Mark a Pass-1 WIP fragment complete.

Checks the fragment is non-empty and has no shell/layout constructs, appends the
lesson's taught vocabulary to the ledger, then renames
`lesson_<NN>.pass1.wip.html` to `lesson_<NN>.pass1.html`. The renamed file is
the only thing Pass 2 is allowed to read. Lesson 00 resolves to
`tracks/Track Templates/lessons/` and may carry a `_<title>` suffix.

Usage:
  python generation/checks/complete_pass1.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.pass1.words.json
"""

import argparse
import os
import sys
from pathlib import Path

from bs4 import BeautifulSoup

from trackpaths import lesson_paths
from ledger_update import add_words_source, discard_words_file, sync_known_vocabulary, update_ledger, words_from_source
from pass2_audit import check_fragment


def _lesson_slug(args):
    if args.lesson != 0 or not args.words_file:
        return None
    name = Path(args.words_file).name
    prefix = f"lesson_{args.lesson:02d}_"
    if not name.startswith(prefix):
        return None
    return name[len(prefix):].split(".", 1)[0]


def main(argv=None):
    parser = argparse.ArgumentParser(description="Complete a Pass-1 fragment.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    add_words_source(parser, required=True)
    args = parser.parse_args(argv)

    paths = lesson_paths(args.track, args.lesson, slug=_lesson_slug(args))
    wip, final = paths["pass1_wip"], paths["pass1"]
    if not wip.exists():
        if final.exists():
            print(f"pass1: {final} is already complete")
            return 0
        print(f"pass1: no WIP fragment at {wip}")
        return 1
    text = wip.read_text(encoding="utf-8")
    if not text.strip():
        print(f"pass1: {wip} is empty")
        return 1
    soup = BeautifulSoup(text, "html.parser")
    problems = check_fragment(soup)
    if soup.find("h1") is None:
        problems.append("the fragment has no <h1> lesson title")
    if problems:
        print("pass1: the WIP is not a valid fragment:")
        for problem in problems[:10]:
            print("  " + problem)
        return 1
    try:
        words = words_from_source(args)
        result = update_ledger(args.track, args.lesson, words)
        sync_known_vocabulary(args.lesson, words)
    except Exception as exc:
        print(f"pass1: could not update the ledger or KNOWN_VOCABULARY: {exc}")
        return 1
    os.replace(wip, final)
    if args.words_file:
        try:
            discard_words_file(args.words_file)
        except OSError as exc:
            print(f"pass1: WARNING could not delete {args.words_file}: {exc}", file=sys.stderr)
    print(f"pass1: COMPLETE {final} (+{result['added']} word(s), {result['total']} total)")
    return 0


if __name__ == "__main__":
    sys.exit(main())