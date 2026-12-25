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

# Pointer tags: ALL_CAPS_SNAKE_CASE with optional dots and spaces or dashes in legacy
# names. Only ->[KEY] is a pointer; bare [KEY] syntax is left literal.
TOKEN_RE = re.compile(r"->\[([A-Z][A-Z0-9_. \-]*)\]")
CALL_START_RE = re.compile(r"\b(?:set_kv_value|get_kv_values)\s*\(")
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


def kv_path_for_task_id(task_id: str) -> Path:
    safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", (task_id or "").strip())
    if not safe_id:
        raise ValueError("task ID must not be empty")
    return workspace_root() / ".cline-summaries" / safe_id / "kv.json"


def load_kv_file(path: Path) -> dict:
    if not path.is_file():
        raise FileNotFoundError(f"KV file not found: {path}")
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError(f"KV file is not a JSON object: {path}")
    return data


def load_kv() -> dict:
    return load_kv_file(kv_file_path())


def save_kv_file(store: dict, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(store, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def save_kv(store: dict) -> None:
    save_kv_file(store, kv_file_path())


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
    text = str(part).strip()
    if text.startswith("[") and text.endswith("]") and "]" not in text[1:-1] and "[" not in text[1:-1]:
        text = text[1:-1].strip()
    return re.sub(r"[\s-]+", "_", text)


def normalize_key_path(token: str) -> list[str]:
    text = str(token).strip()
    if text.startswith("->"):
        text = text[2:].strip()
    if text.startswith("[") and text.endswith("]") and "]" not in text[1:-1] and "[" not in text[1:-1]:
        text = text[1:-1].strip()
    return [normalize_key_part(part) for part in text.split(".")]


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


def _unique_values(values):
    out = []
    for value in values:
        if value not in out:
            out.append(value)
    return out


def _limit_value(value, max_values):
    if max_values is None:
        return value
    if not isinstance(max_values, int) or max_values < 0:
        raise ValueError("max_values must be a non-negative integer")
    if isinstance(value, dict):
        return dict(list(value.items())[:max_values])
    if isinstance(value, list):
        return value[:max_values]
    return value


def key_modify(
    key: str,
    prepend_values=None,
    *,
    child: str | None = None,
    prepend_child: bool = False,
    max_values: int | None = None,
    unique: bool = False,
    return_updated: bool = False,
):
    """Modify one KV key in place and save kv.json.

    Current operation: prepend values to a list. When ``child`` is given, the
    list lives at ``key[child]``; a missing child is created (at the front of
    the parent object when ``prepend_child`` is true). ``max_values`` keeps
    only the first N direct children/items of the modified parent value in
    stored order.

    Potential future functionality: append values to the back of a list, and
    set a named child value on an object.
    """
    parts = normalize_key_path(key)
    if not parts or any(not part for part in parts):
        raise ValueError(f"invalid KV key: {key!r}")
    if prepend_values is not None and not isinstance(prepend_values, list):
        prepend_values = [prepend_values]

    store = load_kv()
    target = lookup_key(store, key)
    if child is not None:
        child_name = str(child).strip()
        if not child_name:
            raise ValueError("child name must not be empty")
        if target is MISSING:
            target = {}
        elif not isinstance(target, dict):
            raise ValueError(f"{key} must be a JSON object")
        if child_name not in target:
            if prepend_child:
                target = {child_name: [], **target}
            else:
                target[child_name] = []
        child_value = target[child_name]
        if not isinstance(child_value, list):
            raise ValueError(f"{key}.{child_name} must be a JSON array")
        if prepend_values is not None:
            incoming = list(prepend_values)
            if unique:
                incoming = _unique_values(incoming)
                incoming = [value for value in incoming if value not in child_value]
            target[child_name] = incoming + child_value
    else:
        if target is MISSING:
            target = []
        elif prepend_values is not None and not isinstance(target, list):
            raise ValueError(f"{key} must be a JSON array")
        if prepend_values is not None:
            incoming = list(prepend_values)
            if unique:
                incoming = _unique_values(incoming)
                incoming = [value for value in incoming if value not in target]
            target = incoming + target

    if max_values is not None:
        target = _limit_value(target, max_values)

    set_key(store, key, target)
    save_kv(store)
    return target if return_updated else None


def set_kv_value_impl(key: str, value, *, initialize: bool = False) -> str:
    parts = normalize_key_path(key)
    if not parts or any(not part for part in parts):
        raise ValueError(f"invalid KV key: {key!r}")
    path = kv_file_path()
    if path.is_file():
        store = load_kv_file(path)
    elif initialize:
        store = {}
    else:
        raise FileNotFoundError(f"KV file not found: {path}")
    set_key(store, key, value)
    save_kv_file(store, path)
    return ".".join(parts)


def _merge_kv_payload(store: dict, payload, *, key: str | None = None) -> list[str]:
    """Merge a parsed JSON payload into ``store``.

    A JSON object merges its top-level keys: matching keys are overwritten in
    place, new keys are appended. A scalar/array payload is stored under the
    supplied key. Returns the stored key paths.
    """
    if isinstance(payload, dict):
        stored = []
        for raw_key, value in payload.items():
            raw = str(raw_key).strip()
            parts = normalize_key_path(raw)
            if not parts or any(not part for part in parts):
                raise ValueError(f"invalid KV key: {raw_key!r}")
            if len(parts) == 1:
                store[parts[0]] = value
            else:
                set_key(store, raw, value)
            stored.append(".".join(parts))
        return stored
    if not (key or "").strip():
        raise ValueError("a non-object JSON payload needs a key")
    parts = normalize_key_path(key)
    if not parts or any(not part for part in parts):
        raise ValueError(f"invalid KV key: {key!r}")
    set_key(store, key, payload)
    return [".".join(parts)]


def merge_kv_object_impl(
    payload,
    *,
    key: str | None = None,
    initialize: bool = False,
) -> list[str]:
    path = kv_file_path()
    if path.is_file():
        store = load_kv_file(path)
    elif initialize:
        store = {}
    else:
        raise FileNotFoundError(f"KV file not found: {path}")
    stored = _merge_kv_payload(store, payload, key=key)
    save_kv_file(store, path)
    return stored


def merge_kv_file_impl(
    value_file: str,
    *,
    key: str | None = None,
    initialize: bool = False,
) -> dict:
    value_path = Path(value_file)
    if not value_path.is_absolute():
        value_path = (workspace_root() / value_path).resolve()
    if not value_path.is_file():
        raise FileNotFoundError(f"KV value file not found: {value_path}")
    kv_path = kv_file_path()
    if value_path.resolve() == kv_path.resolve():
        raise ValueError("KV value file must not be the kv.json file itself")
    payload = json.loads(value_path.read_text(encoding="utf-8-sig"))
    stored = merge_kv_object_impl(payload, key=key, initialize=initialize)
    result = {"stored": stored}
    try:
        value_path.unlink()
        result["deleted"] = True
    except OSError as exc:
        result["deleted"] = False
        result["warning"] = f"could not delete {value_path}: {exc}"
    return result


@mcp.tool()
def set_kv_value(key: str, value: str) -> str:
    """Merge the JSON value file named by ``value`` into kv.json, then delete it.

    A JSON object payload merges its top-level keys (overwrite matching keys,
    append new keys). A scalar/array payload is stored under ``key``. The temp
    file is deleted only after a successful save.
    """
    result = merge_kv_file_impl(value, key=key, initialize=False)
    return json.dumps(result, ensure_ascii=False, separators=(",", ":"))


def render_value(value) -> str:
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _strip_list_marker(text: str) -> str:
    return re.sub(r"^\s*[-*+]\s+", "", text)


def render_markdown_value(value) -> str:
    """Render a container as plain Markdown lines for instruction files."""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "\n".join(
            _strip_list_marker(item) if isinstance(item, str) else render_markdown_value(item)
            for item in value
        )
    if isinstance(value, dict):
        lines = []
        for key, item in value.items():
            if isinstance(item, list):
                if not item:
                    lines.append(f"{key}:")
                elif all(not isinstance(child, (dict, list)) for child in item):
                    lines.append(f"{key}: {', '.join(str(child) for child in item)}")
                else:
                    lines.append(f"{key}:")
                    lines.append(render_markdown_value(item))
            elif isinstance(item, dict):
                lines.append(f"{key}:")
                lines.append(render_markdown_value(item))
            else:
                lines.append(f"{key}: {item}")
        return "\n".join(lines)
    return str(value)


def should_inline_value(value) -> bool:
    """Scalar values are inlined; containers remain pointers by default."""
    return not isinstance(value, (dict, list))


def _none_if_blank(text: str) -> str:
    return text if text.strip() else "none"


def call_spans(text: str) -> list[tuple[int, int]]:
    """Return ``(start, end)`` spans for set/get resolver calls.

    Tokens inside these calls are left untouched for the model to resolve.
    Parentheses are matched with quote awareness so nested JSON/text remains
    inside the protected span.
    """
    spans: list[tuple[int, int]] = []
    for match in CALL_START_RE.finditer(text):
        if spans and match.start() < spans[-1][1]:
            continue
        start = match.start()
        depth = 0
        quote = None
        escaped = False
        i = match.end() - 1
        while i < len(text):
            char = text[i]
            if quote:
                if escaped:
                    escaped = False
                elif char == "\\":
                    escaped = True
                elif char == quote:
                    quote = None
            else:
                if char in "\"'`":
                    quote = char
                elif char == "(":
                    depth += 1
                elif char == ")":
                    depth -= 1
                    if depth == 0:
                        spans.append((start, i + 1))
                        break
            i += 1
        else:
            spans.append((start, len(text)))
    return spans


def render_text(
    raw_text: str,
    store: dict,
    *,
    max_values: int | None = None,
    inline_containers: bool = False,
) -> str:
    def replacer(match: re.Match) -> str:
        token = match.group(1)
        value = lookup_key(store, token)
        if value is MISSING:
            return match.group(0)
        if not should_inline_value(value):
            if not inline_containers:
                return match.group(0)
            return _none_if_blank(render_markdown_value(_limit_value(value, max_values)))
        return _none_if_blank(render_value(_limit_value(value, max_values)))

    parts = []
    last = 0
    for start, end in call_spans(raw_text):
        parts.append(TOKEN_RE.sub(replacer, raw_text[last:start]))
        parts.append(raw_text[start:end])
        last = end
    parts.append(TOKEN_RE.sub(replacer, raw_text[last:]))
    return "".join(parts)


def render_resolved_file(
    file_path: str,
    store: dict,
    *,
    max_values: int | None = None,
    inline_containers: bool = False,
) -> str:
    target = resolve_target(file_path)
    return render_text(
        target.read_text(encoding="utf-8"),
        store,
        max_values=max_values,
        inline_containers=inline_containers,
    )


@mcp.tool()
def get_kv_values(keys: list[str], max_values: int | None = None) -> str:
    """Return requested resolved values from kv.json.

    Each key is looked up by exact top-level/dotted path first, then by nested
    leaf name. Unresolved keys are listed separately. ``max_values`` optionally
    caps direct children/items of each returned value in stored order.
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
            values[key] = _limit_value(value, max_values)
    payload = {"values": values}
    if unresolved:
        payload["unresolved"] = unresolved
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


@mcp.tool()
def load_resolved_doc(
    file_path: str,
    max_values: int | None = None,
    inline_containers: bool = False,
) -> str:
    """Load one file and replace resolvable scalar kv.json tokens with their values.

    Unknown keys and object/array values are left intact as pointers unless
    ``inline_containers`` is explicitly true, in which case containers are
    rendered as plain Markdown lines. ``max_values`` optionally caps direct
    children/items of each injected value in stored order.
    """
    return render_resolved_file(
        file_path,
        load_kv(),
        max_values=max_values,
        inline_containers=inline_containers,
    )


if __name__ == "__main__":
    mcp.run(transport="stdio")
