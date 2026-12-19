#!/usr/bin/env python3
"""Collect <set_state> emissions from the latest turn and update state.json.

Runs as part of the PostToolUse hook and as a compaction pre-step
(`--compaction`). It reads the hook payload from stdin, acts on summary writes
(or compaction input messages), locates the task transcript (Cline 4.x session
messages or legacy api_conversation_history.json) when messages are not supplied,
walks back to the last real user message,
extracts <set_state> blocks from assistant messages in that span, and atomically
merges resolved values into state.json using nested dotted-key semantics.
"""

import json
import os
import re
import sys
import tempfile
from pathlib import Path

SET_STATE_RE = re.compile(r"<set_state\b([^>]*)>(.*?)</set_state\s*>", re.IGNORECASE | re.DOTALL)
KEY_ATTR_RE = re.compile(
    r"""\bkey\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))""",
    re.IGNORECASE,
)
SUMMARY_PATH_RE = re.compile(r"(?:^|[\\/\s\"'])\.cline-summaries[\\/]+[^\n]*?(?:\.md|state\.json)\b", re.IGNORECASE)
WRITE_TOOLS = {"editor", "applyPatch", "apply_patch", "write_to_file"}
SHELL_TOOLS = {"bash", "run_commands", "execute_command", "shell"}


def warn(message):
    print(f"state_hook: {message}", file=sys.stderr)


def read_payload():
    raw = sys.stdin.buffer.read().decode("utf-8-sig")
    if not raw.strip():
        return None
    try:
        return json.loads(raw)
    except Exception as exc:
        warn(f"invalid JSON payload: {exc}")
        return None


def mentions_summary(value):
    if not isinstance(value, str):
        return False
    override = os.environ.get("CLINE_LOCAL_SUMMARY_PATH", "").strip()
    if override and (value == override or override in value):
        return True
    return bool(SUMMARY_PATH_RE.search(value))


def is_summary_write(payload):
    post = payload.get("postToolUse") or {}
    tool_name = post.get("toolName") or (payload.get("tool_result") or {}).get("name") or ""
    params = post.get("parameters")
    if params is None:
        params = (payload.get("tool_result") or {}).get("parameters")
    if params is None:
        params = (payload.get("tool_call") or {}).get("input")
    if not isinstance(params, dict):
        params = {}
    serialized = json.dumps(params, ensure_ascii=False)
    if tool_name in SHELL_TOOLS:
        return "write-summary.mjs" in serialized and mentions_summary(serialized)
    if tool_name not in WRITE_TOOLS:
        return False
    paths = []
    for key in ("path", "file_path", "target_file", "new_file_path", "old_file_path"):
        value = params.get(key)
        if isinstance(value, str):
            paths.append(value)
    files = params.get("files")
    if isinstance(files, list):
        for entry in files:
            if isinstance(entry, dict) and isinstance(entry.get("path"), str):
                paths.append(entry["path"])
    file_paths = params.get("file_paths")
    if isinstance(file_paths, list):
        for entry in file_paths:
            if isinstance(entry, str):
                paths.append(entry)
    return any(mentions_summary(path) for path in paths) or mentions_summary(serialized)


def task_id_from(payload):
    for key in ("taskId", "task_id"):
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def workspace_root(payload):
    roots = payload.get("workspaceRoots") or payload.get("workspace_roots")
    if isinstance(roots, list):
        for root in roots:
            if isinstance(root, str) and root.strip():
                return Path(root)
    root = payload.get("workspaceRoot")
    if isinstance(root, str) and root.strip():
        return Path(root)
    return Path.cwd()


def root_session_id_from(payload):
    for context_key in ("sessionContext", "session_context"):
        context = payload.get(context_key)
        if not isinstance(context, dict):
            continue
        for id_key in ("rootSessionId", "root_session_id"):
            value = context.get(id_key)
            if isinstance(value, str) and value.strip():
                return value.strip()
    return ""


def session_data_dir():
    override = os.environ.get("CLINE_SESSION_DATA_DIR", "").strip()
    if override:
        return Path(override)
    data_dir = os.environ.get("CLINE_DATA_DIR", "").strip()
    if data_dir:
        return Path(data_dir) / "sessions"
    cline_dir = os.environ.get("CLINE_DIR", "").strip()
    if cline_dir:
        return Path(cline_dir) / "data" / "sessions"
    return Path.home() / ".cline" / "data" / "sessions"


