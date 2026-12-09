#!/usr/bin/env python3
"""Author and validate the Pass-2 topology seed.

The seed has two forms:

  lesson_<NN>.pass2.layout       human-authored relationships between atom IDs
  lesson_<NN>.pass2.layout.json  generated machine record for Pass 3

`ids` assigns the stable `data-lid` values in the Pass-2 HTML. `build` validates a
seed against those IDs and writes the JSON. `show` renders the JSON back into the
human notation. The byte layout of the HTML is preserved: only atom attributes are
inserted; the document is never parsed and re-serialized.

Usage:
  python generation/topology_seed.py ids [--check] <pass2.html>
  python generation/topology_seed.py build --html <pass2.html> --seed <seed> [--json <out>] [--check]
  python generation/topology_seed.py show --json <record.json>
"""

from __future__ import annotations

import argparse
from bisect import bisect_right
from dataclasses import dataclass, field
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]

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
OPERATORS = {"|": "row", "/": "stack", ">": "sequence", "+": "adjacent", "~": "proximal"}
GROUP_MODES = {"all-pairs", "consecutive"}
JSON_VERSION = 1
MAX_TREE_DEPTH = 2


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
    """Apply atom rules that do not depend on seed contents."""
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
        return {"atoms": [], "sections": [], "section_of": {}, "text": {}}, errors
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
    atoms_by_section = {}
    h2s = sorted((n for n in doc.elements if n.tag == "h2"), key=lambda n: n.start)
    h2_starts = [n.start for n in h2s]
    for node in sorted(atoms, key=lambda n: n.start):
        section = bisect_right(h2_starts, node.start)
        atoms_by_section.setdefault(section, []).append(node)
    sections = []
    for number in sorted(atoms_by_section):
        heading = h2s[number - 1] if number else None
        sections.append({"number": number, "heading": heading, "atoms": atoms_by_section[number]})
    section_of = {atom: section["number"] for section in sections for atom in section["atoms"]}
    inventory = {"atoms": atoms, "sections": sections, "section_of": section_of, "text": text}
    return inventory, errors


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
        return text, {"atoms": [], "sections": [], "section_of": {}, "text": {}}, structural
    if not write:
        for node in initial.get("atoms", []):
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
    for node in inventory.get("atoms", []):
        node.assigned_id = node.atom_id
    if errors:
        return text, inventory, errors
    return text, inventory, []


@dataclass
class RelationGroup:
    kind: str
    mode: str
    members: list
    line: int


@dataclass
class SectionSeed:
    line: int
    topologies: list = field(default_factory=list)
    relations: list = field(default_factory=list)


@dataclass
class SeedDocument:
    sections: list = field(default_factory=list)


def _tree_tokens(text, line):
    tokens = []
    i = 0
    while i < len(text):
        ch = text[i]
        if ch.isspace():
            i += 1
            continue
        if ch in "[]()":
            tokens.append(("bracket", ch))
            i += 1
            continue
        if ch in OPERATORS:
            tokens.append(("operator", ch))
            i += 1
            continue
        if ch == "n":
            j = i + 1
            while j < len(text) and text[j].isdigit():
                j += 1
            token = text[i:j]
            if not ID_RE.fullmatch(token):
                raise Problem(f"invalid atom ID {token!r}", line)
            tokens.append(("id", token))
            i = j
            continue
        raise Problem(f"unexpected character {ch!r} in topology", line)
    return tokens


