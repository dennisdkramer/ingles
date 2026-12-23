"""Scrape and sequentially replace Pass 1 pronunciation spans.

The Pass 1b model task reads the scraped span strings and writes one
replacement span per line. This helper owns the deterministic scrape and
one-for-one swap into the lesson WIP fragment.
"""

import argparse
import json
import re
import sys
from pathlib import Path

try:
    from .trackpaths import lesson_paths
except ImportError:
    from trackpaths import lesson_paths

SPAN_RE = re.compile(r'<span class="pron">(.*?)</span>', re.DOTALL)
FULL_SPAN_RE = re.compile(r'<span class="pron">.*</span>', re.DOTALL)


def scrape_spans(fragment_path: Path) -> list[str]:
    text = Path(fragment_path).read_text(encoding="utf-8-sig")
    return [match.group(1) for match in SPAN_RE.finditer(text)]


def write_span_scrape(fragment_path: Path, output_path: Path) -> int:
    spans = scrape_spans(fragment_path)
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(spans, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return len(spans)


def _replacement_span(line: str) -> str:
    value = line.strip()
    if FULL_SPAN_RE.fullmatch(value):
        return value
    if "<span" in value or "</span>" in value:
        raise ValueError("each replacement must be one span or its inner markup")
    return f'<span class="pron">{value}</span>'


def swap_spans(fragment_path: Path, scrape_path: Path, replacements_path: Path) -> int:
    fragment_path = Path(fragment_path)
    spans = json.loads(Path(scrape_path).read_text(encoding="utf-8-sig"))
    if not isinstance(spans, list) or not all(isinstance(item, str) for item in spans):
        raise ValueError("scrape file must contain a JSON array of span strings")

    raw = Path(replacements_path).read_text(encoding="utf-8-sig")
    lines = [] if not raw.strip() else raw.splitlines()
    if len(lines) != len(spans):
        raise ValueError(
            f"expected {len(spans)} replacement line(s), got {len(lines)}"
        )
    if any(not line.strip() for line in lines):
        raise ValueError("replacement lines must not be empty")
    replacements = [_replacement_span(line) for line in lines]

    text = fragment_path.read_text(encoding="utf-8-sig")
    matches = list(SPAN_RE.finditer(text))
    if len(matches) != len(spans):
        raise ValueError(
            f"fragment has {len(matches)} pronunciation span(s), scrape has {len(spans)}"
        )

    replacement_iter = iter(replacements)
    updated = SPAN_RE.sub(lambda _match: next(replacement_iter), text)
    fragment_path.write_text(updated, encoding="utf-8")
    return len(replacements)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Scrape or replace pronunciation spans.")
    sub = parser.add_subparsers(dest="command", required=True)

    scrape = sub.add_parser("scrape", help="write span strings to a JSON file")
    scrape.add_argument("--fragment", required=True)
    scrape.add_argument("--output", required=True)

    swap = sub.add_parser("swap", help="replace scraped spans sequentially")
    swap.add_argument("--track", required=True)
    swap.add_argument("--lesson", required=True, type=int)
    swap.add_argument("--slug")
    swap.add_argument("--scrape", required=True)
    swap.add_argument("--replacements", required=True)

    args = parser.parse_args(argv)
    try:
        if args.command == "scrape":
            count = write_span_scrape(Path(args.fragment), Path(args.output))
            print(f"pron_spans: scraped {count} span(s)")
            return 0
        paths = lesson_paths(args.track, args.lesson, slug=args.slug)
        count = swap_spans(paths["pass1_wip"], Path(args.scrape), Path(args.replacements))
        print(f"pron_spans: swapped {count} span(s)")
        return 0
    except Exception as exc:
        print(f"pron_spans: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
