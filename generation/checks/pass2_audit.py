"""PASS_2_AUDIT — the deterministic gate at the end of Pass 2.

Kept from the old draft audit, because they catch real defects:
  1. every activity control carries an answer key;
  2. no item prints its own completed answer on the page.

The only artifact check is that the result is still an HTML fragment: no shell,
page layout, looks, or inline layout styling.

Usage:
  python generation/checks/pass2_audit.py <lesson-folder>/lesson_<NN>.pass2.wip.html

Exit 0 = pass, 1 = a defect, 2 = bad invocation. Prose quality, level, and whether
an element is genuinely integrated are reading checks; this file does not pretend
to measure them.
"""

import re
import sys
from pathlib import Path

from bs4 import BeautifulSoup, Comment, NavigableString
SPEAKER = re.compile(r"^\s*[A-Z][\w'\u2019 .-]{0,24}:\s*")
OPTION_TYPES = {"radio", "checkbox", "hidden", "submit", "button"}
LAYOUT_CLASSES = {"rows", "row", "block", "qgrid", "page-container", "content-area", "itemrow", "panel", "card"}
LAYOUT_ATTRS = ("data-look", "data-span", "data-fit", "data-layout")
SHELL_TAGS = {
    "html", "head", "body", "main", "header", "footer", "nav",
    "script", "style", "link", "meta", "title", "base",
}
QUIZ_SECTION_IDS = ["quiz-a", "quiz-b"]
LAYOUT_STYLE = re.compile(
    r"(?:^|;)\s*(?:text-align|display|flex|flex-direction|justify-content|align-items|"
    r"width|min-width|max-width|height|min-height|max-height|margin|margin-left|"
    r"margin-right|border|position|float|clear)\s*:",
    re.I,
)


def answer_of(el):
    return (el.get("data-answer") or "").strip()


def as_sentence(text):
    text = text.replace("\u2019", "'")
    return " " + " ".join(re.findall(r"[a-z0-9']+", text.lower())) + " "


def norm_text(text):
    return " ".join(text.split())


def completed_sentence(stem, answer):
    """The sentence a choice item completes, or None when it is not one."""
    first = answer.split("|")[0].strip()
    if not first or ")" in first:
        return None
    body = SPEAKER.sub("", stem.split("|", 1)[0]).strip()
    filled = body.replace("___", first) if "___" in body else first
    line = as_sentence(filled)
    return line if len(line.split()) >= 4 else None


def check_answer_keys(soup):
    asked = answered = 0
    missing = []
    for el in soup.select("input, textarea.write"):
        if el.name == "input" and (el.get("type") or "text").lower() in OPTION_TYPES:
            continue
        asked += 1
        if answer_of(el):
            answered += 1
            continue
        for parent in el.parents:
            if answer_of(parent):
                answered += 1
                break
        else:
            label = el.get("name") or el.get("id") or el.get("class") or el.get("placeholder") or "input"
            missing.append(f"line {el.sourceline}: <input> {label}")
    for q in soup.select(".qitem"):
        opts = q.select("input[type=radio], input[type=checkbox]")
        if not opts:
            continue
        asked += 1
        key = (q.get("data-a") or "").strip()
        if not key:
            listen = q.select_one(".listen[data-say]")
            say = norm_text(listen.get("data-say") if listen else "").lower()
            if say and any(
                norm_text(o.parent.get_text(" ", strip=True)).lower() == say
                for o in opts if o.parent is not None
            ):
                answered += 1
            else:
                missing.append(f"line {q.sourceline}: .qitem holds options but no data-a")
        elif any(o.get("value") == key for o in opts):
            answered += 1
        else:
            missing.append(f"line {q.sourceline}: data-a=\"{key}\" names no option's value")
    return asked, answered, missing


