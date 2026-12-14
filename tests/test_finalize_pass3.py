import contextlib
import io
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "generation"))
sys.path.insert(0, str(ROOT / "generation" / "checks"))

import finalize_pass3
from trackpaths import lesson_paths


class FinalizePass3Tests(unittest.TestCase):
    def setUp(self):
        self.track_dir = Path(tempfile.mkdtemp(
            prefix="finalize-pass3-", dir=ROOT / "tracks"))
        self.addCleanup(shutil.rmtree, self.track_dir, True)
        (self.track_dir / "roadmap.md").write_text("## [1]\nTitle\n", encoding="utf-8")
        self.paths = lesson_paths(self.track_dir.name, 1)
        self.shell = (ROOT / "_shell.html").read_text(encoding="utf-8")
        self.write_wip()

    def valid_wip(self):
        text = self.shell
        values = {
            "TARGET_LOCALE": "pt-BR",
            "TRACK_LABEL": "Test",
            "TRACK": "tracks/Test",
            "L": "1",
            "LESSON_TITLE": "Lesson title",
        }
        for key, value in values.items():
            text = text.replace("{{" + key + "}}", value)
        return text.replace(
            "<h1>Lesson title</h1>", "<h1>Lesson title</h1>\n<p>Body</p>")

    def write_wip(self, text=None):
        self.paths["pass3_wip"].write_text(
            self.valid_wip() if text is None else text, encoding="utf-8")

    def run_finalizer(self):
        with contextlib.redirect_stdout(io.StringIO()):
            return finalize_pass3.main([
                self.track_dir.name, "1", "--no-index", "--no-commit",
            ])

    def run_with_git(self, fake_git):
        output = io.StringIO()
        with mock.patch.object(finalize_pass3, "git", side_effect=fake_git):
            with contextlib.redirect_stdout(output):
                result = finalize_pass3.main([self.track_dir.name, "1", "--no-index"])
        return result, output.getvalue()

    def test_valid_wip_promotes_without_optimizer_artifacts(self):
        self.assertFalse(self.paths["pass2"].exists())
        self.assertFalse(self.paths["pass3_optimized"].exists())
        self.assertFalse(self.paths["pass3_report"].exists())
        self.assertEqual(self.run_finalizer(), 0)
        self.assertIn("Body", self.paths["final"].read_text(encoding="utf-8"))
        self.assertFalse(self.paths["pass3_wip"].exists())
        self.assertFalse(self.paths["pass3_fail"].exists())

    def test_missing_wip_is_refused(self):
        self.paths["pass3_wip"].unlink()
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())

    def test_unfilled_placeholder_preserves_wip_and_writes_fail(self):
        self.write_wip(self.valid_wip().replace("Lesson title", "{{LESSON_TITLE}}"))
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())
        self.assertTrue(self.paths["pass3_wip"].exists())
        self.assertTrue(self.paths["pass3_fail"].exists())
        self.assertEqual(
            self.paths["pass3_fail"].read_text(encoding="utf-8"),
            self.paths["pass3_wip"].read_text(encoding="utf-8"))

    def test_second_lesson_h1_is_refused(self):
        self.write_wip(self.valid_wip().replace(
            "<h1>Lesson title</h1>", "<h1>Lesson title</h1><h1>Extra</h1>"))
        self.assertEqual(self.run_finalizer(), 1)
        self.assertTrue(self.paths["pass3_fail"].exists())

    def test_missing_shared_asset_is_refused(self):
        text = re.sub(
            r'<script src="\.\./\.\./\.\./engines/engine1\.js"></script>',
            "", self.valid_wip())
        self.write_wip(text)
        self.assertEqual(self.run_finalizer(), 1)
        self.assertTrue(self.paths["pass3_fail"].exists())

    def test_success_removes_stale_fail_artifact(self):
        self.paths["pass3_fail"].write_text("old failure", encoding="utf-8")
        self.assertEqual(self.run_finalizer(), 0)
        self.assertFalse(self.paths["pass3_fail"].exists())

    def test_commit_failure_leaves_normal_final_filename(self):
        def fake_git(*args):
            if args[0] == "diff":
                return subprocess.CompletedProcess(args, 1)
            if args[0] == "commit":
                return subprocess.CompletedProcess(args, 1, stdout="commit failed", stderr="")
            return subprocess.CompletedProcess(args, 0)

        result, _ = self.run_with_git(fake_git)
        self.assertEqual(result, 1)
        self.assertTrue(self.paths["final"].exists())
        self.assertFalse(self.paths["pass3_fail"].exists())

    def test_push_failure_leaves_normal_final_filename_and_local_commit(self):
        def fake_git(*args):
            if args[0] == "diff":
                return subprocess.CompletedProcess(args, 1)
            if args[0] == "push":
                return subprocess.CompletedProcess(args, 1, stdout="push failed", stderr="")
            return subprocess.CompletedProcess(args, 0)

        result, output = self.run_with_git(fake_git)
        self.assertEqual(result, 1)
        self.assertIn("local commit", output)
        self.assertTrue(self.paths["final"].exists())
        self.assertFalse(self.paths["pass3_fail"].exists())


if __name__ == "__main__":
    unittest.main()
