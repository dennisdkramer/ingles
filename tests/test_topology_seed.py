import contextlib
import io
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "generation"))
sys.path.insert(0, str(ROOT / "generation" / "checks"))

import topology_seed as seed_tool
import complete_pass2
import finalize_pass3


def assign(source):
    updated, inventory, errors = seed_tool.analyze_ids(source, write=True)
    if errors:
        raise AssertionError("; ".join(str(e) for e in errors))
    return updated, inventory


THREE_SECTION_HTML = """<h1>Lesson</h1>
<h2>One</h2>
<p data-atom>Alpha <b>bold</b></p>
<p data-atom>Beta</p>
<div data-atom><p>Group A</p><p>Group B</p></div>
<h2>Empty</h2>
<h2>Two</h2>
<figure data-atom><img src="x.png" alt="x"></figure>
"""


class AtomIdTests(unittest.TestCase):
    def test_assigns_in_document_order_and_preserves_bytes(self):
        source = (
            '<h1>Lesson</h1>\r\n<h2>One</h2>\r\n'
            '<p class="lead" data-atom>Alpha <b>bold</b></p>\r\n'
            '<div data-atom=""><p>Grouped</p><p>text</p></div>\r\n'
        )
        updated, inventory = assign(source)
        self.assertIn('<p class="lead" data-lid="n1">', updated)
        self.assertIn('<div data-lid="n2">', updated)
        self.assertNotIn("data-atom", updated)
        self.assertIn("\r\n", updated)
        self.assertEqual([a.assigned_id for a in inventory["atoms"]], ["n1", "n2"])
        again, _, errors = seed_tool.analyze_ids(updated, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(again, updated)

    def test_existing_ids_are_preserved_and_new_ids_use_free_numbers(self):
        source = '<h2>One</h2><p data-lid="n2">Existing</p><p data-atom>New</p>'
        updated, inventory = assign(source)
        self.assertIn('data-lid="n2"', updated)
        self.assertIn('data-lid="n1"', updated)
        self.assertEqual([a.atom_id for a in inventory["atoms"]], ["n2", "n1"])

    def test_nested_atoms_are_rejected(self):
        source = '<h2>One</h2><div data-atom><p data-atom>Nested</p></div>'
        _, _, errors = seed_tool.analyze_ids(source, write=True)
        self.assertTrue(any("nested" in str(e) for e in errors), [str(e) for e in errors])

    def test_unmarked_text_and_embedded_content_are_rejected(self):
        source = '<h2>One</h2><p data-atom>Marked</p><p>Loose</p><img src="x.png">'
        _, _, errors = seed_tool.analyze_ids(source, write=True)
        messages = [str(e) for e in errors]
        self.assertTrue(any("unmarked text" in m for m in messages), messages)
        self.assertTrue(any("<img> is outside an atom" in m for m in messages), messages)

    def test_timeline_is_one_atom(self):
        source = ('<ol class="seq" data-mode="timeline" data-atom>'
                  '<li><span class="at">2020</span><p>Event</p></li>'
                  '<li><span class="at">2021</span><p>Next</p></li></ol>')
        updated, inventory, errors = seed_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(len(inventory["atoms"]), 1)
        self.assertIn('data-lid="n1"', updated)
        self.assertNotIn('<li data-lid', updated)

    def test_comic_wrapper_is_one_atom(self):
        source = ('<div data-atom><svg viewBox="0 0 10 10"><text>A</text></svg>'
                  '<svg viewBox="0 0 10 10"><text>B</text></svg></div>')
        updated, inventory, errors = seed_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(len(inventory["atoms"]), 1)
        self.assertIn('<div data-lid="n1">', updated)

    def test_game_wrapper_is_one_atom(self):
        source = ('<div class="game" data-atom><p class="game-how">How</p>'
                  '<div class="game-list"><div class="qitem" data-a="a"><p class="qstem">Q</p>'
                  '<input class="gap" data-answer="x"></div></div>'
                  '<button class="game-start">Play</button></div>')
        updated, inventory, errors = seed_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(len(inventory["atoms"]), 1)
        self.assertIn('<div class="game" data-lid="n1">', updated)

    def test_game_qitem_atom_leaves_controls_outside(self):
        source = ('<div class="game"><p class="game-how">How</p>'
                  '<div class="game-list"><div class="qitem" data-atom data-a="a"><p class="qstem">Q</p>'
                  '<input class="gap" data-answer="x"></div></div>'
                  '<button class="game-start">Play</button></div>')
        _, _, errors = seed_tool.analyze_ids(source, write=True)
        messages = [str(error) for error in errors]
        self.assertTrue(any('unmarked text' in message for message in messages), messages)
        self.assertTrue(any('outside an atom' in message for message in messages), messages)

    def test_h1_and_h2_headings_do_not_need_atoms(self):
        source = '<h1>Title</h1><h2>Heading</h2><p data-atom>Content</p>'
        updated, _, errors = seed_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertIn('data-lid="n1"', updated)

    def test_h3_is_structural_and_cannot_be_an_atom(self):
        source = '<h2>One</h2><h3>Block</h3><p data-atom>Content</p>'
        updated, inventory = assign(source)
        self.assertIn('<h3>Block</h3>', updated)
        self.assertEqual([a.assigned_id for a in inventory["atoms"]], ["n1"])

        _, _, errors = seed_tool.analyze_ids(
            '<h2>One</h2><h3 data-atom>Block</h3><p data-atom>Content</p>',
            write=True)
        messages = [str(error) for error in errors]
        self.assertTrue(
            any("structural heading" in message for message in messages), messages)


class SeedTests(unittest.TestCase):
    def setUp(self):
        self.html, self.inventory = assign(THREE_SECTION_HTML)
        self.ids = [a.assigned_id for a in self.inventory["atoms"]]
        self.assertEqual(self.ids, ["n1", "n2", "n3", "n4"])
        self.seed = """section
  topology: [n1 | [n2 / n3]]
  relation adjacent all-pairs: n1, n2
  relation sequence consecutive: n1, n3

section
  topology: n4
"""

    def test_build_writes_section_order_and_relations(self):
        record, errors = seed_tool.compile_seed(self.html, self.seed)
        self.assertEqual(errors, [])
        self.assertEqual(record["version"], 1)
        self.assertEqual(len(record["sections"]), 2)
        first = record["sections"][0]
        self.assertEqual(first["topology"][0]["relation"], "row")
        self.assertEqual(first["topology"][0]["members"][1],
                         {"relation": "stack", "members": ["n2", "n3"]})
        self.assertEqual(first["relations"][0],
                         {"kind": "adjacent", "mode": "all-pairs", "members": ["n1", "n2"]})
        self.assertNotIn("section", json.dumps(first))

    def test_json_round_trips_through_human_notation(self):
        record, errors = seed_tool.compile_seed(self.html, self.seed)
        self.assertEqual(errors, [])
        rendered = seed_tool.render_record(json.loads(seed_tool.json_bytes(record)))
        self.assertIn("[n1 | [n2 / n3]]", rendered)
        second, errors = seed_tool.compile_seed(self.html, rendered)
        self.assertEqual(errors, [])
        self.assertEqual(second, record)

    def test_section_blocks_skip_sections_without_atoms(self):
        source = assign(
            '<h2>One</h2><p data-atom>Alpha</p>'
            '<h2>Empty</h2>'
            '<h2>Two</h2><p data-atom>Beta</p>'
        )[0]
        seed = "section\n  topology: n1\n\nsection\n  topology: n2\n"
        record, errors = seed_tool.compile_seed(source, seed)
        self.assertEqual(errors, [])
        self.assertEqual(len(record["sections"]), 2)

    def test_content_before_first_h2_is_section_zero(self):
        source = assign('<h1>Title</h1><p data-atom>Intro</p><h2>One</h2><p data-atom>Body</p>')[0]
        record, errors = seed_tool.compile_seed(
            source, "section\n  topology: n1\n\nsection\n  topology: n2\n")
        self.assertEqual(errors, [])
        self.assertEqual(len(record["sections"]), 2)

    def test_wrapping_and_l3_do_not_change_the_record(self):
        flat = (
            '<h2>One</h2><p data-atom>Alpha</p><p data-atom>Beta</p>'
            '<h2>Two</h2><p data-atom>Gamma</p>'
        )
        wrapped = (
            '<div class="section-shell"><h2>One</h2><div class="inner">'
            '<p data-atom>Alpha</p><p data-atom>Beta</p></div></div>'
            '<div class="section-shell"><h2>Two</h2><div class="inner">'
            '<p data-atom>Gamma</p></div></div>'
        )
        with_l3 = (
            '<div class="rows"><h2>One</h2><div class="rows"><div>'
            '<p data-atom>Alpha</p></div><div><p data-atom>Beta</p></div></div></div>'
            '<div class="rows"><h2>Two</h2><div class="rows"><div>'
            '<p data-atom>Gamma</p></div></div></div>'
        )
        seed = (
            "section\n  topology: [n1 | n2]\n\n"
            "section\n  topology: n3\n"
        )
        records = []
        for source in (flat, wrapped, with_l3):
            assigned, _ = assign(source)
            record, errors = seed_tool.compile_seed(assigned, seed)
            self.assertEqual(errors, [])
            records.append(record)
        self.assertEqual(records[0], records[1])
        self.assertEqual(records[0], records[2])



    def test_unmentioned_atoms_need_no_free_marker(self):
        source = assign('<h2>One</h2><p data-atom>Alpha</p><p data-atom>Beta</p>')[0]
        record, errors = seed_tool.compile_seed(source, "section\n  topology: n1\n")
        self.assertEqual(errors, [])
        self.assertEqual(record["sections"][0]["topology"], ["n1"])

    def test_relationship_groups_may_overlap(self):
        seed = (
            "section\n"
            "  relation adjacent all-pairs: n1, n2\n"
            "  relation sequence consecutive: n1, n2\n\n"
            "section\n  topology: n4\n"
        )
        record, errors = seed_tool.compile_seed(self.html, seed)
        self.assertEqual(errors, [])
        self.assertEqual(len(record["sections"][0]["relations"]), 2)


    def test_a_topology_group_can_hold_three_members(self):
        seed = (
            "section\n  topology: [n1 | n2 | n3]\n\n"
            "section\n  topology: n4\n"
        )
        record, errors = seed_tool.compile_seed(self.html, seed)
        self.assertEqual(errors, [])
        group = record["sections"][0]["topology"][0]
        self.assertEqual(group["relation"], "row")
        self.assertEqual(group["members"], ["n1", "n2", "n3"])
        rendered = seed_tool.render_record(json.loads(seed_tool.json_bytes(record)))
        self.assertIn("[n1 | n2 | n3]", rendered)
        again, errors = seed_tool.compile_seed(self.html, rendered)
        self.assertEqual(errors, [])
        self.assertEqual(again, record)


class InvalidSeedTests(unittest.TestCase):
    def setUp(self):
        self.html = assign(
            '<h2>One</h2><p data-atom>Alpha</p><p data-atom>Beta</p>'
            '<h2>Two</h2><p data-atom>Gamma</p>'
        )[0]

    def assertBadSeed(self, seed, contains=None):
        record, errors = seed_tool.compile_seed(self.html, seed)
        self.assertIsNone(record)
        self.assertTrue(errors)
        if contains:
            self.assertTrue(any(contains in str(e) for e in errors),
                            [str(e) for e in errors])

    def test_unknown_and_cross_section_atoms_are_rejected(self):
        self.assertBadSeed(
            "section\n  topology: n99\n\nsection\n  topology: n3\n",
            "not in this seed section")
        self.assertBadSeed(
            "section\n  topology: [n1 | n3]\n\nsection\n  topology: n2\n",
            "not in this seed section")

    def test_section_count_must_match_atom_bearing_sections(self):
        self.assertBadSeed("section\n  topology: n1\n", "section block")

    def test_atom_cannot_repeat_within_or_across_topology_lines(self):
        self.assertBadSeed(
            "section\n  topology: [n1 | n1]\n\nsection\n  topology: n3\n",
            "appears twice")
        self.assertBadSeed(
            "section\n  topology: n1\n  topology: [n1 | n2]\n\nsection\n  topology: n3\n",
            "more than one topology line")

    def test_relationship_groups_check_kind_mode_and_members(self):
        self.assertBadSeed(
            "section\n  relation sequence all-pairs: n1, n2\n\nsection\n  topology: n3\n",
            "consecutive")
        self.assertBadSeed(
            "section\n  relation adjacent all-pairs: n1, n1\n\nsection\n  topology: n3\n",
            "more than once")
        self.assertBadSeed(
            "section\n  relation adjacent all-pairs: n1, n99\n\nsection\n  topology: n3\n",
            "not in this seed section")

    def test_third_nested_group_is_rejected(self):
        self.assertBadSeed(
            "section\n  topology: [[[n1 | n2] | n3] | n1]\n\nsection\n  topology: n3\n",
            "more than 2")

    def test_mixed_operators_must_be_nested(self):
        self.assertBadSeed(
            "section\n  topology: [n1 | n2 / n3]\n\nsection\n  topology: n3\n",
            "mixed operators")

    def test_group_cannot_end_after_an_operator(self):
        self.assertBadSeed(
            "section\n  topology: [n1 | n2 |]\n\nsection\n  topology: n3\n",
            "ends with an operator")


    def test_render_rejects_a_malformed_record(self):
        with self.assertRaises(ValueError):
            seed_tool.render_record({"version": 2, "sections": []})




class CompletionTests(unittest.TestCase):
    def setUp(self):
        self.track_dir = Path(tempfile.mkdtemp(prefix="topology-seed-test-", dir=ROOT / "tracks"))
        self.addCleanup(shutil.rmtree, self.track_dir, True)
        (self.track_dir / "roadmap.md").write_text("# test track\n", encoding="utf-8")
        self.lessons = self.track_dir / "lessons"
        self.lessons.mkdir()
        self.paths = complete_pass2.lesson_paths(self.track_dir.name, 1)
        self.paths["pass1"].write_text("<h1>Lesson</h1>", encoding="utf-8")
        self.paths["pass2_wip"].write_text(
            '<h1>Lesson</h1><h2>One</h2><p data-atom>Alpha</p>'
            '<section id="quiz-a"><h2>Quiz A</h2>'
            '<div class="qitem" data-atom><input class="gap" data-answer="x"></div></section>'
            '<section id="quiz-b"><h2 data-quiz-b>Quiz B</h2>'
            '<div class="qitem" data-atom data-quiz-b><input class="gap" data-answer="y"></div></section>',
            encoding="utf-8")
        assigned, _, errors = seed_tool.analyze_ids(
            self.paths["pass2_wip"].read_text(encoding="utf-8"), write=True)
        self.assertEqual(errors, [])
        self.paths["pass2_wip"].write_text(assigned, encoding="utf-8")
        self.paths["pass2_layout_wip"].write_text(
            "section\n  topology: n1\n\n"
            "section\n  topology: n2\n\n"
            "section\n  topology: n3\n", encoding="utf-8")
        self.words = self.lessons / "lesson_01.pass2.words.json"
        self.words.write_text("[]", encoding="utf-8")

    def test_complete_promotes_html_seed_and_json(self):
        rc = complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)])
        self.assertEqual(rc, 0)
        self.assertTrue(self.paths["pass2"].exists())
        self.assertTrue(self.paths["pass2_layout"].exists())
        self.assertTrue(self.paths["pass2_layout_json"].exists())
        self.assertFalse(self.paths["pass2_layout_wip"].exists())
        self.assertFalse(self.words.exists())
        record = json.loads(self.paths["pass2_layout_json"].read_text(encoding="utf-8"))
        self.assertEqual(record["sections"][0]["topology"], ["n1"])

    def test_already_complete_requires_the_seed_pair(self):
        self.assertEqual(complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)]), 0)
        self.assertEqual(complete_pass2.main([self.track_dir.name, "1"]), 0)
        self.paths["pass2_layout_json"].unlink()
        self.assertEqual(complete_pass2.main([self.track_dir.name, "1"]), 1)

    def test_missing_seed_blocks_promotion(self):
        self.paths["pass2_layout_wip"].unlink()
        self.assertEqual(complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)]), 1)
        self.assertTrue(self.paths["pass2_wip"].exists())
        self.assertFalse(self.paths["pass2"].exists())
        self.assertFalse((self.track_dir / "track_ledger.json").exists())

    def test_invalid_seed_blocks_promotion(self):
        self.paths["pass2_layout_wip"].write_text(
            "section\n  topology: n99\n", encoding="utf-8")
        self.assertEqual(complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)]), 1)
        self.assertTrue(self.paths["pass2_wip"].exists())
        self.assertFalse(self.paths["pass2"].exists())
        self.assertFalse(self.paths["pass2_layout"].exists())
        self.assertFalse(self.paths["pass2_layout_json"].exists())
        self.assertFalse((self.track_dir / "track_ledger.json").exists())

    def test_pass3_checks_the_promoted_seed_pair(self):
        self.assertEqual(complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)]), 0)
        self.assertEqual(finalize_pass3._seed_problem(self.paths), "")
        self.paths["pass2_layout"].write_text(
            "section\n  topology: n99\n", encoding="utf-8")
        self.assertIn("topology seed failed", finalize_pass3._seed_problem(self.paths))


class CommandTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="topology-seed-cli-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.html = self.tmp / "lesson_01.pass2.wip.html"
        self.seed = self.tmp / "lesson_01.pass2.layout.wip"
        self.json = self.tmp / "lesson_01.pass2.layout.json"
        self.html.write_bytes(
            b"\xef\xbb\xbf<h2>One</h2>\r\n<p data-atom>Alpha</p>\r\n")
        self.seed.write_text(
            "section\n  topology: n1\n  relation adjacent all-pairs: n1, n1\n",
            encoding="utf-8")

    def test_ids_check_refuses_pending_markers_without_writing(self):
        before = self.html.read_bytes()
        self.assertEqual(seed_tool.main(["ids", "--check", str(self.html)]), 1)
        self.assertEqual(self.html.read_bytes(), before)

    def test_ids_assigns_then_build_and_show_use_the_same_grammar(self):
        self.assertEqual(seed_tool.main(["ids", str(self.html)]), 0)
        raw = self.html.read_bytes()
        self.assertTrue(raw.startswith(b"\xef\xbb\xbf"))
        self.assertIn(b"\r\n", raw)
        self.assertIn(b'data-lid="n1"', raw)
        self.assertNotIn(b"data-atom", raw)

        # The invalid seed (n1 related to itself) is rejected by build --check and
        # leaves no JSON behind.
        self.assertEqual(seed_tool.main([
            "build", "--check", "--html", str(self.html), "--seed", str(self.seed)]), 1)
        self.assertFalse(self.json.exists())

        self.seed.write_text("section\n  topology: n1\n", encoding="utf-8")
        self.assertEqual(seed_tool.main([
            "build", "--html", str(self.html), "--seed", str(self.seed),
            "--json", str(self.json)]), 0)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(seed_tool.main(["show", "--json", str(self.json)]), 0)
        self.assertIn("topology: n1", out.getvalue())
        self.assertIn("section", out.getvalue())


