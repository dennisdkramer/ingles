import contextlib
import io
import json
import os
from pathlib import Path
import shutil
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
        self.paths["pass2"].write_text("<p>Pass 2</p>", encoding="utf-8")
        self.paths["pass3_wip"].write_text("<p>wrapped input</p>", encoding="utf-8")
        self.paths["pass3_optimized"].write_text("<p>optimized</p>", encoding="utf-8")
        self.write_report()
        patcher = mock.patch.object(finalize_pass3, "_seed_problem", return_value="")
        patcher.start()
        self.addCleanup(patcher.stop)

    def write_report(self, **changes):
        payload = {
            "ok": True,
            "result": {
                "ok": True,
                "validationErrors": [],
                "sectionScores": [{"section": 0, "seed": {"violations": 0}}],
            },
        }
        for key, value in changes.items():
            if key == "result":
                payload["result"].update(value)
            else:
                payload[key] = value
        self.paths["pass3_report"].write_text(json.dumps(payload), encoding="utf-8")

    def run_finalizer(self):
        with contextlib.redirect_stdout(io.StringIO()):
            return finalize_pass3.main([
                self.track_dir.name, "1", "--no-index", "--no-commit",
            ])

    def test_valid_report_promotes_the_optimized_page(self):
        self.assertEqual(self.run_finalizer(), 0)
        self.assertEqual(
            self.paths["final"].read_text(encoding="utf-8"), "<p>optimized</p>")
        self.assertFalse(self.paths["pass3_optimized"].exists())

    def test_missing_report_is_refused(self):
        self.paths["pass3_report"].unlink()
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())

    def test_non_object_report_is_refused(self):
        self.paths["pass3_report"].write_text("[]", encoding="utf-8")
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())

    def test_failed_report_is_refused(self):
        self.write_report(ok=False)
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())

    def test_validation_errors_are_refused(self):
        self.write_report(result={"validationErrors": ["bad markup"]})
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())

    def test_seed_violations_are_refused(self):
        self.write_report(result={
            "sectionScores": [{"section": 0, "seed": {"violations": 2}}],
        })
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())

    def test_stale_artifacts_are_refused(self):
        old = self.paths["pass3_wip"].stat().st_mtime_ns - 10_000_000_000
        for key in ("pass3_optimized", "pass3_report"):
            os.utime(self.paths[key], ns=(old, old))
        self.assertEqual(self.run_finalizer(), 1)
        self.assertFalse(self.paths["final"].exists())


if __name__ == "__main__":
    unittest.main()
