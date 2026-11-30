"""Deterministic page audit: directives, English headings, English prose ratio, and an item
that prints its own answer.

The page marks its own languages: a run of Portuguese text sits in
`<span lang="pt">`, and every word outside such a run is English. The audit
never guesses which language a sentence is, so a Portuguese sentence is never
counted as English and an English one is never mistaken for Portuguese.

Pronunciation notation lives in `lang="pt"` spans too (PRONPARSE.md returns
those spans). A key is markup, not prose: it carries greyed letters
(`class="pr-g"`), with or without spaces — a key for a phrase holds both
(`Gra<span class="pr-g">b</span> thə ba<span class="pr-g">ll</span>`). `·` is
also used as a gloss separator in Portuguese prose, so it counts as notation
only in a run with no whitespace. Notation is dropped from both counts.
"""

import json
import re
import sys
from bs4 import BeautifulSoup, Comment, NavigableString

EN_MARKERS = {
    "the", "is", "are", "was", "were", "this", "that", "for", "with",
    "when", "you", "we", "it", "to", "in", "on", "have", "has", "do", "does",
    "did", "if", "and", "or", "but", "not", "never", "always", "before", "after",
    "how", "what", "why", "where", "both", "only", "same", "other", "another"
}

PROSE_TAGS = ["p", "li", "h2", "h3"]
WORD = re.compile(r"\b\w+\b")

# A turn names its speaker (`Nina: …`) and an item may be numbered (`Q3: …`). Neither is part
# of the sentence, so both come off before the sentence is compared with the page.
SPEAKER = re.compile(r"^\s*[A-Z][\w'\u2019 .-]{0,24}:\s*")
# Directives for activities were retired: an activity is a block the author writes, and a draft that
# still carries one of these has no item markup in it at all — every check below would read zero.
RETIRED = re.compile(r"<!--\s*(TRAIN_HERE|QUIZ_HERE|DIALOG_HERE)")


def get_min_en_ratio(lesson_num: int) -> float:
    if lesson_num == 1:
        return 0.0
    elif lesson_num <= 7:
        return 0.04
    elif lesson_num <= 14:
        return 0.10
    elif lesson_num <= 22:
        return 0.16
    elif lesson_num <= 32:
        return 0.35
    elif lesson_num <= 40:
        return 0.60
    else:
        return 0.80


def is_english_clause(text: str) -> bool:
    tokens = re.findall(r"\b[a-zA-Z]+\b", text.lower())
    return len(tokens) >= 2 and any(t in EN_MARKERS for t in tokens)


def marked_pt(node) -> bool:
    return str(node.get("lang") or "").lower().startswith("pt")


def outermost_pt(el):
    """The block's `lang="pt"` elements, outermost only: a nested one is part of its parent."""

    found = []
    for node in el.find_all(attrs={"lang": True}):
        if not marked_pt(node):
            continue
        nested = False
        for ancestor in node.parents:
            if ancestor is el:
                break
            if hasattr(ancestor, "get") and marked_pt(ancestor):
                nested = True
                break
        if not nested:
            found.append(node)
    return found


def is_notation(node) -> bool:
    """A pronunciation key, not prose.

    A key shows what is dropped, so it carries greyed letters — that is the reliable mark and
    a key for a phrase may hold spaces. Bare syllable breaks are the only other thing a key
    adds, and `·` is also used as a gloss separator inside Portuguese prose, so a `·` marks
    notation only where the whole run is one word.
    """

    text = node.get_text("", strip=False)
    if node.select(".pr-g"):
        return True
    return "\u00b7" in text and not any(ch.isspace() for ch in text)


def block_counts(el):
    """(all words, Portuguese words) in one block, notation already removed."""

    total = len(WORD.findall(el.get_text(" ", strip=True)))
    portuguese = sum(
        len(WORD.findall(node.get_text(" ", strip=True))) for node in outermost_pt(el)
    )
    return total, portuguese


def english_only(el) -> str:
    """The block's text with its Portuguese runs blanked - what the heading test reads."""

    text = el.get_text(" ", strip=True)
    for node in outermost_pt(el):
        run = node.get_text(" ", strip=True)
        if run:
            text = text.replace(run, " ", 1)
    return text


def as_sentence(text: str) -> str:
    """Lowercased, punctuation-free, space-padded: nothing but the words, for a substring test."""

    text = text.replace("\u2019", "'")
    return " " + " ".join(re.findall(r"[a-z0-9']+", text.lower())) + " "


def completed_sentence(stem: str, answer: str):
    """The sentence the student ends up with, or None when the item is not a sentence.

    An item is a sentence when its stem carries the gap (`___`) or its answer is a whole
    sentence - a translation item answers with one. Options (`a) This`) answer nothing.
    """

    first = answer.split("|")[0].strip()
    if not first or ")" in first:
        return None
    body = SPEAKER.sub("", stem.split("|", 1)[0]).strip()
    filled = body.replace("___", first) if "___" in body else first
    line = as_sentence(filled)
    return line if len(line.split()) >= 4 else None


