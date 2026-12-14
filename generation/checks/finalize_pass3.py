"""Finalize a model-authored Pass-3 WIP page.

The helper requires `lesson_<NN>_wip.html`, checks only shell integrity, promotes
it to `lesson_<NN>.html`, rebuilds the derived indexes, and commits and pushes
the page with the ledger and referenced media. A defective WIP is preserved and
copied to `lesson_<NN>_FAIL.html`. Commit and push failures leave the normal
final filename in place.

Usage:
  python generation/checks/finalize_pass3.py tracks/Kids 01 [--no-commit] [--no-index]
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

from trackpaths import ROOT, lesson_paths, ledger_path

_PLACEHOLDERS = re.compile(
    r"\{\{\s*(?:TARGET_LOCALE|TRACK_LABEL|TRACK|L|LESSON_TITLE)\s*\}\}")
_ASSET_TAG = re.compile(r"<(?:script|link)\b[^>]*>", re.IGNORECASE)
_ASSET_REF = re.compile(r'\b(?:src|href)="([^"]+)"', re.IGNORECASE)
_VOID_TAGS = frozenset({
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
})


class _ContentAreaH1s(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.h1_count = 0
        self.closed = False

    def handle_starttag(self, tag, attrs):
        if self.depth:
            if tag not in _VOID_TAGS:
                self.depth += 1
            if tag == "h1":
                self.h1_count += 1
            return
        if tag == "div" and "content-area" in dict(attrs).get("class", "").split():
            self.depth = 1
            self.closed = False

    def handle_endtag(self, tag):
        if not self.depth or tag in _VOID_TAGS:
            return
        self.depth -= 1
        if self.depth == 0:
            self.closed = True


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


def _normalise_ref(raw):
    return raw.split("#", 1)[0].split("?", 1)[0]


def _asset_refs(text):
    refs = set()
    for tag in _ASSET_TAG.findall(text):
        match = _ASSET_REF.search(tag)
        if match:
            refs.add(_normalise_ref(match.group(1)))
    return refs


def _shell_problem(text):
    """Return a shell-integrity defect, or an empty string when the WIP is sound."""
    if _PLACEHOLDERS.search(text):
        return "unfilled shell placeholder"
    counter = _ContentAreaH1s()
    try:
        counter.feed(text)
        counter.close()
    except Exception as exc:
        return f"cannot parse WIP HTML: {exc}"
    if not counter.closed:
        return "missing or unclosed .content-area"
    if counter.h1_count != 1:
        return f"expected one lesson h1 in .content-area, found {counter.h1_count}"
    shell_path = ROOT / "_shell.html"
    try:
        shell_text = shell_path.read_text(encoding="utf-8")
    except OSError as exc:
        return f"cannot read shell {shell_path}: {exc}"
    missing = sorted(_asset_refs(shell_text) - _asset_refs(text))
    if missing:
        return "missing shared assets: " + ", ".join(missing)
    return ""


def _preserve_failure(wip, fail):
    try:
        shutil.copyfile(wip, fail)
        return True
    except OSError:
        return False


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True)


def push():
    result = git("push")
    if result.returncode != 0:
        print(result.stdout + result.stderr)
        return False
    return True


def main(argv=None):
    parser = argparse.ArgumentParser(description="Finalize a model-authored Pass-3 page.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    parser.add_argument("--no-commit", action="store_true")
    parser.add_argument("--no-index", action="store_true")
    args = parser.parse_args(argv)

    paths = lesson_paths(args.track, args.lesson)
    wip, final, fail = paths["pass3_wip"], paths["final"], paths["pass3_fail"]
    already = final.exists() and not wip.exists()
    if already:
        print(f"pass3: {final} is already complete")
    else:
        if not wip.exists():
            print(f"pass3: no WIP page at {wip}")
            return 1
        try:
            text = wip.read_text(encoding="utf-8")
        except (OSError, UnicodeError) as exc:
            preserved = _preserve_failure(wip, fail)
            detail = f"; preserved {wip} and wrote {fail}" if preserved else ""
            print(f"pass3: REFUSED — cannot read WIP page: {exc}{detail}")
            return 1
        problem = _shell_problem(text)
        if problem:
            preserved = _preserve_failure(wip, fail)
            detail = f"; preserved {wip} and wrote {fail}" if preserved else ""
            print(f"pass3: REFUSED — {problem}{detail}")
            return 1
        try:
            os.replace(wip, final)
        except OSError as exc:
            preserved = _preserve_failure(wip, fail)
            detail = f"; preserved {wip} and wrote {fail}" if preserved else ""
            print(f"pass3: REFUSED — cannot promote WIP page: {exc}{detail}")
            return 1
        try:
            fail.unlink()
        except FileNotFoundError:
            pass
        except OSError as exc:
            print(f"pass3: warning: could not remove stale {fail}: {exc}")
        print(f"pass3: COMPLETE {final}")

    if not args.no_index:
        index = subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
        if index.returncode != 0:
            print("pass3: index build failed; the final page was left in place and not committed")
            return 1

    if args.no_commit:
        return 0
    media = referenced_media(final)
    add = [
        str(final.relative_to(ROOT)),
        str(ledger_path(args.track, args.lesson).relative_to(ROOT)),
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
        if not push():
            print("pass3: push failed; the final page was left in place")
            return 1
        print("pass3: pushed")
        return 0
    message = f"lesson {args.track} {args.lesson:02d}: pass 3 finalized"
    commit = git("commit", "-m", message)
    if commit.returncode != 0:
        print(commit.stdout + commit.stderr)
        print("pass3: commit failed; the final page was left in place")
        return 1
    print(f"pass3: committed {message}")
    if not push():
        print("pass3: push failed; the final page and local commit were left in place")
        return 1
    print("pass3: pushed")
    return 0


if __name__ == "__main__":
    sys.exit(main())