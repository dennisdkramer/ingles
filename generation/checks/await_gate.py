"""Wait for a rolling-batch gate file, or stop cleanly when the batch halts.

Usage:
  python generation/checks/await_gate.py <gate-file> [--stop <stop-file>] [--timeout 7200]

Exit 0 = gate opened, 3 = batch stopped, 4 = timed out. The batch creates the
gate when the preceding lesson has completed the same pass; a task waiting here
makes no model calls until it returns.
"""

import argparse
import sys
import time
from pathlib import Path


def main(argv=None):
    parser = argparse.ArgumentParser(description="Wait for a rolling-batch gate.")
    parser.add_argument("gate")
    parser.add_argument("--stop", default="")
    parser.add_argument("--timeout", type=int, default=7200)
    args = parser.parse_args(argv)

    gate = Path(args.gate)
    stop = Path(args.stop) if args.stop else None
    deadline = time.time() + args.timeout if args.timeout > 0 else None
    announced = False
    while True:
        if stop is not None and stop.exists():
            print(f"gate: STOP — the batch halted before {gate.name}; end this task.")
            return 3
        if gate.exists():
            print(f"gate: OPEN {gate}")
            return 0
        if deadline is not None and time.time() > deadline:
            print(f"gate: TIMEOUT waiting for {gate}")
            return 4
        if not announced:
            print(f"gate: waiting for {gate}")
            announced = True
        time.sleep(2)


if __name__ == "__main__":
    sys.exit(main())