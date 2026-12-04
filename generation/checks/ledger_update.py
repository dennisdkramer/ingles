"""Append a lesson's taught vocabulary to the track's `track_ledger.json` safely.

Concurrent Pass-1/Pass-2 tasks may finish while another task writes the same
ledger. A lock directory plus an atomic rename makes each update a read-modify-
write of the latest file, so one pass cannot overwrite another pass's words.
`unlocked_lemmas` is legacy and is left untouched.

Usage:
  python generation/checks/ledger_update.py tracks/Kids 01 --words-json '["word", "phrase"]'
"""

import argparse
import json
import os
import shutil
import sys
import time
from pathlib import Path

from trackpaths import ledger_path


def update_ledger(track: str, number: int, words) -> dict:
    path = ledger_path(track)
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
    parser.add_argument("--words-json", required=True, help="JSON array of words/phrases")
    args = parser.parse_args(argv)
    try:
        words = json.loads(args.words_json)
    except json.JSONDecodeError as exc:
        print(f"ledger: --words-json is not valid JSON: {exc}")
        return 2
    if not isinstance(words, list):
        print("ledger: --words-json must be a JSON array")
        return 2
    try:
        result = update_ledger(args.track, args.lesson, words)
    except Exception as exc:
        print(f"ledger: {exc}")
        return 1
    print(f"ledger: lesson {result['lesson']} +{result['added']} word(s), "
          f"{result['total']} total, current_lesson={result['current_lesson']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())