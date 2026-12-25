#!/usr/bin/env python3
"""Extract current-lesson roadmap and vocabulary KVs into a task's kv.json.

Usage:
  python generation/checks/extract_kv.py roadmap --track tracks/Kids --lesson 17 --kv-id ID
  python generation/checks/extract_kv.py vocabulary --track tracks/Kids --lesson 17 --kv-id ID --max-values 10

Each ROADMAP pass value is an array of its output lines. CEFR is extracted from
the current roadmap entry when present. REINFORCEMENT_VOCABULARY holds the most
recent prior lesson; AVOIDANCE_VOCABULARY holds up to nine earlier lessons. The
extracted ROADMAP and vocabulary keys overwrite the previous lesson's values,
so each lesson can use stable KV paths.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from trackpaths import ROOT, ledger_path, track_rel

TOOLS_DIR = ROOT / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from resolver_mcp import (
    KV_PATH_ENV,
    kv_path_for_task_id,
    load_kv_file,
    merge_kv_object_impl,
    save_kv_file,
)


def roadmap_payload(track: str, lesson: int) -> dict:
    track_arg = track_rel(track)
    passes = {}
    for pass_n in (0, 1, 2):
        result = subprocess.run(
            ["node", str(ROOT / "generation" / "roadmap-entry.mjs"),
             track_arg, str(lesson), f"--pass={pass_n}"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        if result.returncode != 0:
            detail = (result.stderr or result.stdout).strip()
            raise RuntimeError(f"roadmap-entry failed for lesson {lesson} pass {pass_n}: {detail}")
        passes[f"PASS{pass_n}"] = [line for line in result.stdout.splitlines() if line.strip()]
    payload = {"ROADMAP": passes, "LESSON_NUMBER": lesson}
    in_current_entry = False
    for line in passes["PASS1"]:
        if line.startswith(f"## [{lesson}]"):
            in_current_entry = True
            continue
        if not in_current_entry:
            continue
        match = re.match(r"^\s*(?:[-*+]\s*)?\[CEFR\]:\s*(.+?)\s*$", line)
        if match:
            payload["CEFR"] = match.group(1)
            break
    return payload


def vocabulary_payload(track: str, lesson: int, max_values: int = 10) -> dict:
    ledger = ledger_path(track, lesson)
    if not ledger.is_file():
        return {"REINFORCEMENT_VOCABULARY": {}, "AVOIDANCE_VOCABULARY": {}}
    data = json.loads(ledger.read_text(encoding="utf-8"))
    entries = []
    for raw_number, words in (data.get("lessons") or {}).items():
        try:
            number = int(raw_number)
        except (TypeError, ValueError):
            continue
        if number < lesson and isinstance(words, list):
            entries.append((number, words))
    entries.sort(key=lambda item: item[0])
    if max_values is not None:
        if max_values <= 0:
            entries = []
        else:
            entries = entries[-max_values:]
    reinforcement = entries[-1:]
    avoidance = entries[:-1]
    return {
        "REINFORCEMENT_VOCABULARY": {
            str(n): words for n, words in reversed(reinforcement)
        },
        "AVOIDANCE_VOCABULARY": {
            str(n): words for n, words in reversed(avoidance)
        },
    }


def build_parser():
    parser = argparse.ArgumentParser(description="Extract current-lesson KVs into a task's kv.json.")
    sub = parser.add_subparsers(dest="command", required=True)

    roadmap = sub.add_parser("roadmap", help="Extract stable ROADMAP pass fragments for the current lesson")
    vocab = sub.add_parser("vocabulary", help="Extract reinforcement and avoidance vocabulary KVs")

    for command in (roadmap, vocab):
        command.add_argument("--track", required=True)
        command.add_argument("--lesson", type=int, required=True)
        kv_target = command.add_mutually_exclusive_group(required=True)
        kv_target.add_argument("--kv-id", help="Cline task ID")
        kv_target.add_argument("--kv-file", help="Explicit kv.json path (batch internal)")
    vocab.add_argument("--max-values", type=int, default=10)
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        if args.command == "roadmap":
            payload = roadmap_payload(args.track, args.lesson)
        else:
            payload = vocabulary_payload(args.track, args.lesson, args.max_values)
        kv_path = Path(args.kv_file) if args.kv_file else kv_path_for_task_id(args.kv_id)
        os.environ[KV_PATH_ENV] = str(kv_path)
        stored = merge_kv_object_impl(payload, initialize=True)
        if args.command == "roadmap" and "CEFR" not in payload and kv_path.is_file():
            store = load_kv_file(kv_path)
            if "CEFR" in store:
                store.pop("CEFR", None)
                save_kv_file(store, kv_path)
    except Exception as exc:
        print(f"extract_kv: {exc}", file=sys.stderr)
        return 1
    print(f"extract_kv: stored {', '.join(stored)} in {kv_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
