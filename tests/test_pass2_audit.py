import sys
import unittest
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "generation" / "checks"))

import pass2_audit


OPTION_BLANK_ITEM = (
    '<div class="qitem" data-a="a">'
    '<div class="qstem"><span class="qnum">1.</span> The ___ is blue.</div>'
    '<label class="opt"><input type="radio" name="q01" value="a"> sky</label>'
    '<label class="opt"><input type="radio" name="q01" value="b"> green</label>'
    '</div>'
)

SHORT_OPTION_BLANK_ITEM = (
    '<div class="qitem" data-a="a">'
    '<div class="qstem"><span class="qnum">1.</span> It is ___.</div>'
    '<label class="opt"><input type="radio" name="q01" value="a"> red</label>'
    '<label class="opt"><input type="radio" name="q01" value="b"> blue</label>'
    '</div>'
)


def self_answers(html):
    return pass2_audit.check_self_answers(BeautifulSoup(html, "html.parser"))


class OptionBlankSelfAnswerTests(unittest.TestCase):
    def test_completed_sentence_is_reconstructed(self):
        self.assertEqual(
            pass2_audit.completed_sentence("The ___ is blue.", "sky"),
            " the sky is blue ")

    def test_printed_completed_answer_is_flagged(self):
        html = "<p>The sky is blue.</p>" + OPTION_BLANK_ITEM
        self.assertEqual(len(self_answers(html)), 1)

    def test_unprinted_completed_answer_passes(self):
        html = "<p>Choose the best option.</p>" + OPTION_BLANK_ITEM
        self.assertEqual(self_answers(html), [])

    def test_short_completion_is_ignored(self):
        self.assertIsNone(pass2_audit.completed_sentence("It is ___.", "red"))
        html = "<p>It is red.</p>" + SHORT_OPTION_BLANK_ITEM
        self.assertEqual(self_answers(html), [])


QUIZ_A = '<section id="quiz-a"><h2>Quiz A</h2><div class="qitem" data-atom><input class="gap" data-answer="went"></div></section>'
QUIZ_B = '<section id="quiz-b"><h2 data-quiz-b>Quiz B</h2><div class="qitem" data-atom data-quiz-b><input class="gap" data-answer="gone"></div></section>'


def quiz_soup(html):
    return BeautifulSoup(html, "html.parser")


class QuizSectionTests(unittest.TestCase):
    def test_valid_pair_has_no_defects(self):
        self.assertEqual(pass2_audit.check_quiz_sections(quiz_soup(QUIZ_A + QUIZ_B)), [])
        self.assertEqual(pass2_audit.check_fragment(quiz_soup(QUIZ_A + QUIZ_B)), [])

    def test_non_quiz_section_is_rejected(self):
        html = QUIZ_A + QUIZ_B + '<section id="other"><h2>Other</h2></section>'
        self.assertTrue(any("section ids" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_order_is_enforced(self):
        self.assertTrue(any("in order" in item for item in pass2_audit.check_quiz_sections(quiz_soup(QUIZ_B + QUIZ_A))))

    def test_quiz_b_heading_marker_is_required(self):
        html = QUIZ_A + QUIZ_B.replace('<h2 data-quiz-b>', '<h2>')
        self.assertTrue(any("h2 is missing" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_quiz_b_atom_marker_is_required(self):
        html = QUIZ_A + QUIZ_B.replace('data-atom data-quiz-b', 'data-atom')
        self.assertTrue(any("atom inside quiz-b" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_quiz_b_data_lid_atom_marker_is_required(self):
        html = QUIZ_A + QUIZ_B.replace('data-atom data-quiz-b', 'data-lid="n2"')
        self.assertTrue(any("atom inside quiz-b" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_quiz_b_data_lid_atom_with_marker_is_valid(self):
        html = QUIZ_A + QUIZ_B.replace('data-atom data-quiz-b', 'data-lid="n2" data-quiz-b')
        self.assertEqual(pass2_audit.check_quiz_sections(quiz_soup(html)), [])

    def test_chart_content_fit_is_allowed(self):
        html = QUIZ_A + QUIZ_B + '<table class="chart" data-fit="content"><tr><td>x</td></tr></table>'
        self.assertEqual(pass2_audit.check_fragment(quiz_soup(html)), [])

    def test_other_data_fit_is_rejected(self):
        html = QUIZ_A + QUIZ_B + '<div data-fit="content"></div>'
        self.assertTrue(any("data-fit" in item for item in pass2_audit.check_fragment(quiz_soup(html))))

    def test_quiz_a_marker_is_rejected(self):
        html = QUIZ_A.replace('<section id="quiz-a">', '<section id="quiz-a" data-quiz-b>') + QUIZ_B
        self.assertTrue(any("quiz-a must not" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_h2_budget_is_four_teaching_plus_two_quiz(self):
        html = '<h2>T1</h2><h2>T2</h2><h2>T3</h2><h2>T4</h2><h2>T5</h2>' + QUIZ_A + QUIZ_B
        self.assertTrue(any("exceed" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))


class ListenKeyTests(unittest.TestCase):
    def test_listen_text_can_name_the_correct_option(self):
        html = ('<div class="qitem"><button class="listen" data-say="Hello">▶</button>'
                '<div class="qopts"><label><input type="radio" name="q" value="a">Hello</label>'
                '<label><input type="radio" name="q" value="b">Goodbye</label></div></div>')
        asked, answered, missing = pass2_audit.check_answer_keys(quiz_soup(html))
        self.assertEqual((asked, answered, missing), (1, 1, []))

    def test_listen_text_must_match_an_option(self):
        html = ('<div class="qitem"><button class="listen" data-say="Hello">▶</button>'
                '<div class="qopts"><label><input type="radio" name="q" value="a">Hi</label>'
                '<label><input type="radio" name="q" value="b">Goodbye</label></div></div>')
        asked, answered, missing = pass2_audit.check_answer_keys(quiz_soup(html))
        self.assertEqual(answered, 0)
        self.assertEqual(len(missing), 1)


if __name__ == "__main__":
    unittest.main()