def audit_html_lesson(html_path: str, ledger_path: str, override_lesson_num: int = None):
    with open(ledger_path, "r", encoding="utf-8") as f:
        ledger = json.load(f)

    with open(html_path, "r", encoding="utf-8") as f:
        raw_html = f.read()

    lesson_num = override_lesson_num if override_lesson_num is not None else ledger["current_lesson"]
    music_count = len(re.findall(r"<!--\s*MUSIC_HERE", raw_html))
    retired = RETIRED.findall(raw_html)

    soup = BeautifulSoup(raw_html, "html.parser")

    for comment in soup.find_all(string=lambda text: isinstance(text, Comment)):
        comment.extract()
    for el in soup.select("script, style, head, nav, footer"):
        el.decompose()
    for rt in soup.find_all("rt"):
        rt.decompose()

    # Notation: a `lang="pt"` run that is a key, never a phrase — it carries greyed letters
    # or a `·` syllable break. A Portuguese word carries neither, whatever its length.
    for node in soup.find_all(attrs={"lang": True}):
        if marked_pt(node) and is_notation(node):
            node.decompose()

    blocks = soup.find_all(PROSE_TAGS)
    headings = soup.find_all(["h2", "h3"])
    en_headings = [el for el in headings if is_english_clause(english_only(el))]
    pt_headings = [el for el in headings if el not in en_headings]

    total_prose_words = 0
    pt_word_count = 0
    en_word_count = 0
    tacked_on_blocks = 0
    heaviest = []         # the paragraphs carrying the most Portuguese, worst first

    for el in blocks:
        total, portuguese = block_counts(el)
        english = max(total - portuguese, 0)
        total_prose_words += total
        pt_word_count += portuguese
        en_word_count += english
        if el.name == "p" and lesson_num <= 22 and total >= 25 and english / total > 0.85:
            tacked_on_blocks += 1
        if el.name == "p" and portuguese >= 6:
            heaviest.append((portuguese, getattr(el, "sourceline", 0), el.get_text(" ", strip=True)[:80]))
    heaviest.sort(reverse=True)

    full_prose = " ".join(el.get_text(" ", strip=True) for el in blocks).lower()
    en_ratio = (en_word_count / total_prose_words) if total_prose_words > 0 else 0.0
    min_ratio = get_min_en_ratio(lesson_num)

    # Every question carries its answer. A gap or a written field is answered by its `data-answer`; a
    # choice item by `data-a` on its `.qitem`, naming the right option's `value`. Both are read from
    # the file, never inferred from a class name or a handler.
    asked = 0
    answered = 0
    missing = []          # what is unanswered, by line, so the fix needs no search
    for el in soup.select("input, textarea.write"):
        if (el.get("type") or "text").lower() in ("radio", "checkbox", "hidden", "submit", "button"):
            continue  # an option is not a question: its group carries the answer
        asked += 1
        if (el.get("data-answer") or "").strip():
            answered += 1
        else:
            for parent in el.parents:
                if (parent.get("data-answer") or "").strip():
                    answered += 1
                    break
            else:
                label = el.get("name") or el.get("id") or el.get("class") or el.get("placeholder") or "input"
                missing.append(f"line {el.sourceline}: <input> {label}")
    # A `.qitem` whose answer is a choice: `data-a` names the right input's `value`. A `.qitem` holding
    # a gap is answered by that input's `data-answer`, and the input loop above already counted it.
    for q in soup.select(".qitem"):
        opts = q.select("input[type=radio], input[type=checkbox]")
        if not opts:
            continue
        asked += 1
        key = (q.get("data-a") or "").strip()
        if not key:
            missing.append(f"line {q.sourceline}: .qitem holds options but no data-a")
        elif any(o.get("value") == key for o in opts):
            answered += 1
        else:
            missing.append(f"line {q.sourceline}: .qitem data-a=\"{key}\" names no option's value")

    # AN ITEM NEVER PRINTS ITS OWN ANSWER. The sentence an item completes is searched in the page's
    # own text: if the student can read it while he answers, the item tests copying, not the form.
    # Both shapes an item takes are read: a choice whose stem carries the gap, and a typed gap.
    page_text = as_sentence(soup.get_text(" ", strip=True))
    printed = []          # items whose sentence already stands on the page, by line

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
            continue      # a choice item whose stem is not a sentence to complete
        label = chosen.parent.get_text(" ", strip=True) if chosen.parent else ""
        sentence = completed_sentence(stem, label)
        if sentence and sentence in page_text:
            printed.append(f"line {q.sourceline}: {sentence.strip()[:90]}")

    seen_parents = set()
    for el in soup.find_all("input"):
        parent = el.parent
        if parent is None or id(parent) in seen_parents:
            continue
        gaps = parent.find_all("input")
        answers = [(g.get("data-answer") or "").split("|")[0].strip() for g in gaps]
        if not gaps or not all(answers):
            continue
        seen_parents.add(id(parent))
        gap_line = gaps[0].sourceline
        for gap, text in zip(gaps, answers):
            gap.replace_with(NavigableString(" " + text + " "))
        for marker in parent.select(".qnum"):
            marker.decompose()   # the item's number is a marker, not part of its sentence
        sentence = as_sentence(parent.get_text(" ", strip=True))
        if len(sentence.split()) >= 4 and sentence in page_text:
            printed.append(f"line {gap_line}: {sentence.strip()[:90]}")

    print(f"=== AUDIT REPORT: Lesson {lesson_num} ({ledger['track']}) ===")
    print(f"Questions with an answer: {answered} / {asked}")
    print(f"MUSIC_HERE blocks: {music_count}")
    print(f"Headings in English: {len(en_headings)} / {len(headings)}")
    print(f"English words: {en_word_count} / {total_prose_words} ({en_ratio:.1%})")
    print(f"Portuguese words: {pt_word_count}")
    print(f"Minimum English ratio required for Lesson {lesson_num}: {min_ratio:.0%}")
    print(f"Items printing their own answer: {len(printed)}")

    failed = False

    if ("🎧" in raw_html or "música" in full_prose or "faixa" in full_prose) and music_count == 0:
        print("FAIL: Lesson references a song/music in prose without a <!-- MUSIC_HERE --> directive block.")
        failed = True

    if retired:
        print(
            f"FAIL: {len(retired)} retired directive(s) — {', '.join(sorted(set(retired)))}. An activity, "
            "a quiz and a dialog are blocks written into the page; only the map, the song and the clip "
            "are directives. Run `node qa/spec.mjs` and write the block."
        )
        failed = True

    if lesson_num == 1 and en_word_count > 0:
        print(
            f"NOTE: Lesson 1 carries {en_word_count} English word(s). The explanation stays in "
            "Portuguese; an English example sentence is content, not explanation."
        )

    if lesson_num >= 8 and len(headings) > 0 and len(en_headings) < max(1, len(headings) // 2):
        print(
            f"FAIL: At Lesson {lesson_num}, at least half of <h2>/<h3> headings must be in English "
            f"(currently {len(en_headings)}/{len(headings)}). Write complete, natural English headings using unlocked_lemmas + cognates."
        )
        for h in pt_headings[:8]:
            print(f"  line {getattr(h, 'sourceline', 0)}: <{h.name}> {h.get_text(' ', strip=True)[:80]}")
        if len(pt_headings) > 8:
            print(f"  … and {len(pt_headings) - 8} more")
        failed = True

    if tacked_on_blocks > 0:
        print(
            f"NOTE: {tacked_on_blocks} long English-heavy <p> block(s). Prefer converting "
            "Portuguese sentences IN PLACE over appending an English block at a section end."
        )

    if lesson_num > 1 and en_ratio < min_ratio:
        short = max(0, int(min_ratio * pt_word_count / (1 - min_ratio)) - en_word_count + 1)
        print(
            f"FAIL: English prose ratio ({en_ratio:.1%}) is below the {min_ratio:.0%} minimum for Lesson {lesson_num}. "
            f"{short} more English word(s) are needed, or that many Portuguese ones less. "
            "Replace existing Portuguese rule sentences IN PLACE with sensible, complete English sentences."
        )
        for words, line, text in heaviest[:5]:
            print(f"  line {line}: {words} Portuguese word(s) — {text}")
        failed = True

    if asked > answered:
        print(
            f"FAIL: {asked - answered} of {asked} question(s) carry no answer. A gap or written field needs "
            "its `data-answer`; a choice item needs `data-a` on its `.qitem`."
        )
        for m in missing[:10]:
            print(f"  {m}")
        if len(missing) > 10:
            print(f"  … and {len(missing) - 10} more")
        failed = True

    if printed:
        print(
            f"FAIL: {len(printed)} item(s) print their own answer on the page — the student reads it "
            "while answering. An item may reuse a word or a form, never a sentence the lesson printed."
        )
        for item in printed[:10]:
            print(f"  {item}")
        if len(printed) > 10:
            print(f"  … and {len(printed) - 10} more")
        failed = True

    if failed:
        sys.exit(1)
    else:
        print("PASS: the bilingual ratio and every question's answer verified.")


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) < 2:
        print("Usage: python scripts/audit_draft.py <lesson.html> <track_ledger.json> [override_lesson_num]")
        sys.exit(1)
    html_file = args[0]
    ledger_file = args[1]
    override = int(args[2]) if len(args) >= 3 else None
    audit_html_lesson(html_file, ledger_file, override)
