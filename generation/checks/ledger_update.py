"""Append a lesson's taught vocabulary to the track's `track_ledger.json` safely.

Concurrent Pass-1/Pass-2 tasks may finish while another task writes the same
ledger. A lock directory plus an atomic rename makes each update a read-modify-
write of the latest file, so one pass cannot overwrite another pass's words.
`unlocked_lemmas` is legacy and is left untouched.

Usage:
  python generation/checks/ledger_update.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.words.json
"""

import argparse
import json
import os
import shutil
import sys
import time
from pathlib import Path

from trackpaths import ROOT, ledger_path

WORDS_FILE_SUFFIX = ".words.json"


def sync_vocabulary_windows(track: str, lesson: int):
    """Refresh reinforcement/avoidance KVs for the next lesson after a ledger update."""
    if not os.environ.get("CLINE_KV_FILE", "").strip():
        return None
    if lesson == 0:
        return None
    checks_dir = str(Path(__file__).resolve().parent)
    if checks_dir not in sys.path:
        sys.path.insert(0, checks_dir)
    from extract_kv import vocabulary_payload
    tools_dir = str(ROOT / "tools")
    if tools_dir not in sys.path:
        sys.path.insert(0, tools_dir)
    from resolver_mcp import merge_kv_object_impl
    return merge_kv_object_impl(vocabulary_payload(track, lesson + 1), initialize=True)


def _as_word_list(raw, source):
    try:
        words = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"{source} is not valid JSON: {exc}") from exc
    if not isinstance(words, list):
        raise ValueError(f"{source} must contain a JSON array")
    return words


def add_words_source(parser, *, required):
    """Add the two vocabulary input forms without requiring JSON on the CLI."""
    source = parser.add_mutually_exclusive_group(required=required)
    source.add_argument(
        "--words-file",
        help=f"UTF-8 JSON array in a *{WORDS_FILE_SUFFIX} temp file; deleted after success",
    )
    # Kept for non-PowerShell callers that safely construct native arguments.
    source.add_argument("--words-json", help=argparse.SUPPRESS)
    return source


def words_from_source(args):
    """Read vocabulary from --words-file, --words-json, or an empty default."""
    file_name = getattr(args, "words_file", None)
    if file_name is not None:
        path = Path(file_name)
        if not path.name.endswith(WORDS_FILE_SUFFIX):
            raise ValueError(f"--words-file must name a *{WORDS_FILE_SUFFIX} temp file")
        if not path.is_file():
            raise FileNotFoundError(f"words file not found: {path}")
        return _as_word_list(path.read_text(encoding="utf-8"), f"words file {path}")
    raw = getattr(args, "words_json", None)
    if raw is None:
        return []
    return _as_word_list(raw, "--words-json")


def discard_words_file(path):
    """Delete only the deliberately named temporary vocabulary handoff."""
    path = Path(path)
    if not path.name.endswith(WORDS_FILE_SUFFIX):
        raise ValueError(f"refusing to delete non-temp file {path}")
    path.unlink()


def update_ledger(track: str, number: int, words) -> dict:
    path = ledger_path(track, number)
    clean = sorted({str(w).strip() for w in words if str(w).strip()}, key=lambda s: (s.lower(), s))
    lock = path.with_name(path.name + ".lockdir")
    deadline = time.time() + 120
    while True:
        try:
            os.mkdir(lock)
            break
        except FileExistsError:
            try:
                if time.time() - lock.stat().st_mtime > 120:
                    shutil.rmtree(lock, ignore_errors=True)
                    continue
            except FileNotFoundError:
                continue
            if time.time() > deadline:
                raise TimeoutError(f"timed out waiting for {lock}")
            time.sleep(0.1)
    try:
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
        else:
            data = {"track": track, "current_lesson": number + 1, "lessons": {}}
        lessons = data.setdefault("lessons", {})
        key = str(number)
        existing = lessons.get(key, [])
        merged = sorted(set(existing) | set(clean), key=lambda s: (s.lower(), s))
        lessons[key] = merged
        data["current_lesson"] = max(int(data.get("current_lesson") or 1), number + 1)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, path)
        return {"lesson": number, "added": len(set(merged) - set(existing)), "total": len(merged),
                "current_lesson": data["current_lesson"]}
    finally:
        shutil.rmtree(lock, ignore_errors=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Append a lesson's vocabulary to its track ledger.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    add_words_source(parser, required=True)
    args = parser.parse_args(argv)
    try:
        words = words_from_source(args)
    except Exception as exc:
        print(f"ledger: {exc}")
        return 2
    try:
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        print(f"ledger: {exc}")
        return 1
    if args.words_file:
        try:
            discard_words_file(args.words_file)
        except OSError as exc:
            print(f"ledger: WARNING could not delete {args.words_file}: {exc}", file=sys.stderr)
    print(f"ledger: lesson {result['lesson']} +{result['added']} word(s), "
          f"{result['total']} total, current_lesson={result['current_lesson']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())