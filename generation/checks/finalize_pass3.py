"""Finalize a Pass-3 optimized page.

Pass 3 only formats the page; the optimizer owns layout validation. This helper
requires the current `lesson_<NN>_optimized.html` and `lesson_<NN>.report.json`,
promotes the optimized page to `lesson_<NN>.html`, rebuilds the derived indexes,
and commits and pushes the page with the ledger and referenced media. A WIP page
also requires the current Pass-2 topology seed and generated record. A failure
before commit leaves the WIP file in place and commits nothing; a push failure
returns the page to the optimized artifact and leaves the local commit in place.

Usage:
  python generation/checks/finalize_pass3.py tracks/Kids 01 [--no-commit] [--no-index]
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from trackpaths import ROOT, lesson_paths, ledger_path

_GENERATION = ROOT / "generation"
if str(_GENERATION) not in sys.path:
    sys.path.insert(0, str(_GENERATION))
import topology_seed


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


def _seed_problem(paths):
    """Return a reason when the Pass-2 topology checkpoint is missing or stale."""
    source, record_path = paths["pass2_layout"], paths["pass2_layout_json"]
    if not source.exists():
        return f"missing topology seed {source}"
    if not record_path.exists():
        return f"missing topology record {record_path}"
    try:
        html_text, _ = topology_seed.read_html(paths["pass2"])
        seed_text = source.read_text(encoding="utf-8-sig")
        record, errors = topology_seed.compile_seed(html_text, seed_text)
        if errors:
            return "topology seed failed: " + "; ".join(str(error) for error in errors)
        existing = json.loads(record_path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        return f"cannot read topology checkpoint: {exc}"
    if existing != record:
        return f"topology record {record_path} does not match the HTML and seed"
    return ""


def _report_problem(paths):
    """Return a reason when the optimizer output or its report is not current."""
    optimized, report_path = paths["pass3_optimized"], paths["pass3_report"]
    if not optimized.exists():
        return f"missing optimized page {optimized}"
    if not report_path.exists():
        return f"missing optimizer report {report_path}"
    try:
        payload = json.loads(report_path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        return f"cannot read optimizer report: {exc}"
    if not isinstance(payload, dict):
        return "optimizer report is not a JSON object"
    if payload.get("ok") is not True:
        return "optimizer report is not ok"
    result = payload.get("result")
    if not isinstance(result, dict):
        return "optimizer report has no result object"
    if result.get("ok") is not True:
        return "optimizer result is not ok"
    errors = result.get("validationErrors")
    if not isinstance(errors, list):
        return "optimizer report has no validationErrors list"
    if errors:
        return "optimizer validation failed: " + "; ".join(str(error) for error in errors[:3])
    sections = result.get("sectionScores")
    if not isinstance(sections, list):
        return "optimizer report has no sectionScores list"
    unresolved = []
    for section in sections:
        if not isinstance(section, dict):
            continue
        seed = section.get("seed")
        violations = seed.get("violations") if isinstance(seed, dict) else None
        try:
            count = int(violations or 0)
        except (TypeError, ValueError):
            return "optimizer report has invalid seed violations"
        if count:
            unresolved.append(f"{section.get('section', '?')}={count}")
    if unresolved:
        return "optimizer left seed violations: " + ", ".join(unresolved)
    inputs = [
        paths["pass3_wip"], paths["pass2"],
        paths["pass2_layout"], paths["pass2_layout_json"],
    ]
    try:
        newest_input = max(path.stat().st_mtime_ns for path in inputs if path.exists())
        if (optimized.stat().st_mtime_ns < newest_input
                or report_path.stat().st_mtime_ns < newest_input):
            return "optimizer artifacts are older than the WIP or Pass-2 checkpoint"
    except OSError as exc:
        return f"cannot stat optimizer artifacts: {exc}"
    return ""


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True)


def push():
    result = git("push")
    if result.returncode != 0:
        print(result.stdout + result.stderr)
        return False
    return True


def main(argv=None):
    parser = argparse.ArgumentParser(description="Finalize a Pass-3 page.")
    parser.add_argument("track")
    parser.add_argument("lesson", type=int)
    parser.add_argument("--no-commit", action="store_true")
    parser.add_argument("--no-index", action="store_true")
    args = parser.parse_args(argv)

    paths = lesson_paths(args.track, args.lesson)
    wip, optimized, final = paths["pass3_wip"], paths["pass3_optimized"], paths["final"]
    already = final.exists() and not optimized.exists()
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
        seed_problem = _seed_problem(paths)
        if seed_problem:
            print(f"pass3: REFUSED — {seed_problem}")
            return 1
        report_problem = _report_problem(paths)
        if report_problem:
            print(f"pass3: REFUSED — {report_problem}")
            return 1
        os.replace(optimized, final)
        promoted = True
        print(f"pass3: COMPLETE {final}")

    if not args.no_index:
        index = subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
        if index.returncode != 0:
            print("pass3: index build failed; the page was finalized but not committed")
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
            if final.exists():
                os.replace(final, optimized)
                if not args.no_index:
                    subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
            print("pass3: push failed; the page was returned to the optimized artifact")
            return 1
        print("pass3: pushed")
        return 0
    message = f"lesson {args.track} {args.lesson:02d}: pass 3 finalized"
    commit = git("commit", "-m", message)
    if commit.returncode != 0:
        print(commit.stdout + commit.stderr)
        if promoted:
            os.replace(final, optimized)
            if not args.no_index:
                # The failed commit must not leave lessons.json pointing at a page
                # that is no longer in its final location.
                subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
            print("pass3: commit failed; the page was returned to the optimized artifact")
        else:
            print("pass3: commit failed; the already-complete page was left in place")
        return 1
    print(f"pass3: committed {message}")
    if not push():
        if final.exists():
            os.replace(final, optimized)
            if not args.no_index:
                subprocess.run(["node", "generation/build-index.mjs"], cwd=ROOT)
        print("pass3: push failed; the page was returned to the optimized artifact")
        return 1
    print("pass3: pushed")
    return 0


if __name__ == "__main__":
    sys.exit(main())