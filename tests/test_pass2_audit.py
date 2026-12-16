import sys
import unittest
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "generation" / "checks"))

import pass2_audit


OPTION_BLANK_ITEM = (
    '<div data-group="g1">'
    '<p>The ___ is blue.</p>'
    '<div class="qopts">'
    '<label><input type="radio" data-correct><span>sky</span></label>'
    '<label><input type="radio"><span>green</span></label>'
    '</div>'
    '</div>'
)

SHORT_OPTION_BLANK_ITEM = (
    '<div data-group="g2">'
    '<p>It is ___.</p>'
    '<div class="qopts">'
    '<label><input type="radio" data-correct><span>red</span></label>'
    '<label><input type="radio"><span>blue</span></label>'
    '</div>'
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


QUIZ_A = '<section id="quiz-a"><h2>Quiz A</h2><div><input data-answer="went"></div></section>'
QUIZ_B = '<section id="quiz-b" data-quiz-b><h2>Quiz B</h2><div><input data-answer="gone"></div></section>'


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

    def test_quiz_b_section_marker_is_required(self):
        html = QUIZ_A + QUIZ_B.replace('<section id="quiz-b" data-quiz-b>', '<section id="quiz-b">')
        self.assertTrue(any("quiz-b section is missing" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_chart_content_fit_is_rejected(self):
        html = QUIZ_A + QUIZ_B + '<table class="chart" data-fit="content"><tr><td>x</td></tr></table>'
        self.assertTrue(any("data-fit is a Pass-3 concern" in item for item in pass2_audit.check_fragment(quiz_soup(html))))

    def test_other_data_fit_is_rejected(self):
        html = QUIZ_A + QUIZ_B + '<div data-fit="content"></div>'
        self.assertTrue(any("data-fit" in item for item in pass2_audit.check_fragment(quiz_soup(html))))

    def test_quiz_a_marker_is_rejected(self):
        html = QUIZ_A.replace('<section id="quiz-a">', '<section id="quiz-a" data-quiz-b>') + QUIZ_B
        self.assertTrue(any("quiz-a must not" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))

    def test_h2_budget_is_four_teaching_plus_two_quiz(self):
        html = '<h2>T1</h2><h2>T2</h2><h2>T3</h2><h2>T4</h2><h2>T5</h2>' + QUIZ_A + QUIZ_B
        self.assertTrue(any("exceed" in item for item in pass2_audit.check_quiz_sections(quiz_soup(html))))


class ChoiceKeyTests(unittest.TestCase):
    def test_marked_option_satisfies_the_key(self):
        html = ('<div data-group="g1"><p>Greeting</p>'
                '<div class="qopts"><label><input type="radio" data-correct><span>Hello</span></label>'
                '<label><input type="radio"><span>Goodbye</span></label></div></div>')
        asked, answered, missing = pass2_audit.check_answer_keys(quiz_soup(html))
        self.assertEqual((asked, answered, missing), (1, 1, []))

    def test_group_without_marked_option_is_missing(self):
        html = ('<div data-group="g1"><p>Greeting</p>'
                '<div class="qopts"><label><input type="radio"><span>Hi</span></label>'
                '<label><input type="radio"><span>Goodbye</span></label></div></div>')
        asked, answered, missing = pass2_audit.check_answer_keys(quiz_soup(html))
        self.assertEqual(answered, 0)
        self.assertEqual(len(missing), 1)

    def test_radio_group_with_two_marks_is_missing(self):
        html = ('<div data-group="g1"><p>Greeting</p>'
                '<div class="qopts"><label><input type="radio" data-correct><span>Hi</span></label>'
                '<label><input type="radio" data-correct><span>Goodbye</span></label></div></div>')
        asked, answered, missing = pass2_audit.check_answer_keys(quiz_soup(html))
        self.assertEqual(answered, 0)
        self.assertEqual(len(missing), 1)


if __name__ == "__main__":
    unittest.main()