def check_self_answers(soup):
    page_text = as_sentence(soup.get_text(" ", strip=True))
    printed = []

    for q in soup.select(".qitem[data-a]"):
        stem_el = q.select_one(".qstem")
        key = (q.get("data-a") or "").strip()
        chosen = next((o for o in q.select("input[type=radio], input[type=checkbox]")
                       if o.get("value") == key), None)
        if stem_el is None or chosen is None:
            continue
        stem = stem_el.get_text(" ", strip=True)
        for marker in stem_el.select(".qnum"):
            stem = stem.replace(marker.get_text(" ", strip=True), " ", 1)
        if "___" not in stem:
            continue
        label = chosen.parent.get_text(" ", strip=True) if chosen.parent else ""
        sentence = completed_sentence(stem, label)
        if sentence and sentence in page_text:
            printed.append(f"line {q.sourceline}: {sentence.strip()[:90]}")

    for q in soup.select(".qitem"):
        if q.select("input[type=radio], input[type=checkbox]"):
            continue
        gaps = [g for g in q.select("input, textarea.write")
                if not (g.name == "input" and (g.get("type") or "text").lower() in OPTION_TYPES)]
        if not gaps:
            continue
        answers = []
        for gap in gaps:
            value = answer_of(gap)
            if not value:
                for parent in gap.parents:
                    value = answer_of(parent)
                    if value:
                        break
            if not value:
                break
            answers.append(value.split("|")[0].strip())
        if len(answers) != len(gaps) or not all(answers):
            continue
        clone = BeautifulSoup(str(q), "html.parser")
        clone_gaps = [g for g in clone.select("input, textarea.write")
                      if not (g.name == "input" and (g.get("type") or "text").lower() in OPTION_TYPES)]
        has_blank = "___" in clone.get_text(" ", strip=True)
        for gap, text in zip(clone_gaps, answers):
            gap.replace_with(NavigableString("" if has_blank else " " + text + " "))
        for marker in clone.select(".qnum"):
            marker.decompose()
        text = clone.get_text(" ", strip=True)
        if has_blank:
            for answer in answers:
                text = text.replace("___", answer, 1)
        else:
            for gap, answer in zip(gaps, answers):
                inline = gap.parent is not None and gap.parent.name in {"p", "li", "h2", "h3", "td", "th"}
                line = as_sentence(answer)
                if not inline and len(line.split()) >= 4 and line in page_text:
                    printed.append(f"line {gap.sourceline}: {line.strip()[:90]}")
                    break
        sentence = as_sentence(text)
        if len(sentence.split()) >= 4 and sentence in page_text:
            printed.append(f"line {gaps[0].sourceline}: {sentence.strip()[:90]}")
    return list(dict.fromkeys(printed))


def check_fragment(soup):
    found = []
    for tag in sorted(SHELL_TAGS):
        for el in soup.find_all(tag):
            found.append(f"line {el.sourceline}: <{tag}> is not fragment content")
    for el in soup.find_all(True):
        bad_classes = LAYOUT_CLASSES.intersection(el.get("class") or [])
        if bad_classes:
            found.append(f"line {el.sourceline}: layout class {' '.join(sorted(bad_classes))}")
        for attr in LAYOUT_ATTRS:
            if not el.has_attr(attr):
                continue
            if (attr == "data-fit" and el.name == "table"
                    and "chart" in (el.get("class") or [])
                    and el.get("data-fit") == "content"):
                continue
            found.append(f"line {el.sourceline}: {attr} is a Pass-3 concern")
        style = el.get("style")
        if style and LAYOUT_STYLE.search(style):
            found.append(f"line {el.sourceline}: inline layout style")
    return found


def _next_element_sibling(el):
    node = el.next_sibling
    while node is not None and isinstance(node, NavigableString) and (
        isinstance(node, Comment) or not str(node).strip()
    ):
        node = node.next_sibling
    return node


