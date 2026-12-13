import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROADMAP_ENTRY = ROOT / "generation" / "roadmap-entry.mjs"
ROADMAP = "\n".join(
    f"## [{n}] - Lesson {n}\n"
    f"   - Focus: focus {n}\n"
    f"   - Concepts: `concept/{n}`\n"
    f"   - Vocabulary: vocab{n}\n"
    f"   - Examples: example {n}\n"
    f"   - Clip: clip {n}\n"
    for n in range(1, 7)
)


class RoadmapEntryPass2Tests(unittest.TestCase):
    def run_pass2(self, lesson):
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, "roadmap.md").write_text(ROADMAP, encoding="utf-8")
            result = subprocess.run(
                ["node", str(ROADMAP_ENTRY), tmp, str(lesson), "--pass=2"],
                cwd=ROOT,
                check=True,
                capture_output=True,
                text=True,
            )
        return result.stdout

    def test_pass2_emits_current_clip_and_previous_three_concept_tags(self):
        output = self.run_pass2(5)
        lines = [line.strip() for line in output.splitlines() if line.strip()]
        concepts = [line for line in lines if "Concepts:" in line]

        self.assertEqual(lines[1], "- Clip: clip 5")
        self.assertEqual([line.split(":", 1)[0] for line in concepts], ["N-1", "N-2", "N-3"])
        self.assertIn("concept/4", concepts[0])
        self.assertIn("concept/3", concepts[1])
        self.assertIn("concept/2", concepts[2])
        self.assertNotIn("concept/5", output)
        self.assertNotIn("concept/1", output)
        self.assertNotIn("Vocabulary:", output)
        self.assertNotIn("Examples:", output)

    def test_pass2_handles_lessons_with_fewer_than_three_predecessors(self):
        output = self.run_pass2(2)
        concepts = [line for line in output.splitlines() if "Concepts:" in line]

        self.assertEqual(len(concepts), 1)
        self.assertTrue(concepts[0].startswith("N-1:"))
        self.assertIn("concept/1", concepts[0])


if __name__ == "__main__":
    unittest.main()