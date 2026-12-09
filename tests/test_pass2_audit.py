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


if __name__ == "__main__":
    unittest.main()
