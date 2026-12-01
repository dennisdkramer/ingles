import json,re
from bs4 import BeautifulSoup, Comment
import spacy
nlp=spacy.load("en_core_web_sm")
PT={"normal","idea","example","situation","music","important","different","difference","action","verb","future","present","past","simple","negative","positive","real","possible","direct","exact","form","use","auxiliary","regular","irregular","phrase","sentence","accent","rhythm","context","formal","informal","adjective","noun","order","position","color","material","origin","age","opinion","size","plural","singular","result","group","superlative","preposition","rule","exception","question","answer","part","type","base","basic","list","object","subject","structure","sound","word","syllable","fast","slow","meaning","way","speak","say","hear","change","link","how","why","what","when","where","out","into","from","about","like","just","also","only","same","both","other","another","before","after","never","always","it"}
M={"the","is","are","was","were","this","that","for","with","when","you","we","it","to","in","on","have","has","do","does","did","if","and","or","but","not","never","always","before","after","how","what","why","where","both","only","same","other","another"}
led=json.load(open("kids/track_ledger.json",encoding="utf-8"))
un=set(w.lower() for w in led["unlocked_lemmas"])|PT
raw=open("kids/lessons/lesson_13.html",encoding="utf-8").read()
soup=BeautifulSoup(raw,"html.parser")
for c in soup.find_all(string=lambda t: isinstance(t,Comment)): c.extract()
for el in soup.select("script,style,head,nav,footer"): el.decompose()
for el in soup.find_all(["p","li","h2","h3"]):
    block=el.get_text(" ",strip=True)
    cleaned=re.sub(r'"[^"]*"|\'[^\']*\'','',block)
    cleaned=re.sub(r"\[[^\]]*\]","",cleaned)
    for cl in re.split(r"[.,;!?—–\-]+",cleaned):
        toks=re.findall(r"\b[a-zA-Z]+\b",cl.lower())
        if len(toks)>=2 and any(t in M for t in toks):
            doc=nlp(" ".join(toks))
            bad=[t.text for t in doc if t.lemma_ not in un and t.text not in un]
            if bad: print("CLAUSE:",cl.strip(),"\n   OOV:",bad,"\n")