def _parse_tree_tokens(tokens, pos, line, depth=0):
    if pos >= len(tokens):
        raise Problem("topology ends where an atom or group was expected", line)
    kind, value = tokens[pos]
    if kind == "id":
        return value, pos + 1
    if kind != "bracket" or value not in "[(":
        raise Problem("topology must be an atom ID or a bracketed group", line)
    if depth >= MAX_TREE_DEPTH:
        raise Problem(f"topology nests more than {MAX_TREE_DEPTH} group levels", line)
    closer = "]" if value == "[" else ")"
    pos += 1
    members = []
    group_op = None
    after_operator = False
    while True:
        if pos >= len(tokens):
            raise Problem("topology group is not closed with its matching bracket", line)
        if tokens[pos] == ("bracket", closer):
            if after_operator:
                raise Problem("topology group ends with an operator", line)
            if len(members) < 2:
                raise Problem("a topology group needs at least two members", line)
            return {"relation": OPERATORS[group_op], "members": members}, pos + 1
        member, pos = _parse_tree_tokens(tokens, pos, line, depth + 1)
        members.append(member)
        after_operator = False
        if pos >= len(tokens):
            raise Problem("topology group is not closed with its matching bracket", line)
        if tokens[pos] == ("bracket", closer):
            if group_op is None or len(members) < 2:
                raise Problem("a topology group needs at least two members", line)
            return {"relation": OPERATORS[group_op], "members": members}, pos + 1
        kind, value = tokens[pos]
        if kind != "operator":
            raise Problem("topology group members must be separated by its operator", line)
        if group_op is None:
            group_op = value
        elif value != group_op:
            raise Problem("mixed operators in one group; put the other operator in its own brackets", line)
        pos += 1
        after_operator = True


def _parse_topology(value, line):
    tokens = _tree_tokens(value.strip(), line)
    if not tokens:
        raise Problem("topology is empty", line)
    tree, pos = _parse_tree_tokens(tokens, 0, line)
    if pos != len(tokens):
        raise Problem("topology has extra tokens after its closing bracket", line)
    return tree


def _tree_ids(tree):
    if isinstance(tree, str):
        return [tree]
    found = []
    for member in tree["members"]:
        found.extend(_tree_ids(member))
    return found


def _parse_members(value, line, kind, mode):
    raw = value.replace(",", " ").split()
    if not raw:
        raise Problem("relationship has no atom IDs", line)
    for member in raw:
        if not ID_RE.fullmatch(member):
            raise Problem(f"invalid atom ID {member!r}", line)
    if len(raw) < 2:
        raise Problem("a relationship needs at least two atom IDs", line)
    if len(set(raw)) != len(raw):
        raise Problem("an atom ID appears more than once in the same relationship", line)
    if kind == "sequence" and mode != "consecutive":
        raise Problem("sequence relationships use the consecutive mode", line)
    if kind != "sequence" and mode not in GROUP_MODES:
        raise Problem(f"unknown relationship mode {mode!r}", line)
    return raw


def parse_seed(text):
    """Parse the human seed into section blocks, without consulting the HTML."""
    seed = SeedDocument()
    current = None
    for number, original in enumerate(text.splitlines(), 1):
        line = original.split("#", 1)[0].strip()
        if not line:
            continue
        if line.lower() == "section":
            current = SectionSeed(number)
            seed.sections.append(current)
            continue
        if current is None:
            raise Problem("the seed must start with a section block", number)
        if line.lower().startswith("topology:"):
            value = line.split(":", 1)[1].strip()
            try:
                tree = _parse_topology(value, number)
            except Problem as exc:
                raise Problem(exc.message, number) from None
            current.topologies.append((number, tree))
            continue
        match = re.fullmatch(r"relation\s+([a-z-]+)\s+([a-z-]+)\s*:\s*(.*)", line, re.I)
        if match:
            kind = match.group(1).lower()
            mode = match.group(2).lower()
            if kind not in {"adjacent", "proximal", "sequence"}:
                raise Problem(f"unknown relationship kind {kind!r}", number)
            members = _parse_members(match.group(3), number, kind, mode)
            current.relations.append(RelationGroup(kind, mode, members, number))
            continue
        raise Problem(f"unrecognized line {line!r}", number)
    return seed



def _tree_json(tree):
    if isinstance(tree, str):
        return tree
    return {
        "relation": tree["relation"],
        "members": [_tree_json(member) for member in tree["members"]],
    }


def _validate_reference(atom_id, allowed, line, errors):
    if atom_id not in allowed:
        errors.append(Problem(
            f"atom {atom_id} is not in this seed section (allowed IDs: "
            f"{', '.join(sorted(allowed)) or 'none'})", line))
        return False
    return True


