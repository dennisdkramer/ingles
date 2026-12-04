"""Verify a Pass-3 WIP page and promote it to the final lesson filename.

`generation/checks/lesson-page-check.mjs verify` is the gate. On success the WIP
page becomes `lesson_<NN>.html`; the lightweight index build then runs so the
lesson is linked when the page is pushed. The final page, the derived indexes, the
track ledger, and referenced media are committed together. On failure the WIP
file stays where it is and no final page exists.

Usage:
  python generation/checks/verify_pass3.py tracks/Kids 01 [--no-commit] [--no-index]
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from trackpaths import ROOT, lesson_paths, ledger_path


def referenced_media(html_path: Path):
    text = html_path.read_text(encoding="utf-8")
    found = []
    for raw in re.findall(r'(?:src|href)="([^"]+)"', text):
        if raw.startswith(("http://", "https://", "data:", "#", "javascript:", "mailto:")):
            continue
        clean = raw.split("?")[0].split("#")[0]
        if not clean or clean.endswith(".html"):
            continue
        target = (html_path.parent / clean).resolve()
        try:
            rel = target.relative_to(ROOT)
        except ValueError:
            continue
        if target.exists():
            found.append(str(rel))
    return found


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Verify and promote a Pass-3 page.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    parser.add_argument("--no-commit", action="store_true")
    parser.add_argument("--no-index", action="store_true")
    args = parser.parse_args(argv)

    paths = lesson_paths(args.track, args.lesson)
    wip, final = paths["pass3_wip"], paths["final"]
    already = not wip.exists() and final.exists()
    promoted = False
    if already:
        print(f"pass3: {final} is already complete")
    else:
        if not paths["pass2"].exists():
            print(f"pass3: REFUSED — missing Pass-2 checkpoint {paths['pass2']}")
            return 1
        if not wip.exists():
            print(f"pass3: no WIP page at {wip}")
            return 1
        rel_wip = wip.relative_to(ROOT).as_posix()
        check = subprocess.run(
            ["node", "generation/checks/lesson-page-check.mjs", "verify", "--no-shot", rel_wip],
            cwd=ROOT,
        )
        if check.returncode != 0:
            print(f"pass3: NOT complete — verify failed; {wip} is left for repair")
            return check.returncode
        os.replace(wip, final)
        promoted = True
        print(f"pass3: COMPLETE {final}")

    if not args.no_index:
        index = subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
        if index.returncode != 0:
            print("pass3: index build failed; the page was verified but not committed")
            return 1

    if args.no_commit:
        return 0
    media = referenced_media(final)
    add = [
        str(final.relative_to(ROOT)),
        str(ledger_path(args.track).relative_to(ROOT)),
        "lessons.json",
        "tracks.json",
    ]
    clips = ROOT / "generation" / "media" / "clips.json"
    if clips.exists():
        add.append("generation/media/clips.json")
    touched = ROOT / ".cache" / "build-index-touched.json"
    if not args.no_index and touched.exists():
        try:
            for rel in json.loads(touched.read_text(encoding="utf-8")):
                if rel and (ROOT / rel).exists():
                    add.append(rel)
        except Exception as exc:
            print(f"pass3: warning: could not read the index build's write list: {exc}")
    add.extend(media)
    git("add", "--", *dict.fromkeys(add))
    if git("diff", "--cached", "--quiet").returncode == 0:
        print("pass3: nothing to commit")
        return 0
    message = f"lesson {args.track} {args.lesson:02d}: pass 3 verified"
    commit = git("commit", "-m", message)
    if commit.returncode != 0:
        print(commit.stdout + commit.stderr)
        if promoted:
            os.replace(final, wip)
            if not args.no_index:
                # The failed commit must not leave lessons.json pointing at a page
                # that is no longer in its final location.
                subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
            print("pass3: commit failed; the page was returned to WIP")
        else:
            print("pass3: commit failed; the already-complete page was left in place")
        return 1
    print(f"pass3: committed {message}")
    return 0


if __name__ == "__main__":
    sys.exit(main())