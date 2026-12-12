#!/usr/bin/env python3
"""Validate a generated roadmap and its L1->L2 trap map.

Usage:
  python generation/checks/roadmap_check.py tracks/<track> [--draft]

Default paths are <track>/roadmap.md and <track>/l1_traps.json.
With --draft, both are read from <track>/roadmap-work/.
"""

import argparse
import csv
import json
import re
import sys
from pathlib import Path

HEADING_RE = re.compile(r"^## \[(\d+)\]\s*-\s*(.+?)\s*$")
FIELD_RE = re.compile(r"^\s*-\s*([^:]+):(?:\s*(.*))?$")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$")
TRAP_ID_RE = re.compile(r"^[a-z][a-z0-9_]*$")
DEEPENS_RE = re.compile(r"^\[\d+\](?:\s*,\s*\[\d+\])*$")

REQUIRED_FIELDS = ("Focus", "Concepts", "Deepens", "Vocabulary", "Clip", "Also carries")
OPTIONAL_FIELDS = ("Examples",)
FORBIDDEN_FIELDS = ("Uses", "Teaches")
ALLOWED_FIELDS = set(REQUIRED_FIELDS) | set(OPTIONAL_FIELDS)
EMPTY_VALUES = {"", "—", "–", "-"}


def split_items(value):
    if value.strip() in EMPTY_VALUES:
        return []
    try:
        row = next(csv.reader([value], skipinitialspace=True))
    except (csv.Error, StopIteration):
        row = value.split(",")
    return [item.strip() for item in row if item.strip()]


def parse_roadmap(path):
    entries = []
    errors = []
    try:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
    except OSError as exc:
        return [], [f"{path}: cannot read roadmap: {exc}"]

    current = None
    for lineno, line in enumerate(lines, 1):
        heading = HEADING_RE.match(line)
        if heading:
            current = {
                "n": int(heading.group(1)),
                "title": heading.group(2).strip(),
                "line": lineno,
                "fields": {},
                "field_lines": {},
            }
            entries.append(current)
            continue
        if current is None:
            continue
        field = FIELD_RE.match(line)
        if not field:
            continue
        name = field.group(1).strip()
        value = (field.group(2) or "").strip()
        if name in current["fields"]:
            errors.append(f"{path}:{lineno}: duplicate field {name!r} in lesson {current['n']}")
            continue
        current["fields"][name] = value
        current["field_lines"][name] = lineno
    return entries, errors


def parse_deepens(value, lesson_n, path, lineno):
    text = value.strip()
    if text.lower() == "none":
        return [], []
    if not DEEPENS_RE.fullmatch(text):
        return [], [f"{path}:{lineno}: Deepens must be 'none' or bracketed earlier lesson numbers"]
    refs = [int(n) for n in re.findall(r"\d+", text)]
    errors = []
    if len(refs) > 4:
        errors.append(f"{path}:{lineno}: Deepens names more than four lessons")
    if len(refs) != len(set(refs)):
        errors.append(f"{path}:{lineno}: Deepens repeats a lesson number")
    for ref in refs:
        if ref < 1 or ref >= lesson_n:
            errors.append(f"{path}:{lineno}: Deepens references lesson {ref}, not an earlier lesson")
    return refs, errors


def validate_traps(path, lesson_count):
    if not path.exists():
        return [f"{path}: missing trap map"], 0
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"{path}: cannot read trap map: {exc}"], 0
    if not isinstance(data, list):
        return [f"{path}: trap map must be a JSON array"], 0

    errors = []
    seen_ids = set()
    for index, item in enumerate(data, 1):
        where = f"{path}: trap {index}"
        if not isinstance(item, dict):
            errors.append(f"{where}: must be an object")
            continue
        for key in ("id", "category", "trap", "unlock_lesson"):
            if key not in item:
                errors.append(f"{where}: missing {key!r}")
        trap_id = item.get("id")
        if not isinstance(trap_id, str):
            errors.append(f"{where}: id must be a snake_case identifier")
        else:
            if not TRAP_ID_RE.fullmatch(trap_id):
                errors.append(f"{where}: id must be a snake_case identifier")
            if trap_id in seen_ids:
                errors.append(f"{where}: duplicate id {trap_id!r}")
            else:
                seen_ids.add(trap_id)
        for key in ("category", "trap"):
            if key in item and (not isinstance(item[key], str) or not item[key].strip()):
                errors.append(f"{where}: {key} must be a non-empty string")
        unlock = item.get("unlock_lesson")
        if isinstance(unlock, bool) or not isinstance(unlock, int):
            errors.append(f"{where}: unlock_lesson must be an integer")
        elif not 1 <= unlock <= lesson_count:
            errors.append(f"{where}: unlock_lesson {unlock} is outside lessons 1–{lesson_count}")
    return errors, len(data)


