#!/usr/bin/env python3
"""Resolve variables from the CLI run's kv.json for requested files and keys.

The CLI supervisor sets ``CLINE_KV_FILE`` to the run's kv.json path.  Keys are
stored as ordinary nested JSON objects (no scope wrapper).  Lookups check an exact
top-level key or dotted path first, then search nested objects only for a matching
leaf name, stopping at the first match up to a depth cap of 10.  Spaces and dashes
in key tokens are normalized to underscores.
"""

import json
import os
import re
from pathlib import Path

from mcp.server.mcpserver import MCPServer

mcp = MCPServer("template-resolver")

# Our key tokens: ALL_CAPS_SNAKE_CASE with optional dots and spaces or dashes in legacy names.
TOKEN_RE = re.compile(r"->\[([A-Z][A-Z0-9_. \-]*)\]|\[([A-Z][A-Z0-9_. \-]*)\]")
MISSING = object()
MAX_SEARCH_DEPTH = 10
KV_PATH_ENV = "CLINE_KV_FILE"


def workspace_root() -> Path:
    override = os.environ.get("TEMPLATE_RESOLVER_ROOT", "").strip()
    if override:
        return Path(override).resolve()
    return Path(__file__).resolve().parent.parent


def kv_file_path() -> Path:
    raw = os.environ.get(KV_PATH_ENV, "").strip()
    if not raw:
        raise FileNotFoundError(f"{KV_PATH_ENV} is not set; the CLI supervisor must provide kv.json")
    path = Path(raw)
    if not path.is_absolute():
        path = (workspace_root() / path).resolve()
    return path


def load_kv() -> dict:
    path = kv_file_path()
    if not path.is_file():
        raise FileNotFoundError(f"KV file not found: {path}")
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError(f"KV file is not a JSON object: {path}")
    return data


def save_kv(store: dict) -> None:
    path = kv_file_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(store, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def resolve_target(file_path: str) -> Path:
    root = workspace_root()
    raw = Path(file_path)
    target = raw.resolve() if raw.is_absolute() else (root / raw).resolve()
    try:
        target.relative_to(root)
    except ValueError as exc:
        raise ValueError(f"File must be inside the workspace: {file_path}") from exc
    if not target.is_file():
        raise FileNotFoundError(f"File not found: {file_path}")
    return target


def normalize_key_part(part: str) -> str:
    return re.sub(r"[\s-]+", "_", str(part).strip())


def normalize_key_path(token: str) -> list[str]:
    return [normalize_key_part(part) for part in str(token).strip().split(".")]


def _lookup_exact(store: dict, parts: list[str]):
    node = store
    for part in parts:
        if not isinstance(node, dict) or part not in node:
            return MISSING
        node = node[part]
    return node


def _search_nested_value(node: dict, leaf: str, depth: int = 0):
    if depth > MAX_SEARCH_DEPTH:
        return MISSING
    for key, value in node.items():
        if key == leaf:
            return value
        if isinstance(value, dict) and depth < MAX_SEARCH_DEPTH:
            found = _search_nested_value(value, leaf, depth + 1)
            if found is not MISSING:
                return found
    return MISSING


def lookup_key(store: dict, token: str):
    parts = normalize_key_path(token)
    if not parts or any(not part for part in parts):
        return MISSING
    exact = _lookup_exact(store, parts)
    if exact is not MISSING:
        return exact
    return _search_nested_value(store, parts[-1])


def _search_nested_location(node: dict, leaf: str, depth: int = 0):
    if depth > MAX_SEARCH_DEPTH:
        return None
    for key, value in node.items():
        if key == leaf:
            return node, key
        if isinstance(value, dict) and depth < MAX_SEARCH_DEPTH:
            found = _search_nested_location(value, leaf, depth + 1)
            if found is not None:
                return found
    return None


def _find_key_location(store: dict, parts: list[str]):
    if len(parts) == 1:
        if parts[0] in store:
            return store, parts[0]
    else:
        node = store
        exact = True
        for part in parts[:-1]:
            if isinstance(node, dict) and part in node:
                node = node[part]
            else:
                exact = False
                break
        if exact and isinstance(node, dict) and parts[-1] in node:
            return node, parts[-1]
    return _search_nested_location(store, parts[-1])


def set_key(store: dict, token: str, value) -> None:
    parts = normalize_key_path(token)
    if not parts or any(not part for part in parts):
        raise ValueError(f"invalid KV key: {token!r}")
    location = _find_key_location(store, parts)
    if location is not None:
        parent, key = location
        parent[key] = value
        return
    if len(parts) == 1:
        store[parts[0]] = value
        return
    node = store
    for part in parts[:-1]:
        existing = node.get(part)
        if not isinstance(existing, dict):
            existing = {}
            node[part] = existing
        node = existing
    node[parts[-1]] = value


def append_known_vocabulary(words) -> int:
    clean = []
    seen_new = set()
    for word in words or []:
        text = str(word).strip()
        if text and text not in seen_new:
            seen_new.add(text)
            clean.append(text)
    if not clean:
        return 0

    store = load_kv()
    current = lookup_key(store, "KNOWN_VOCABULARY")
    if current is MISSING:
        current = []
    elif not isinstance(current, list):
        raise ValueError("KNOWN_VOCABULARY must be a JSON array")

    seen = {str(item) for item in current}
    added = 0
    for word in clean:
        if word not in seen:
            current.append(word)
            seen.add(word)
            added += 1
    if added:
        set_key(store, "KNOWN_VOCABULARY", current)
        save_kv(store)
    return added


def render_value(value) -> str:
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


@mcp.tool()
def get_kv_values(keys: list[str]) -> str:
    """Return requested resolved values from kv.json.

    Each key is looked up by exact top-level/dotted path first, then by nested
    leaf name. Unresolved keys are listed separately.
    """
    store = load_kv()
    values = {}
    unresolved = []
    for raw_key in keys:
        key = str(raw_key).strip()
        if not key:
            continue
        value = lookup_key(store, key)
        if value is MISSING:
            unresolved.append(key)
        else:
            values[key] = value
    payload = {"values": values}
    if unresolved:
        payload["unresolved"] = unresolved
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


@mcp.tool()
def load_resolved_doc(file_path: str) -> str:
    """Load one file and replace resolvable kv.json tokens with their values.

    Unknown keys are left intact as pointers.
    """
    target = resolve_target(file_path)
    store = load_kv()
    raw_text = target.read_text(encoding="utf-8")

    def replacer(match: re.Match) -> str:
        token = match.group(1) if match.group(1) is not None else match.group(2)
        value = lookup_key(store, token)
        if value is MISSING:
            return match.group(0)
        return render_value(value)

    return TOKEN_RE.sub(replacer, raw_text)


if __name__ == "__main__":
    mcp.run(transport="stdio")
