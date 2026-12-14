#!/usr/bin/env python3
"""Assign and validate stable data-lid atom IDs in Pass-2 fragments.

Only atom attributes are inserted; the document is never parsed and
re-serialized. Existing IDs are preserved and new IDs use the lowest free
positive integers in document order.

Usage:
  python generation/atom_ids.py ids [--check] <pass2.html>
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from html.parser import HTMLParser
import os
from pathlib import Path
import re
import sys
import tempfile

ID_RE = re.compile(r"n[1-9][0-9]*\Z")
HEADING_TAGS = {"h1", "h2", "h3"}
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}
CONTENT_TAGS = {
    "audio", "button", "canvas", "embed", "hr", "iframe", "img", "input",
    "math", "object", "select", "svg", "table", "textarea", "video",
}


@dataclass
class Problem(Exception):
    message: str
    line: int | None = None

    def __str__(self):
        return f"line {self.line}: {self.message}" if self.line else self.message


@dataclass
class AttrSpan:
    name: str
    name_start: int
    name_end: int
    has_value: bool
    value: str | None
    value_end: int


@dataclass(eq=False)
class Element:
    tag: str
    raw: str
    start: int
    line: int
    attrs: list
    parent: "Element | None" = None
    children: list = field(default_factory=list)
    atom_kind: str | None = None
    atom_id: str | None = None
    assigned_id: str | None = None
    attr_spans: list = field(default_factory=list)

    @property
    def is_atom(self):
        return self.atom_kind is not None


@dataclass
class TextBit:
    text: str
    parent: Element | None
    line: int


@dataclass
class Document:
    text: str
    line_starts: list
    elements: list = field(default_factory=list)
    text_bits: list = field(default_factory=list)
    roots: list = field(default_factory=list)
    problems: list = field(default_factory=list)


def _attr_spans(raw):
    """Read attribute spans from one raw start tag, respecting quoted values."""
    spans = []
    i = 1
    n = len(raw)
    while i < n and raw[i] not in " \t\r\n/>":
        i += 1
    while i < n:
        while i < n and raw[i].isspace():
            i += 1
        if i >= n or raw[i] == ">":
            break
        if raw[i] == "/" and i + 1 < n and raw[i + 1] == ">":
            break
        if raw[i] == "/":
            i += 1
            continue
        name_start = i
        while i < n and not raw[i].isspace() and raw[i] not in "=/>":
            i += 1
        name_end = i
        if name_end == name_start:
            i += 1
            continue
        name = raw[name_start:name_end].lower()
        while i < n and raw[i].isspace():
            i += 1
        has_value = False
        value = None
        value_end = name_end
        if i < n and raw[i] == "=":
            has_value = True
            i += 1
            while i < n and raw[i].isspace():
                i += 1
            if i < n and raw[i] in "\"'":
                quote = raw[i]
                i += 1
                value_start = i
                while i < n and raw[i] != quote:
                    i += 1
                value = raw[value_start:i]
                if i < n:
                    i += 1
            else:
                value_start = i
                while i < n and not raw[i].isspace() and raw[i] != ">":
                    if raw[i] == "/" and i + 1 < n and raw[i + 1] == ">":
                        break
                    i += 1
                value = raw[value_start:i]
            value_end = i
        spans.append(AttrSpan(name, name_start, name_end, has_value, value, value_end))
    return spans


class FragmentParser(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.doc = Document(text, [0] + [m.end() for m in re.finditer("\n", text)])
        self.stack = []

    def _offset(self):
        line, col = self.getpos()
        return self.doc.line_starts[line - 1] + col

    def _line(self):
        return self.getpos()[0]

    def handle_starttag(self, tag, attrs):
        self._start(tag, attrs, self_closing=False)

    def handle_startendtag(self, tag, attrs):
        self._start(tag, attrs, self_closing=True)

    def _start(self, tag, attrs, self_closing):
        raw = self.get_starttag_text()
        node = Element(tag.lower(), raw, self._offset(), self._line(), attrs)
        node.attr_spans = _attr_spans(raw)
        if self.stack:
            node.parent = self.stack[-1]
            node.parent.children.append(node)
        else:
            self.doc.roots.append(node)
        self.doc.elements.append(node)
        if not self_closing and node.tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in VOID_TAGS:
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i].tag == tag:
                if i != len(self.stack) - 1:
                    open_tags = ", ".join(n.tag for n in self.stack[i + 1:])
                    self.doc.problems.append(Problem(
                        f"closing </{tag}> leaves <{open_tags}> unclosed", self._line()))
                del self.stack[i:]
                return
        self.doc.problems.append(Problem(f"no open <{tag}> for </{tag}>", self._line()))

    def handle_data(self, data):
        if not data:
            return
        self.doc.text_bits.append(TextBit(data, self.stack[-1] if self.stack else None, self._line()))

    def finish(self):
        self.close()
        if self.stack:
            tags = ", ".join(n.tag for n in self.stack)
            line = self.doc.elements[-1].line if self.doc.elements else 1
            self.doc.problems.append(Problem(f"unclosed tag(s): {tags}", line))
        return self.doc


def parse_html(text):
    parser = FragmentParser(text)
    parser.feed(text)
    return parser.finish()


def _atom_attrs(node):
    return [a for a in node.attr_spans if a.name in ("data-atom", "data-lid")]


def _walk(node):
    for child in node.children:
        if isinstance(child, Element):
            yield child
            yield from _walk(child)


def _atom_ancestor(node):
    current = node.parent
    while current is not None:
        if current.is_atom:
            return current
        current = current.parent
    return None


def _atom_text(doc, atoms):
    text = {atom: [] for atom in atoms}
    for bit in doc.text_bits:
        current = bit.parent
        while current is not None and not current.is_atom:
            current = current.parent
        if current is not None:
            text[current].append(bit.text)
    return {atom: " ".join(" ".join(parts).split()) for atom, parts in text.items()}


def _validate_structure(doc, require_ids=True):
    """Apply atom rules that do not depend on any external record."""
    errors = list(doc.problems)
    atoms = []
    seen_ids = {}
    for node in doc.elements:
        spans = _atom_attrs(node)
        ids = [a for a in spans if a.name == "data-lid"]
        markers = [a for a in spans if a.name == "data-atom"]
        if len(ids) > 1:
            errors.append(Problem(f"<{node.tag}> has more than one data-lid attribute", node.line))
        if len(markers) > 1:
            errors.append(Problem(f"<{node.tag}> has more than one data-atom attribute", node.line))
        if ids and markers:
            errors.append(Problem(f"<{node.tag}> has both data-lid and data-atom", node.line))
        if markers and not ids:
            node.atom_kind = "marker"
            for attr in markers:
                if attr.has_value and (attr.value is None or attr.value.strip()):
                    errors.append(Problem(
                        "data-atom must be valueless or empty before IDs are assigned", node.line))
        if ids:
            node.atom_kind = "id"
            node.atom_id = ids[0].value
            raw = ids[0].value
            if raw is None or not ID_RE.fullmatch(raw):
                errors.append(Problem(
                    f'data-lid must be "n" followed by a positive integer; got {raw!r}', node.line))
            elif raw in seen_ids:
                errors.append(Problem(
                    f"duplicate data-lid {raw!r} (first on line {seen_ids[raw]})", node.line))
            else:
                seen_ids[raw] = node.line
        if node.is_atom:
            atoms.append(node)
            parent = node.parent
            while parent is not None:
                if parent.is_atom:
                    errors.append(Problem(
                        f"atom {node.atom_id or '(new)'} is nested inside atom {parent.atom_id or '(new)'}",
                        node.line))
                    break
                parent = parent.parent
    for node in doc.elements:
        if node.tag in HEADING_TAGS and node.is_atom:
            errors.append(Problem(f"<{node.tag}> is a structural heading and cannot be an atom", node.line))
        if node.tag in HEADING_TAGS and node.parent is not None:
            ancestor = node.parent
            while ancestor is not None:
                if ancestor.is_atom:
                    errors.append(Problem(
                        f"<{node.tag}> cannot be inside atom {ancestor.atom_id or '(new)'}", node.line))
                    break
                ancestor = ancestor.parent
    if require_ids:
        pending = [n for n in atoms if n.atom_kind == "marker"]
        if pending:
            errors.append(Problem(
                f"{len(pending)} data-atom marker(s) still need IDs; run the ids command", pending[0].line))
    if not atoms:
        errors.append(Problem("no atoms marked: no data-atom or data-lid attributes found"))
        return {"atoms": [], "text": {}}, errors
    text = _atom_text(doc, atoms)
    for node in atoms:
        has_embedded = node.tag in CONTENT_TAGS or any(
            child.tag in CONTENT_TAGS for child in _walk(node))
        if not text.get(node, "") and not has_embedded:
            errors.append(Problem(f"atom {node.atom_id or '(new)'} has no text or embedded content", node.line))
    for bit in doc.text_bits:
        if not bit.text.strip():
            continue
        current = bit.parent
        covered = False
        while current is not None:
            if current.is_atom:
                covered = True
                break
            if current.tag in HEADING_TAGS:
                covered = True
                break
            current = current.parent
        if not covered:
            errors.append(Problem(f"unmarked text outside an atom: {bit.text.strip()[:50]!r}", bit.line))
    atom_set = set(atoms)
    for node in doc.elements:
        if node.tag in CONTENT_TAGS and node not in atom_set and _atom_ancestor(node) is None:
            errors.append(Problem(f"<{node.tag}> is outside an atom", node.line))
    return {"atoms": atoms, "text": text}, errors


def _atom_crosswalk(inventory):
    lines = []
    for atom in inventory.get("atoms", []):
        if not atom.assigned_id:
            continue
        text = inventory.get("text", {}).get(atom, "")
        if len(text) > 72:
            text = text[:69] + "..."
        lines.append(f"{atom.assigned_id}\t{text}")
    return lines


def analyze_ids(text, write=False):
    """Assign pending data-atom IDs (write=True), or validate existing ones."""
    doc = parse_html(text)
    initial, structural = _validate_structure(doc, require_ids=not write)
    if structural:
        return text, {"atoms": [], "text": {}}, structural
    if not write:
        for node in initial["atoms"]:
            node.assigned_id = node.atom_id
        return text, initial, []
    used = {node.atom_id for node in initial["atoms"] if node.atom_id}
    replacements = []
    next_id = 1
    for node in sorted((n for n in initial["atoms"] if n.atom_kind == "marker"), key=lambda n: n.start):
        while f"n{next_id}" in used:
            next_id += 1
        atom_id = f"n{next_id}"
        used.add(atom_id)
        next_id += 1
        attr = next(a for a in _atom_attrs(node) if a.name == "data-atom")
        start = node.start + attr.name_start
        end = node.start + (attr.value_end if attr.has_value else attr.name_end)
        replacements.append((start, end, f'data-lid="{atom_id}"'))
    for start, end, replacement in sorted(replacements, reverse=True):
        text = text[:start] + replacement + text[end:]
    doc = parse_html(text)
    inventory, errors = _validate_structure(doc, require_ids=True)
    for node in inventory["atoms"]:
        node.assigned_id = node.atom_id
    return text, inventory, errors


def read_html(path):
    raw = Path(path).read_bytes()
    bom = raw.startswith(b"\xef\xbb\xbf")
    text = raw[3:].decode("utf-8") if bom else raw.decode("utf-8")
    return text, bom


def encode_html(text, bom):
    data = text.encode("utf-8")
    return (b"\xef\xbb\xbf" + data) if bom else data


def atomic_write(path, data):
    path = Path(path)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, path)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _print_problems(prefix, problems):
    for problem in problems:
        print(f"{prefix}: {problem}", file=sys.stderr)


def _cmd_ids(args):
    try:
        text, bom = read_html(args.html)
    except OSError as exc:
        print(f"ids: {exc}", file=sys.stderr)
        return 1
    new_text, inventory, errors = analyze_ids(text, write=not args.check)
    if errors:
        _print_problems("ids", errors)
        return 1
    if not args.check and new_text != text:
        try:
            atomic_write(Path(args.html), encode_html(new_text, bom))
        except OSError as exc:
            print(f"ids: {exc}", file=sys.stderr)
            return 1
    for line in _atom_crosswalk(inventory):
        print(line)
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description="Assign and validate data-lid atom IDs.")
    sub = parser.add_subparsers(dest="command", required=True)
    ids = sub.add_parser("ids", help="assign or check data-lid values in the Pass-2 HTML")
    ids.add_argument("html")
    ids.add_argument("--check", action="store_true", help="do not assign pending data-atom markers")
    ids.set_defaults(func=_cmd_ids)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
