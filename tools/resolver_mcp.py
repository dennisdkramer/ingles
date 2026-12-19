#!/usr/bin/env python3
"""Resolve invariant variables in a requested file and return the resolved text.

The resolver reads the active task pointer persisted by the prompt-submit hook
(`.cline-summaries/active_task.json`), loads that task's `state.json`, and replaces
resolvable `[KEY]` and `->[KEY]` / `->[PARENT.KEY]` tokens. Tokens whose key is not
present in state remain unchanged.
"""

import json
import os
import re
from pathlib import Path

from mcp.server.mcpserver import MCPServer

mcp = MCPServer("template-resolver")

# Our key tokens: ALL_CAPS_SNAKE_CASE with optional dots and spaces in legacy names.
TOKEN_RE = re.compile(r"->\[([A-Z][A-Z0-9_. \-]*)\]|\[([A-Z][A-Z0-9_. \-]*)\]")
MISSING = object()


def workspace_root() -> Path:
    override = os.environ.get("TEMPLATE_RESOLVER_ROOT", "").strip()
    if override:
        return Path(override).resolve()
    return Path(__file__).resolve().parent.parent


def load_state() -> dict:
    override = os.environ.get("TEMPLATE_RESOLVER_STATE_FILE", "").strip()
    root = workspace_root()
    if override:
        state_path = Path(override)
        if not state_path.is_absolute():
            state_path = (root / state_path).resolve()
    else:
        pointer_path = root / ".cline-summaries" / "active_task.json"
        if not pointer_path.is_file():
            raise FileNotFoundError(f"Active task pointer not found: {pointer_path}")
        pointer = json.loads(pointer_path.read_text(encoding="utf-8-sig"))
        if not isinstance(pointer, dict):
            raise ValueError(f"Invalid active task pointer: {pointer_path}")
        state_path_value = pointer.get("state_path") or pointer.get("statePath")
        if isinstance(state_path_value, str) and state_path_value.strip():
            state_path = Path(state_path_value.strip())
            if not state_path.is_absolute():
                state_path = (root / state_path).resolve()
        else:
            task_id = pointer.get("taskId") or pointer.get("task_id")
            if not isinstance(task_id, str) or not task_id.strip():
                raise ValueError(f"Active task pointer has no taskId or state_path: {pointer_path}")
            safe_task_id = re.sub(r"[^A-Za-z0-9._-]", "_", task_id.strip())
            state_path = root / ".cline-summaries" / safe_task_id / "state.json"

    if not state_path.is_file():
        raise FileNotFoundError(f"State file not found: {state_path}")
    data = json.loads(state_path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError(f"State file is not a JSON object: {state_path}")
    return data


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


def lookup_key(state: dict, token: str):
    key = token.strip()
    candidates = [key]
    normalized = key.replace(" ", "_")
    if normalized != key:
        candidates.append(normalized)

    for candidate in candidates:
        if candidate in state:
            return state[candidate]
        parts = [part.strip().replace(" ", "_") for part in candidate.split(".")]
        node = state
        found = True
        for part in parts:
            if isinstance(node, dict) and part in node:
                node = node[part]
            else:
                found = False
                break
        if found:
            return node
    return MISSING


def render_value(value) -> str:
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


@mcp.tool()
def load_resolved_doc(file_path: str) -> str:
    """Load one file and replace resolvable state-key tokens with their values.

    Unknown keys are left intact as pointers.
    """
    target = resolve_target(file_path)
    state = load_state()
    raw_text = target.read_text(encoding="utf-8")

    def replacer(match: re.Match) -> str:
        token = match.group(1) if match.group(1) is not None else match.group(2)
        value = lookup_key(state, token)
        if value is MISSING:
            return match.group(0)
        return render_value(value)

    return TOKEN_RE.sub(replacer, raw_text)


if __name__ == "__main__":
    mcp.run(transport="stdio")
