"""Author deterministic --gap-w widths onto typed inputs.

Runs between Pass 2 and Pass 3 (called by complete_pass2.py after the audit) so the
Pass-2 checkpoint carries the field widths Pass 3 lays out against. The width is
derived from the longest accepted alternative in data-answer; an existing
--gap-w declaration is replaced. Other inline style declarations are preserved.

Usage:
  python generation/checks/author_gap_widths.py <fragment-or-page.html>
"""

import html as html_lib
import re
import sys
from pathlib import Path

INPUT_RE = re.compile(r"<input\b[^>]*>", re.I)
ANSWER_RE = re.compile(r"(\bdata-answer\s*=\s*)([\"'])(.*?)\2", re.I | re.S)
STYLE_RE = re.compile(r"(\bstyle\s*=\s*)([\"'])(.*?)\2", re.I | re.S)
TYPE_RE = re.compile(r"\btype\s*=\s*([\"'])([^\"']*)\1", re.I)
GAP_W_RE = re.compile(r"(^|;)\s*--gap-w\s*:[^;]*", re.I)


def gap_width_for(answer):
    """CSS width for the longest alternative in a data-answer value."""
    plain = html_lib.unescape(answer or "")
    longest = max((len(alt.strip()) for alt in plain.split("|")), default=0)
    return f"calc({max(3, longest + 1)}ch + 1.2em)"


def _style_with_gap(style, width):
    rest = []
    for part in GAP_W_RE.sub("", style or "").split(";"):
        part = part.strip()
        if part:
            rest.append(part)
    rest.append(f"--gap-w:{width}")
    return ";".join(rest)


def _rewrite_input(tag):
    answer = ANSWER_RE.search(tag)
    if not answer:
        return tag
    kind = TYPE_RE.search(tag)
    if kind and kind.group(2).lower() in {"radio", "checkbox"}:
        return tag
    width = gap_width_for(answer.group(3))
    style = STYLE_RE.search(tag)
    if style:
        new_style = _style_with_gap(style.group(3), width)
        return tag[:style.start()] + f'{style.group(1)}"{new_style}"' + tag[style.end():]
    close = "/>" if tag.endswith("/>") else ">"
    head = tag[: -len(close)].rstrip()
    return f'{head} style="--gap-w:{width}"' + (" />" if close == "/>" else ">")


def apply_to_text(text):
    """Return (text_with_widths, count_changed)."""
    count = 0

    def replace(match):
        nonlocal count
        tag = match.group(0)
        new_tag = _rewrite_input(tag)
        if new_tag != tag:
            count += 1
        return new_tag

    return INPUT_RE.sub(replace, text), count


def apply_gap_widths(path):
    path = Path(path)
    text = path.read_text(encoding="utf-8")
    updated, count = apply_to_text(text)
    if updated != text:
        path.write_text(updated, encoding="utf-8", newline="")
    return count


def main(argv):
    if len(argv) != 1 or argv[0] in ("-h", "--help"):
        print("Usage: python generation/checks/author_gap_widths.py <fragment-or-page.html>")
        return 2
    changed = apply_gap_widths(argv[0])
    print(f"gap widths: {changed} input(s) in {argv[0]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