def session_history_candidates(session_id):
    if not session_id:
        return
    session_dir = session_data_dir() / session_id
    manifest = session_dir / f"{session_id}.json"
    if manifest.is_file():
        try:
            data = json.loads(manifest.read_text(encoding="utf-8-sig"))
        except Exception as exc:
            warn(f"could not read session manifest {manifest}: {exc}")
            data = None
        if isinstance(data, dict):
            messages_path = data.get("messages_path")
            if isinstance(messages_path, str) and messages_path.strip():
                yield Path(messages_path.strip())
    yield session_dir / f"{session_id}.messages.json"


def history_candidates(task_id, root_session_id=""):
    for session_id in (root_session_id, task_id):
        if session_id:
            for candidate in session_history_candidates(session_id):
                yield candidate

    home = Path.home()
    appdata = os.environ.get("APPDATA")
    localappdata = os.environ.get("LOCALAPPDATA")
    bases = [Path(base) for base in (appdata, localappdata) if base]
    editors = ("Code", "Code - Insiders", "Cursor", "VSCodium", "Windsurf")

    for base in bases:
        for editor in editors:
            yield base / editor / "User" / "globalStorage" / "saoudrizwan.claude-dev" / "tasks" / task_id / "api_conversation_history.json"
        try:
            for storage in base.glob("*/User/globalStorage/saoudrizwan.claude-dev/tasks"):
                yield storage / task_id / "api_conversation_history.json"
        except OSError:
            pass

    for candidate in (
        home / ".vscode-server" / "data" / "User" / "globalStorage" / "saoudrizwan.claude-dev" / "tasks" / task_id / "api_conversation_history.json",
        home / ".vscode-server-insiders" / "data" / "User" / "globalStorage" / "saoudrizwan.claude-dev" / "tasks" / task_id / "api_conversation_history.json",
        home / ".cline" / "tasks" / task_id / "api_conversation_history.json",
        home / ".cline" / "data" / "tasks" / task_id / "api_conversation_history.json",
    ):
        yield candidate


def find_history(task_id, root_session_id=""):
    seen = set()
    for candidate in history_candidates(task_id, root_session_id):
        if candidate in seen:
            continue
        seen.add(candidate)
        if candidate.is_file():
            return candidate
    return None


def load_messages(path):
    with path.open("r", encoding="utf-8-sig") as handle:
        data = json.load(handle)
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for key in ("messages", "history", "apiConversationHistory"):
            if isinstance(data.get(key), list):
                return data[key]
    return []


def message_text(message):
    if not isinstance(message, dict):
        return ""
    content = message.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict):
                block_type = block.get("type")
                if block_type == "tool_result":
                    continue
                if block_type == "text" and isinstance(block.get("text"), str):
                    parts.append(block["text"])
                elif block_type is None and isinstance(block.get("text"), str):
                    parts.append(block["text"])
        return "\n".join(parts)
    return ""


def has_real_user_text(message):
    if not isinstance(message, dict) or message.get("role") != "user":
        return False
    metadata = message.get("metadata")
    if isinstance(metadata, dict) and metadata.get("kind") == "compaction_summary":
        return False
    content = message.get("content")
    if isinstance(content, str):
        return bool(content.strip())
    if isinstance(content, list):
        for block in content:
            if isinstance(block, str):
                if block.strip():
                    return True
            elif isinstance(block, dict):
                block_type = block.get("type")
                if block_type == "tool_result":
                    continue
                if block_type == "text" and isinstance(block.get("text"), str) and block["text"].strip():
                    return True
    return False

def parse_value(raw):
    text = raw.strip()
    if not text:
        return ""
    if text[0] in "{[":
        try:
            return json.loads(text)
        except Exception as exc:
            warn(f"could not parse JSON value; storing as text ({exc})")
    return text


def collect_updates_from(messages, start, end=None):
    updates = []
    for message in messages[start:end]:
        if not isinstance(message, dict) or message.get("role") != "assistant":
            continue
        text = message_text(message)
        if "<set_state" not in text.lower():
            continue
        for match in SET_STATE_RE.finditer(text):
            attributes = match.group(1)
            key_match = KEY_ATTR_RE.search(attributes)
            if not key_match:
                warn("ignoring <set_state> without a key attribute")
                continue
            key = next((group for group in key_match.groups() if group is not None), "").strip()
            if not key:
                warn("ignoring <set_state> with an empty key")
                continue
            updates.append((key, parse_value(match.group(2))))
    return updates


def extract_updates(messages):
    start = 0
    for index in range(len(messages) - 1, -1, -1):
        if has_real_user_text(messages[index]):
            start = index + 1
            break
    return collect_updates_from(messages, start)