def check_quiz_sections(soup):
    """The only Pass-2 sections are quiz-a then quiz-b, in that order, with Quiz B marked."""
    problems = []
    sections = soup.find_all("section")
    ids = [section.get("id") for section in sections]
    if ids != QUIZ_SECTION_IDS:
        problems.append(f"expected section ids {QUIZ_SECTION_IDS} in order; found {ids}")
    elif _next_element_sibling(sections[0]) is not sections[1]:
        problems.append("quiz-b must immediately follow quiz-a")

    for section in sections:
        if section.find_parent("section") is not None:
            problems.append(f"line {section.sourceline}: nested section is not lesson content")
        extra = set(section.attrs) - {"id", "data-quiz-b"}
        if extra:
            problems.append(f"line {section.sourceline}: section has non-quiz attributes {sorted(extra)}")
        sid = section.get("id")
        if sid not in QUIZ_SECTION_IDS:
            continue
        headings = section.find_all("h2", recursive=False)
        if len(headings) != 1:
            problems.append(f"line {section.sourceline}: {sid} must have exactly one direct h2")
            heading = None
        else:
            heading = headings[0]
        if sid == "quiz-b":
            if heading is not None and not heading.has_attr("data-quiz-b"):
                problems.append("quiz-b h2 is missing data-quiz-b")
            for atom in section.select("[data-atom], [data-lid]"):
                if not atom.has_attr("data-quiz-b"):
                    problems.append(f"line {atom.sourceline}: atom inside quiz-b is missing data-quiz-b")
        elif section.has_attr("data-quiz-b") or section.select("[data-quiz-b]"):
            problems.append("quiz-a must not carry data-quiz-b")
        if section.has_attr("hidden") or section.select("[hidden]"):
            problems.append(f"{sid} must not use the hidden attribute")

    headings = soup.find_all("h2")
    if len(headings) > 6:
        problems.append(f"{len(headings)} h2 sections exceed four teaching sections plus two quiz sections")
    if ids == QUIZ_SECTION_IDS:
        quiz_headings = [sections[0].find("h2"), sections[1].find("h2")]
        if len(headings) >= 2 and (headings[-2] is not quiz_headings[0] or headings[-1] is not quiz_headings[1]):
            problems.append("quiz-a and quiz-b must be the final two h2 sections")
    return list(dict.fromkeys(problems))


def audit(html_path):
    html_path = Path(html_path)
    if not html_path.exists():
        print(f"FAIL: no such file: {html_path}")
        return False

    soup = BeautifulSoup(html_path.read_text(encoding="utf-8"), "html.parser")
    layout = check_fragment(soup)
    quiz = check_quiz_sections(soup)

    for comment in soup.find_all(string=lambda t: isinstance(t, Comment)):
        comment.extract()
    for el in soup.select("script, style, head, nav, footer"):
        el.decompose()
    for rt in soup.find_all("rt"):
        rt.decompose()

    asked, answered, missing_keys = check_answer_keys(soup)
    printed = check_self_answers(soup)

    print(f"=== PASS 2 AUDIT: {html_path} ===")
    print(f"Questions with an answer: {answered} / {asked}")
    print(f"Items printing their own answer: {len(printed)}")
    print(f"Shell/layout constructs: {len(layout)}")
    print(f"Quiz structure defects: {len(quiz)}")

    sections = [
        ("answer keys", missing_keys),
        ("self-answering items", printed),
        ("shell/layout constructs", layout),
        ("quiz structure", quiz),
    ]
    failed = False
    for title, items in sections:
        if not items:
            continue
        failed = True
        print(f"FAIL: {len(items)} {title}:")
        for item in items[:10]:
            print(f"  {item}")
        if len(items) > 10:
            print(f"  … and {len(items) - 10} more")
    if failed:
        return False
    print("PASS: answer keys, self-answer, and fragment markup verified.")
    return True


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print("Usage: python generation/checks/pass2_audit.py <lesson-folder>/lesson_<NN>.pass2.wip.html")
        return 2
    files = []
    for arg in argv:
        if arg.startswith("--"):
            print(f"unknown option: {arg}")
            return 2
        files.append(arg)
    if len(files) != 1:
        print("Usage: python generation/checks/pass2_audit.py <lesson-folder>/lesson_<NN>.pass2.wip.html")
        return 2
    return 0 if audit(files[0]) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))