def compile_seed(html_text, seed_text):
    """Return (machine record, errors). The record is None if anything fails."""
    _, inventory, errors = analyze_ids(html_text, write=False)
    if errors:
        return None, errors
    try:
        seed = parse_seed(seed_text)
    except Problem as exc:
        return None, [exc]
    sections = inventory["sections"]
    if len(seed.sections) != len(sections):
        where = seed.sections[-1].line if seed.sections else None
        return None, [Problem(
            f"seed has {len(seed.sections)} section block(s), but the HTML has "
            f"{len(sections)} section(s) containing atoms", where)]
    emitted_sections = []
    for index, block in enumerate(seed.sections):
        allowed = {atom.assigned_id for atom in sections[index]["atoms"]}
        seen_topology = set()
        topology = []
        relations = []
        for line, tree in block.topologies:
            ids = _tree_ids(tree)
            local_seen = set()
            for atom_id in ids:
                _validate_reference(atom_id, allowed, line, errors)
                if atom_id in local_seen:
                    errors.append(Problem(f"atom {atom_id} appears twice in one topology", line))
                local_seen.add(atom_id)
                if atom_id in seen_topology:
                    errors.append(Problem(
                        f"atom {atom_id} appears in more than one topology line in this section", line))
                seen_topology.add(atom_id)
            topology.append(_tree_json(tree))
        for group in block.relations:
            for atom_id in group.members:
                _validate_reference(atom_id, allowed, group.line, errors)
            relations.append({
                "kind": group.kind,
                "mode": group.mode,
                "members": list(group.members),
            })
        emitted_sections.append({"topology": topology, "relations": relations})
    if errors:
        return None, errors
    return {"version": JSON_VERSION, "sections": emitted_sections}, []


def _record_errors(record):
    if (not isinstance(record, dict) or type(record.get("version")) is not int
            or record.get("version") != JSON_VERSION):
        return [Problem("machine record must be an object with version 1")]
    if not isinstance(record.get("sections"), list):
        return [Problem("machine record has no sections array")]
    errors = []

    def check_tree(tree, where, depth, seen):
        if isinstance(tree, str):
            if not ID_RE.fullmatch(tree):
                errors.append(Problem(f"invalid atom ID {tree!r} in {where}"))
            elif tree in seen:
                errors.append(Problem(f"atom {tree} appears twice in one topology"))
            seen.add(tree)
            return
        if not isinstance(tree, dict) or set(tree) != {"relation", "members"}:
            errors.append(Problem(f"invalid topology group in {where}"))
            return
        if depth >= MAX_TREE_DEPTH:
            errors.append(Problem(f"topology nests more than {MAX_TREE_DEPTH} group levels in {where}"))
            return
        if tree["relation"] not in OPERATORS.values():
            errors.append(Problem(f"unknown topology relation {tree['relation']!r} in {where}"))
        if not isinstance(tree["members"], list) or len(tree["members"]) < 2:
            errors.append(Problem(f"topology group in {where} must have at least two members"))
            return
        for member in tree["members"]:
            check_tree(member, where, depth + 1, seen)

    for index, section in enumerate(record["sections"], 1):
        if not isinstance(section, dict) or set(section) != {"topology", "relations"}:
            errors.append(Problem(f"section {index} must contain topology and relations"))
            continue
        if not isinstance(section["topology"], list) or not isinstance(section["relations"], list):
            errors.append(Problem(f"section {index} topology and relations must be arrays"))
            continue
        section_seen = set()
        for tree in section["topology"]:
            local_seen = set()
            check_tree(tree, f"section {index}", 0, local_seen)
            for atom_id in local_seen:
                if atom_id in section_seen:
                    errors.append(Problem(
                        f"atom {atom_id} appears in more than one topology line in section {index}"))
            section_seen.update(local_seen)
        for group in section["relations"]:
            if not isinstance(group, dict) or set(group) != {"kind", "mode", "members"}:
                errors.append(Problem(f"invalid relationship group in section {index}"))
                continue
            kind, mode, members = group["kind"], group["mode"], group["members"]
            if not isinstance(kind, str) or kind not in {"adjacent", "proximal", "sequence"}:
                errors.append(Problem(f"unknown relationship kind {kind!r} in section {index}"))
            if kind == "sequence" and mode != "consecutive":
                errors.append(Problem(f"sequence relationship in section {index} must be consecutive"))
            if kind != "sequence" and (not isinstance(mode, str) or mode not in GROUP_MODES):
                errors.append(Problem(f"unknown relationship mode {mode!r} in section {index}"))
            if not isinstance(members, list) or len(members) < 2:
                errors.append(Problem(f"relationship in section {index} needs at least two atom IDs"))
                continue
            for atom_id in members:
                if not isinstance(atom_id, str) or not ID_RE.fullmatch(atom_id):
                    errors.append(Problem(f"invalid atom ID {atom_id!r} in section {index}"))
            if all(isinstance(atom_id, str) for atom_id in members) and len(set(members)) != len(members):
                errors.append(Problem(f"relationship in section {index} repeats an atom ID"))
    return errors


