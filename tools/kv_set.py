#!/usr/bin/env python3
"""Merge a task's KV value file into its kv.json via the resolver storage code.

Usage:
  python tools/kv_set.py --kv-id <taskId> .cline-summaries/<taskId>/values.json
  python tools/kv_set.py --kv-id <taskId> --key CEFR_LEVEL .cline-summaries/<taskId>/values.json

The value file is a valid UTF-8 JSON document. A JSON object merges its
top-level keys (overwrite matching keys, append new keys). A scalar or array
is stored under --key. The value file is deleted after a successful merge.
"""

import argparse
import os
import sys
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from resolver_mcp import KV_PATH_ENV, kv_path_for_task_id, merge_kv_file_impl


def main(argv=None):
    parser = argparse.ArgumentParser(description="Merge a resolved KV value file into a task's kv.json.")
    parser.add_argument("--kv-id", required=True, help="Cline task ID")
    parser.add_argument("--key", default="", help="KV key for a scalar/array value file (bare or bracketed, dot paths allowed)")
    parser.add_argument("value_file", help="UTF-8 JSON value file; deleted after a successful merge")
    args = parser.parse_args(argv)

    try:
        kv_path = kv_path_for_task_id(args.kv_id)
        os.environ[KV_PATH_ENV] = str(kv_path)
        result = merge_kv_file_impl(
            args.value_file,
            key=args.key or None,
            initialize=True,
        )
    except Exception as exc:
        print(f"kv_set: {exc}", file=sys.stderr)
        return 1

    if result.get("warning"):
        print(f"kv_set: WARNING {result['warning']}", file=sys.stderr)
    print(f"kv_set: stored {', '.join(result['stored']) or '(nothing)'} in {kv_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
