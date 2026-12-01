import json
import re
import sys

from bs4 import BeautifulSoup, Comment
import spacy

sys.path.insert(0, "scripts")
import audit_draft as a

raw = open(sys.argv[1], encoding="utf-8").read()
L = json.load(open("kids/track_ledger.json", encoding="utf-8"))
u = set(w.lower() for w in L["unlocked_lemmas"]) | a.PT_COGNATES
nlp = spacy.load("en_core_web_sm")
s = BeautifulSoup(raw, "html.parser")
for c in s.find_all(string=lambda t: isinstance(t, Comment)):
    c.extract()
for e in s.select("script,style,head,nav,footer"):
    e.decompose()

for el in s.find_all(["p", "li", "h2", "h3"]):
    block = el.get_text(" ", strip=True)
    cleaned = re.sub(r'"[^"]*"|\'[^\']*\'', "", block)
    clause_source = a.strip_phonetic_keys(cleaned)
    clause_source = re.sub(r"\[[^\]]*\]", "", clause_source)
    for clause in re.split(r"[.,;!?—–\-]+", clause_source):
        tokens = re.findall(r"\b[a-zA-Z]+\b", clause.lower())
        if len(tokens) >= 2 and any(t in a.EN_MARKERS for t in tokens):
            doc = nlp(" ".join(tokens))
            bad = [t.text for t in doc if t.lemma_ not in u and t.text not in u]
            print("CLAUSE:", clause.strip()[:80])
            print("   OOV:", bad)
