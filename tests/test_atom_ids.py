import contextlib
import io
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "generation"))
sys.path.insert(0, str(ROOT / "generation" / "checks"))

import atom_ids as id_tool
import complete_pass2


def assign(source):
    updated, inventory, errors = id_tool.analyze_ids(source, write=True)
    if errors:
        raise AssertionError("; ".join(str(e) for e in errors))
    return updated, inventory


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
        again, _, errors = id_tool.analyze_ids(updated, write=True)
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
        _, _, errors = id_tool.analyze_ids(source, write=True)
        self.assertTrue(any("nested" in str(e) for e in errors), [str(e) for e in errors])

    def test_unmarked_text_and_embedded_content_are_rejected(self):
        source = '<h2>One</h2><p data-atom>Marked</p><p>Loose</p><img src="x.png">'
        _, _, errors = id_tool.analyze_ids(source, write=True)
        messages = [str(e) for e in errors]
        self.assertTrue(any("unmarked text" in m for m in messages), messages)
        self.assertTrue(any("<img> is outside an atom" in m for m in messages), messages)

    def test_timeline_is_one_atom(self):
        source = ('<ol class="seq" data-mode="timeline" data-atom>'
                  '<li><span class="at">2020</span><p>Event</p></li>'
                  '<li><span class="at">2021</span><p>Next</p></li></ol>')
        updated, inventory, errors = id_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(len(inventory["atoms"]), 1)
        self.assertIn('data-lid="n1"', updated)
        self.assertNotIn('<li data-lid', updated)

    def test_comic_wrapper_is_one_atom(self):
        source = ('<div data-atom><svg viewBox="0 0 10 10"><text>A</text></svg>'
                  '<svg viewBox="0 0 10 10"><text>B</text></svg></div>')
        updated, inventory, errors = id_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(len(inventory["atoms"]), 1)
        self.assertIn('<div data-lid="n1">', updated)

    def test_game_wrapper_is_one_atom(self):
        source = ('<div class="game" data-atom><p class="game-how">How</p>'
                  '<div class="game-list"><div class="qitem" data-a="a"><p class="qstem">Q</p>'
                  '<input class="gap" data-answer="x"></div></div>'
                  '<button class="game-start">Play</button></div>')
        updated, inventory, errors = id_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertEqual(len(inventory["atoms"]), 1)
        self.assertIn('<div class="game" data-lid="n1">', updated)

    def test_game_qitem_atom_leaves_controls_outside(self):
        source = ('<div class="game"><p class="game-how">How</p>'
                  '<div class="game-list"><div class="qitem" data-atom data-a="a"><p class="qstem">Q</p>'
                  '<input class="gap" data-answer="x"></div></div>'
                  '<button class="game-start">Play</button></div>')
        _, _, errors = id_tool.analyze_ids(source, write=True)
        messages = [str(error) for error in errors]
        self.assertTrue(any('unmarked text' in message for message in messages), messages)
        self.assertTrue(any('outside an atom' in message for message in messages), messages)

    def test_h1_and_h2_headings_do_not_need_atoms(self):
        source = '<h1>Title</h1><h2>Heading</h2><p data-atom>Content</p>'
        updated, _, errors = id_tool.analyze_ids(source, write=True)
        self.assertEqual(errors, [])
        self.assertIn('data-lid="n1"', updated)

    def test_h3_is_structural_and_cannot_be_an_atom(self):
        source = '<h2>One</h2><h3>Block</h3><p data-atom>Content</p>'
        updated, inventory = assign(source)
        self.assertIn('<h3>Block</h3>', updated)
        self.assertEqual([a.assigned_id for a in inventory["atoms"]], ["n1"])

        _, _, errors = id_tool.analyze_ids(
            '<h2>One</h2><h3 data-atom>Block</h3><p data-atom>Content</p>',
            write=True)
        messages = [str(error) for error in errors]
        self.assertTrue(
            any("structural heading" in message for message in messages), messages)


class CompletionTests(unittest.TestCase):
    def setUp(self):
        self.track_dir = Path(tempfile.mkdtemp(prefix="atom-id-test-", dir=ROOT / "tracks"))
        self.addCleanup(shutil.rmtree, self.track_dir, True)
        (self.track_dir / "roadmap.md").write_text("# test track\n", encoding="utf-8")
        self.lessons = self.track_dir / "lessons"
        self.lessons.mkdir()
        self.paths = complete_pass2.lesson_paths(self.track_dir.name, 1)
        self.paths["pass1"].write_text("<h1>Lesson</h1>", encoding="utf-8")
        self.fragment = (
            '<h1>Lesson</h1><h2>One</h2><p data-atom>Alpha</p>'
            '<section id="quiz-a"><h2>Quiz A</h2>'
            '<div class="qitem" data-atom><input class="gap" data-answer="x"></div></section>'
            '<section id="quiz-b"><h2 data-quiz-b>Quiz B</h2>'
            '<div class="qitem" data-atom data-quiz-b><input class="gap" data-answer="y"></div></section>')
        assigned, _, errors = id_tool.analyze_ids(self.fragment, write=True)
        self.assertEqual(errors, [])
        self.paths["pass2_wip"].write_text(assigned, encoding="utf-8")
        self.words = self.lessons / "lesson_01.pass2.words.json"
        self.words.write_text("[]", encoding="utf-8")

    def test_complete_promotes_html_only(self):
        rc = complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)])
        self.assertEqual(rc, 0)
        self.assertTrue(self.paths["pass2"].exists())
        self.assertFalse(self.paths["pass2_wip"].exists())
        self.assertFalse(self.words.exists())
        self.assertIn("data-lid", self.paths["pass2"].read_text(encoding="utf-8"))
        self.assertFalse((self.lessons / "lesson_01.pass2.layout").exists())
        self.assertFalse((self.lessons / "lesson_01.pass2.layout.json").exists())

    def test_already_complete_needs_only_the_html(self):
        self.assertEqual(complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)]), 0)
        self.assertEqual(complete_pass2.main([self.track_dir.name, "1"]), 0)

    def test_unassigned_markers_block_promotion(self):
        self.paths["pass2_wip"].write_text(self.fragment, encoding="utf-8")
        self.assertEqual(complete_pass2.main(
            [self.track_dir.name, "1", "--words-file", str(self.words)]), 1)
        self.assertTrue(self.paths["pass2_wip"].exists())
        self.assertFalse(self.paths["pass2"].exists())
        self.assertFalse((self.track_dir / "track_ledger.json").exists())


class CommandTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="atom-id-cli-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.html = self.tmp / "lesson_01.pass2.wip.html"
        self.html.write_bytes(
            b"\xef\xbb\xbf<h2>One</h2>\r\n<p data-atom>Alpha</p>\r\n")

    def test_ids_check_refuses_pending_markers_without_writing(self):
        before = self.html.read_bytes()
        self.assertEqual(id_tool.main(["ids", "--check", str(self.html)]), 1)
        self.assertEqual(self.html.read_bytes(), before)

    def test_ids_assigns_and_preserves_bom_and_line_endings(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(id_tool.main(["ids", str(self.html)]), 0)
        raw = self.html.read_bytes()
        self.assertTrue(raw.startswith(b"\xef\xbb\xbf"))
        self.assertIn(b"\r\n", raw)
        self.assertIn(b'data-lid="n1"', raw)
        self.assertNotIn(b"data-atom", raw)
        self.assertIn("n1\tAlpha", out.getvalue())
        self.assertEqual(id_tool.main(["ids", "--check", str(self.html)]), 0)
        self.assertEqual(self.html.read_bytes(), raw)


if __name__ == "__main__":
    unittest.main()
