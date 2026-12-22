#!/usr/bin/env python3
"""Set one resolved value in a task's kv.json via the resolver's storage code.

Usage:
  python tools/kv_set.py --kv-id <taskId> --key CEFR_LEVEL --value-file .cache/kv/CEFR_LEVEL.json
  python tools/kv_set.py --kv-id <taskId> --key CEFR_LEVEL --value-json '"B1"'
"""

import argparse
import json
import os
import sys
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from resolver_mcp import KV_PATH_ENV, kv_path_for_task_id, set_kv_value_impl


def main(argv=None):
    parser = argparse.ArgumentParser(description="Set one resolved KV value for a task.")
    parser.add_argument("--kv-id", required=True, help="Cline task ID")
    parser.add_argument("--key", required=True, help="KV key (dot paths allowed)")
    value = parser.add_mutually_exclusive_group(required=True)
    value.add_argument("--value-file", help="UTF-8 JSON file containing the value; deleted after success")
    value.add_argument("--value-json", help="JSON value literal")
    args = parser.parse_args(argv)

    try:
        if args.value_file:
            value_path = Path(args.value_file)
            payload = json.loads(value_path.read_text(encoding="utf-8-sig"))
        else:
            payload = json.loads(args.value_json)
        kv_path = kv_path_for_task_id(args.kv_id)
        os.environ[KV_PATH_ENV] = str(kv_path)
        stored = set_kv_value_impl(args.key, payload, initialize=True)
    except Exception as exc:
        print(f"kv_set: {exc}", file=sys.stderr)
        return 1

    if args.value_file:
        try:
            Path(args.value_file).unlink()
        except OSError as exc:
            print(f"kv_set: WARNING could not delete {args.value_file}: {exc}", file=sys.stderr)
    print(f"kv_set: stored {stored} in {kv_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