def _render_tree(tree):
    if isinstance(tree, str):
        return tree
    inverse = {value: key for key, value in OPERATORS.items()}
    op = inverse[tree["relation"]]
    return "[" + f" {op} ".join(_render_tree(member) for member in tree["members"]) + "]"


def render_record(record):
    """Render a generated record back into the human seed notation."""
    errors = _record_errors(record)
    if errors:
        raise ValueError("; ".join(str(e) for e in errors))
    chunks = []
    for section in record["sections"]:
        lines = ["section"]
        for tree in section["topology"]:
            lines.append(f"  topology: {_render_tree(tree)}")
        for group in section["relations"]:
            lines.append(
                f"  relation {group['kind']} {group['mode']}: {', '.join(group['members'])}")
        chunks.append("\n".join(lines))
    return "\n\n".join(chunks) + "\n"


def json_bytes(record):
    return (json.dumps(record, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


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


def _cmd_build(args):
    if args.check and args.json:
        print("build: --check and --json are alternatives", file=sys.stderr)
        return 2
    if not args.check and not args.json:
        print("build: --json is required unless --check is used", file=sys.stderr)
        return 2
    try:
        html_text, _ = read_html(args.html)
        seed_text = Path(args.seed).read_text(encoding="utf-8-sig")
    except OSError as exc:
        print(f"seed: {exc}", file=sys.stderr)
        return 1
    record, errors = compile_seed(html_text, seed_text)
    if errors:
        _print_problems(args.seed, errors)
        return 1
    if args.check:
        print(f"seed: OK {args.seed}")
        return 0
    try:
        atomic_write(Path(args.json), json_bytes(record))
    except OSError as exc:
        print(f"seed: {exc}", file=sys.stderr)
        return 1
    print(f"seed: wrote {args.json}")
    return 0


def _cmd_show(args):
    try:
        record = json.loads(Path(args.json).read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"show: {exc}", file=sys.stderr)
        return 1
    try:
        text = render_record(record)
    except ValueError as exc:
        print(f"show: {exc}", file=sys.stderr)
        return 1
    sys.stdout.write(text)
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description="Assign atom IDs and build the Pass-2 topology seed.")
    sub = parser.add_subparsers(dest="command", required=True)

    ids = sub.add_parser("ids", help="assign or check data-lid values in the Pass-2 HTML")
    ids.add_argument("html")
    ids.add_argument("--check", action="store_true", help="do not assign pending data-atom markers")
    ids.set_defaults(func=_cmd_ids)

    build = sub.add_parser("build", help="validate the human seed and write its JSON record")
    build.add_argument("--html", required=True)
    build.add_argument("--seed", required=True)
    build.add_argument("--json")
    build.add_argument("--check", action="store_true", help="validate without writing JSON")
    build.set_defaults(func=_cmd_build)

    show = sub.add_parser("show", help="render a generated JSON record in the human notation")
    show.add_argument("--json", required=True)
    show.set_defaults(func=_cmd_show)

    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