def is_summary_tool_use(block):
    if not isinstance(block, dict) or block.get("type") != "tool_use":
        return False
    tool_name = block.get("name") or ""
    params = block.get("input")
    if not isinstance(params, dict):
        params = {}
    serialized = json.dumps(params, ensure_ascii=False)
    if tool_name in SHELL_TOOLS:
        return "write-summary.mjs" in serialized and mentions_summary(serialized)
    if tool_name not in WRITE_TOOLS:
        return False
    paths = []
    for key in ("path", "file_path", "target_file", "new_file_path", "old_file_path"):
        value = params.get(key)
        if isinstance(value, str):
            paths.append(value)
    files = params.get("files")
    if isinstance(files, list):
        for entry in files:
            if isinstance(entry, dict) and isinstance(entry.get("path"), str):
                paths.append(entry["path"])
    file_paths = params.get("file_paths")
    if isinstance(file_paths, list):
        for entry in file_paths:
            if isinstance(entry, str):
                paths.append(entry)
    return any(mentions_summary(path) for path in paths) or mentions_summary(serialized)


def extract_previous_turn_updates(messages):
    end = len(messages)
    # Exclude the newly submitted user prompt if it is already in the transcript.
    for index in range(end - 1, -1, -1):
        message = messages[index]
        if isinstance(message, dict) and message.get("role") == "assistant":
            break
        if has_real_user_text(message):
            end = index
            break

    start = 0
    for index in range(end - 1, -1, -1):
        if has_real_user_text(messages[index]):
            start = index + 1
            break

    scan_start = start
    for index in range(start, end):
        message = messages[index]
        if not isinstance(message, dict) or message.get("role") != "assistant":
            continue
        content = message.get("content")
        if not isinstance(content, list):
            continue
        if any(is_summary_tool_use(block) for block in content):
            scan_start = index
    return collect_updates_from(messages, scan_start, end)


def apply_update(state, key, value):
    parts = [part.strip() for part in key.split(".")]
    if any(not part for part in parts):
        warn(f"ignoring invalid dotted key {key!r}")
        return

    node = state
    prefix = []
    for part in parts[:-1]:
        prefix.append(part)
        parent_path = ".".join(prefix)
        existing = node.get(part)
        if isinstance(existing, dict):
            if "_synthesis" in existing:
                existing.pop("_synthesis", None)
                warn(f"cleared stale _synthesis at {parent_path} while updating {key}")
            node = existing
        else:
            if part in node:
                warn(
                    f"replaced scalar value at {parent_path} with a nested object while updating {key}; "
                    "stale parent value cleared"
                )
            node[part] = {}
            node = node[part]

    node[parts[-1]] = value


def state_path_for(payload, task_id):
    safe_task_id = re.sub(r"[^A-Za-z0-9._-]", "_", task_id)
    return workspace_root(payload) / ".cline-summaries" / safe_task_id / "state.json"

def update_state_file(state_path, updates):
    state = {}
    if state_path.exists():
        try:
            with state_path.open("r", encoding="utf-8-sig") as handle:
                loaded = json.load(handle)
        except Exception as exc:
            warn(f"could not read {state_path}: {exc}; state update skipped")
            return False
        if not isinstance(loaded, dict):
            warn(f"{state_path} is not a JSON object; state update skipped")
            return False
        state = loaded

    for key, value in updates:
        apply_update(state, key, value)

    state_path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=".state-", suffix=".tmp", dir=str(state_path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(state, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_name, state_path)
    except Exception:
        try:
            os.unlink(temp_name)
        except OSError:
            pass
        raise
    return True


def main():
    compaction_mode = "--compaction" in sys.argv[1:]
    prompt_submit_mode = "--user-prompt-submit" in sys.argv[1:]
    payload = read_payload()
    if not isinstance(payload, dict):
        return 0
    if not compaction_mode and not prompt_submit_mode and not is_summary_write(payload):
        return 0

    task_id = task_id_from(payload)
    if not task_id:
        warn("missing taskId in hook payload")
        return 0

    messages = payload.get("messages") if (compaction_mode or prompt_submit_mode) else None
    if not isinstance(messages, list):
        history_path = find_history(task_id, root_session_id_from(payload))
        if history_path is None:
            warn(f"could not locate conversation history for task {task_id}")
            return 0
        try:
            messages = load_messages(history_path)
        except Exception as exc:
            warn(f"could not read {history_path}: {exc}")
            return 0

    if prompt_submit_mode:
        updates = extract_previous_turn_updates(messages)
    else:
        updates = extract_updates(messages)
    if not updates:
        return 0

    state_path = state_path_for(payload, task_id)
    try:
        update_state_file(state_path, updates)
    except Exception as exc:
        warn(f"could not write {state_path}: {exc}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

