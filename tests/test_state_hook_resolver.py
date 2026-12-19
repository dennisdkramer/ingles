import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SUMMARY_DIR = "." + "cline-summaries"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


resolver_mcp = load_module("resolver_mcp", ROOT / "tools" / "resolver_mcp.py")
state_hook = load_module("state_hook", ROOT / ".clinerules" / "hooks" / "state_hook.py")


class ResolverTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp(prefix="resolver-test-"))
        self.addCleanup(shutil.rmtree, self.root, True)
        (self.root / "docs").mkdir()
        (self.root / "docs" / "doc.md").write_text(
            "A=[TARGET_LANGUAGE] B=->[VOICE.TARGET_LOCALE] "
            "C=[KNOWN VOCABULARY] D=[UNKNOWN_KEY] E=->[VOICE]",
            encoding="utf-8",
        )
        state_dir = self.root / SUMMARY_DIR / "conv_resolver"
        state_dir.mkdir(parents=True)
        state_path = state_dir / "state.json"
        state_path.write_text(json.dumps({
            "TARGET_LANGUAGE": "American English",
            "VOICE": {"TARGET_LOCALE": "en-US"},
            "KNOWN_VOCABULARY": ["a", "b"],
        }), encoding="utf-8")
        (self.root / SUMMARY_DIR / "active_task.json").write_text(
            json.dumps({"taskId": "conv_resolver", "state_path": str(state_path)}),
            encoding="utf-8",
        )

    def test_resolves_known_tokens_and_preserves_unknown_pointers(self):
        env = {
            "TEMPLATE_RESOLVER_ROOT": str(self.root),
            "TEMPLATE_RESOLVER_STATE_FILE": "",
        }
        with mock.patch.dict(os.environ, env, clear=False):
            os.environ.pop("TEMPLATE_RESOLVER_STATE_FILE", None)
            output = resolver_mcp.load_resolved_doc("docs/doc.md")
        self.assertEqual(
            output,
            'A=American English B=en-US C=["a","b"] '
            'D=[UNKNOWN_KEY] E={"TARGET_LOCALE":"en-US"}',
        )

    def test_rejects_paths_outside_workspace(self):
        with mock.patch.dict(os.environ, {"TEMPLATE_RESOLVER_ROOT": str(self.root)}, clear=False):
            with self.assertRaises(ValueError):
                resolver_mcp.load_resolved_doc("../outside.md")


class StateHookPromptSubmitTests(unittest.TestCase):
    def test_previous_turn_scan_starts_at_last_summary_write(self):
        summary_cmd = (
            "node tools/" + "write-" + "summary.mjs "
            + SUMMARY_DIR + "/task/state.json"
        )
        messages = [
            {"role": "user", "content": [{"type": "text", "text": "turn 1"}]},
            {"role": "assistant", "content": [{"type": "text", "text": '<set_state key="EARLY">1</set_state>'}]},
            {"role": "assistant", "content": [
                {"type": "text", "text": '<set_state key="SAME">2</set_state>'},
                {"type": "tool_use", "id": "t1", "name": "run_commands", "input": {"commands": [summary_cmd]}},
            ]},
            {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}]},
            {"role": "assistant", "content": [{"type": "text", "text": '<set_state key="AFTER">3</set_state>'}]},
            {"role": "user", "content": [{"type": "text", "text": "new prompt"}]},
        ]
        self.assertEqual(
            state_hook.extract_previous_turn_updates(messages),
            [("SAME", "2"), ("AFTER", "3")],
        )

    def test_previous_turn_scan_falls_back_to_turn_start_without_summary_write(self):
        messages = [
            {"role": "user", "content": [{"type": "text", "text": "turn 1"}]},
            {"role": "assistant", "content": [{"type": "text", "text": '<set_state key="A">1</set_state>'}]},
            {"role": "assistant", "content": [{"type": "text", "text": '<set_state key="B">2</set_state>'}]},
            {"role": "user", "content": [{"type": "text", "text": "new prompt"}]},
        ]
        self.assertEqual(
            state_hook.extract_previous_turn_updates(messages),
            [("A", "1"), ("B", "2")],
        )

    def test_thinking_blocks_are_not_scanned_for_emissions(self):
        message = {
            "role": "assistant",
            "content": [
                {"type": "thinking", "thinking": '<set_state key="THINK">x</set_state>'},
                {"type": "text", "text": '<set_state key="VISIBLE">y</set_state>'},
            ],
        }
        self.assertEqual(
            state_hook.message_text(message),
            '<set_state key="VISIBLE">y</set_state>',
        )

    def test_prompt_submit_main_collects_from_transcript(self):
        root = Path(tempfile.mkdtemp(prefix="state-hook-test-"))
        self.addCleanup(shutil.rmtree, root, True)
        session_id = "session-test"
        sessions_root = root / "sessions"
        session_dir = sessions_root / session_id
        session_dir.mkdir(parents=True)
        summary_cmd = (
            "node tools/" + "write-" + "summary.mjs "
            + SUMMARY_DIR + "/task/state.json"
        )
        messages = [
            {"role": "user", "content": [{"type": "text", "text": "turn 1"}]},
            {"role": "assistant", "content": [{"type": "text", "text": '<set_state key="EARLY">1</set_state>'}]},
            {"role": "assistant", "content": [
                {"type": "text", "text": '<set_state key="SAME">2</set_state>'},
                {"type": "tool_use", "id": "t1", "name": "run_commands", "input": {"commands": [summary_cmd]}},
            ]},
            {"role": "assistant", "content": [{"type": "text", "text": '<set_state key="AFTER">3</set_state>'}]},
            {"role": "user", "content": [{"type": "text", "text": "new prompt"}]},
        ]
        (session_dir / f"{session_id}.messages.json").write_text(
            json.dumps({"messages": messages}), encoding="utf-8")
        payload = {
            "taskId": "conv_main",
            "workspaceRoots": [str(root)],
            "sessionContext": {"rootSessionId": session_id},
        }
        env = dict(os.environ, CLINE_SESSION_DATA_DIR=str(sessions_root))
        proc = subprocess.run(
            [sys.executable, str(ROOT / ".clinerules" / "hooks" / "state_hook.py"),
             "--user-prompt-submit"],
            input=json.dumps(payload), text=True, capture_output=True, env=env,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        state_path = root / SUMMARY_DIR / "conv_main" / "state.json"
        state = json.loads(state_path.read_text(encoding="utf-8"))
        self.assertNotIn("EARLY", state)
        self.assertEqual(state["SAME"], "2")
        self.assertEqual(state["AFTER"], "3")

    def test_user_prompt_submit_writes_active_task_pointer(self):
        root = Path(tempfile.mkdtemp(prefix="user-prompt-hook-test-"))
        self.addCleanup(shutil.rmtree, root, True)
        payload = {"taskId": "conv_pointer", "workspaceRoots": [str(root)]}
        proc = subprocess.run(
            ["node", str(ROOT / ".clinerules" / "hooks" / "UserPromptSubmit")],
            input=json.dumps(payload), text=True, capture_output=True,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        pointer = json.loads((root / SUMMARY_DIR / "active_task.json").read_text(encoding="utf-8"))
        self.assertEqual(pointer["taskId"], "conv_pointer")
        self.assertEqual(
            Path(pointer["state_path"]),
            root / SUMMARY_DIR / "conv_pointer" / "state.json",
        )
        output = json.loads(proc.stdout)
        self.assertIn("conv_pointer", output["contextModification"])


if __name__ == "__main__":
    unittest.main()
