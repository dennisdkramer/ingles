#!/usr/bin/env python3
"""Extract fixed pre-run roadmap and vocabulary KVs into a task's kv.json.

Usage:
  python generation/checks/extract_kv.py roadmap --track tracks/Kids --lessons 1-3 --kv-id ID
  python generation/checks/extract_kv.py vocabulary --track tracks/Kids --lessons 1 --kv-id ID --max-values 10
"""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

from trackpaths import ROOT, resolve_track_dir, track_rel

TOOLS_DIR = ROOT / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from resolver_mcp import KV_PATH_ENV, kv_path_for_task_id, merge_kv_object_impl


def parse_lessons(spec: str) -> list[int]:
    out = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start, end = part.split("-", 1)
            out.update(range(int(start), int(end) + 1))
        else:
            out.add(int(part))
    if not out:
        raise ValueError("no lesson numbers in " + spec)
    return sorted(out)


def roadmap_payload(track: str, lessons: list[int]) -> dict:
    track_arg = track_rel(track)
    roadmap = {}
    for number in lessons:
        passes = {}
        for pass_n in (0, 1, 2):
            result = subprocess.run(
                ["node", str(ROOT / "generation" / "roadmap-entry.mjs"),
                 track_arg, str(number), f"--pass={pass_n}"],
                cwd=ROOT,
                capture_output=True,
                text=True,
                encoding="utf-8",
            )
            if result.returncode != 0:
                detail = (result.stderr or result.stdout).strip()
                raise RuntimeError(f"roadmap-entry failed for lesson {number} pass {pass_n}: {detail}")
            passes[f"PASS{pass_n}"] = result.stdout.rstrip()
        roadmap[str(number)] = passes
    return {"ROADMAP": roadmap}


def vocabulary_payload(track: str, lessons: list[int], max_values: int = 10) -> dict:
    ledger = resolve_track_dir(track) / "track_ledger.json"
    if not ledger.is_file():
        return {"KNOWN_VOCABULARY": {}}
    data = json.loads(ledger.read_text(encoding="utf-8"))
    entries = []
    for raw_number, words in (data.get("lessons") or {}).items():
        try:
            number = int(raw_number)
        except (TypeError, ValueError):
            continue
        if number < min(lessons) and isinstance(words, list):
            entries.append((number, words))
    entries.sort(key=lambda item: item[0])
    if max_values is not None:
        if max_values <= 0:
            entries = []
        else:
            entries = entries[-max_values:]
    return {"KNOWN_VOCABULARY": {str(n): words for n, words in reversed(entries)}}


def build_parser():
    parser = argparse.ArgumentParser(description="Extract pre-run KVs into a task's kv.json.")
    sub = parser.add_subparsers(dest="command", required=True)

    roadmap = sub.add_parser("roadmap", help="Extract ROADMAP pass fragments for the requested lessons")
    roadmap.add_argument("--track", required=True)
    roadmap.add_argument("--lessons", required=True)
    roadmap.add_argument("--kv-id", required=True)

    vocab = sub.add_parser("vocabulary", help="Extract recent prior KNOWN_VOCABULARY lesson children")
    vocab.add_argument("--track", required=True)
    vocab.add_argument("--lessons", required=True)
    vocab.add_argument("--kv-id", required=True)
    vocab.add_argument("--max-values", type=int, default=10)
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        lessons = parse_lessons(args.lessons)
        if args.command == "roadmap":
            payload = roadmap_payload(args.track, lessons)
        else:
            payload = vocabulary_payload(args.track, lessons, args.max_values)
        kv_path = kv_path_for_task_id(args.kv_id)
        os.environ[KV_PATH_ENV] = str(kv_path)
        stored = merge_kv_object_impl(payload, initialize=True)
    except Exception as exc:
        print(f"extract_kv: {exc}", file=sys.stderr)
        return 1
    print(f"extract_kv: stored {', '.join(stored)} in {kv_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