def check_roadmap(roadmap_path, traps_path):
    """Return (errors, stats) for a roadmap and trap map."""
    roadmap_path = Path(roadmap_path)
    traps_path = Path(traps_path)
    entries, errors = parse_roadmap(roadmap_path)
    if not entries:
        errors.append(f"{roadmap_path}: no '## [NN]' lesson entries found")

    seen_concepts = {}
    seen_vocabulary = {}
    for expected_n, entry in enumerate(entries, 1):
        n = entry["n"]
        fields = entry["fields"]
        if n != expected_n:
            errors.append(
                f"{roadmap_path}:{entry['line']}: lesson {n} is out of sequence; expected {expected_n}"
            )
        if re.match(r"(?i)^exam\b", entry["title"]):
            errors.append(f"{roadmap_path}:{entry['line']}: exam entries are not allowed")

        for name in fields:
            if name in FORBIDDEN_FIELDS:
                errors.append(
                    f"{roadmap_path}:{entry['field_lines'][name]}: {name}: is not part of the field contract"
                )
            elif name not in ALLOWED_FIELDS:
                errors.append(
                    f"{roadmap_path}:{entry['field_lines'][name]}: unknown field {name!r}"
                )
        for name in REQUIRED_FIELDS:
            if name not in fields:
                errors.append(f"{roadmap_path}:{entry['line']}: lesson {n} is missing {name}:")

        focus = fields.get("Focus", "")
        if not focus or focus in EMPTY_VALUES:
            errors.append(
                f"{roadmap_path}:{entry['field_lines'].get('Focus', entry['line'])}: Focus is empty"
            )

        concepts_value = fields.get("Concepts", "")
        slugs = re.findall(r"`([^`]+)`", concepts_value)
        if not slugs:
            errors.append(
                f"{roadmap_path}:{entry['field_lines'].get('Concepts', entry['line'])}: Concepts needs at least one slug"
            )
        else:
            remainder = re.sub(r"`[^`]+`", "", concepts_value)
            if remainder.strip(" ,;"):
                errors.append(
                    f"{roadmap_path}:{entry['field_lines']['Concepts']}: Concepts has text outside its slugs"
                )
            for slug in slugs:
                if not SLUG_RE.fullmatch(slug):
                    errors.append(
                        f"{roadmap_path}:{entry['field_lines']['Concepts']}: invalid concept slug {slug!r}"
                    )
                if slug in seen_concepts:
                    errors.append(
                        f"{roadmap_path}:{entry['field_lines']['Concepts']}: concept {slug!r} is also taught in lesson {seen_concepts[slug]}"
                    )
                else:
                    seen_concepts[slug] = n

        if "Deepens" in fields:
            _, deepen_errors = parse_deepens(
                fields["Deepens"], n, roadmap_path, entry["field_lines"]["Deepens"]
            )
            errors.extend(deepen_errors)

        if "Vocabulary" in fields:
            for item in split_items(fields["Vocabulary"]):
                key = item.casefold()
                if key in seen_vocabulary:
                    first_n, first_item = seen_vocabulary[key]
                    errors.append(
                        f"{roadmap_path}:{entry['field_lines']['Vocabulary']}: vocabulary {item!r} repeats lesson {first_n} ({first_item!r})"
                    )
                else:
                    seen_vocabulary[key] = (n, item)

    trap_errors, trap_count = validate_traps(traps_path, len(entries))
    errors.extend(trap_errors)
    return errors, {"lessons": len(entries), "traps": trap_count}


def main(argv=None):
    parser = argparse.ArgumentParser(description="Validate a generated roadmap and trap map.")
    parser.add_argument("track", help="track directory, e.g. tracks/Kids")
    parser.add_argument(
        "--draft",
        action="store_true",
        help="read roadmap.md and l1_traps.json from <track>/roadmap-work/",
    )
    args = parser.parse_args(argv)

    base = Path(args.track)
    if args.draft:
        base = base / "roadmap-work"
    errors, stats = check_roadmap(base / "roadmap.md", base / "l1_traps.json")
    for error in errors:
        print(error)
    if errors:
        return 1
    print(f"roadmap: OK ({stats['lessons']} lessons, {stats['traps']} traps)")
    return 0


if __name__ == "__main__":
    sys.exit(main())