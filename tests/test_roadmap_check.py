import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "generation" / "checks"))

import roadmap_check


VALID_ROADMAP = """# Test — the roadmap

## [1] - First concepts - A useful context
   - Focus: Teach the first concept.
   - Concepts: `grammar/one`
   - Deepens: none
   - Vocabulary: and, but, "depend on"
   - Clip: —
   - Also carries: —

## [2] - Second concepts - The next context
   - Focus: Teach the second concept and reuse the first.
   - Concepts: `grammar/two`
   - Deepens: [1]
   - Vocabulary: go, want
   - Examples: "We go now."
   - Clip: tag · subs · "We go now."
   - Also carries: negation
"""

VALID_TRAPS = [
    {
        "id": "false_friend",
        "category": "lexis",
        "trap": "A familiar-looking word has a different meaning.",
        "unlock_lesson": 2,
    }
]


class RoadmapCheckTests(unittest.TestCase):
    def write_case(self, directory, roadmap=VALID_ROADMAP, traps=VALID_TRAPS):
        roadmap_path = Path(directory) / "roadmap.md"
        traps_path = Path(directory) / "l1_traps.json"
        roadmap_path.write_text(roadmap, encoding="utf-8")
        traps_path.write_text(json.dumps(traps), encoding="utf-8")
        return roadmap_path, traps_path

    def test_valid_roadmap_and_traps(self):
        with tempfile.TemporaryDirectory() as tmp:
            roadmap_path, traps_path = self.write_case(tmp)
            errors, stats = roadmap_check.check_roadmap(roadmap_path, traps_path)
        self.assertEqual(errors, [])
        self.assertEqual(stats, {"lessons": 2, "traps": 1})

    def test_rejects_legacy_fields_and_bad_references(self):
        bad = VALID_ROADMAP.replace(
            "   - Deepens: [1]\n   - Vocabulary: go, want",
            "   - Uses: [1]\n   - Deepens: [2]\n   - Vocabulary: and, go",
        )
        with tempfile.TemporaryDirectory() as tmp:
            roadmap_path, traps_path = self.write_case(tmp, roadmap=bad)
            errors, _ = roadmap_check.check_roadmap(roadmap_path, traps_path)
        joined = "\n".join(errors)
        self.assertIn("Uses: is not part of the field contract", joined)
        self.assertIn("Deepens references lesson 2", joined)
        self.assertIn("vocabulary 'and' repeats lesson 1", joined)

    def test_rejects_duplicate_concepts_and_bad_traps(self):
        bad = VALID_ROADMAP.replace("`grammar/two`", "`grammar/one`")
        traps = [
            {"id": "bad-id", "category": "", "trap": "", "unlock_lesson": 3},
            {"id": "bad-id", "category": "lexis", "trap": "duplicate", "unlock_lesson": 2},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            roadmap_path, traps_path = self.write_case(tmp, roadmap=bad, traps=traps)
            errors, _ = roadmap_check.check_roadmap(roadmap_path, traps_path)
        joined = "\n".join(errors)
        self.assertIn("also taught in lesson 1", joined)
        self.assertIn("id must be a snake_case identifier", joined)
        self.assertIn("duplicate id 'bad-id'", joined)
        self.assertIn("outside lessons 1–2", joined)
        self.assertIn("category must be a non-empty string", joined)


if __name__ == "__main__":
    unittest.main()