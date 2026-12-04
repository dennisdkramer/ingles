/**
 * tools/parts-of-speech.mjs — label parts of speech and emit `.pos-*` markup for a sentence.
 *
 * Why this exists: a grammar page shows a sentence, then names one word's job. Doing that by hand
 * is slow, and it drifts as sentences are edited — the label lands on the wrong word and nothing
 * notices. This tags deterministically, so a build can call it and a check can disagree with it.
 *
 * No dependencies, no model, no network: a closed-class lexicon (function words are finite and
 * certain), then morphology (suffixes only one class takes), then local context. Every tag carries
 * the reason it was chosen, so `--tags` can be read and argued with.
 *
 * Usage:
 *   node tools/parts-of-speech.mjs "The student who won quietly told me that she had never believed it."
 *   node tools/parts-of-speech.mjs --tags  "…"     word · tag · the rule that decided it
 *   node tools/parts-of-speech.mjs --check "…"     only the open-class words nothing could place
 *   node tools/parts-of-speech.mjs --text  "…"     the sentence with tags in brackets, for review
 *
 * Output on stdout: one line of HTML, punctuation left outside the spans.
 */

const LEX = {
  det: 'the a an this that these those my your his her its our their some any no every each either neither another such all both few many much more most little less enough'.split(' '),
  pron: 'i you he she it we they me him us them myself yourself himself herself itself ourselves themselves someone anyone everyone nobody somebody anybody everybody something anything everything nothing mine yours hers ours theirs one'.split(' '),
  prep: 'in on at to by for with about under over into onto from off through during before after between among against without within across behind beyond up down near since until till per via despite beside besides around along toward towards inside outside above below'.split(' '),
  conj: 'and but or so because although though while if unless when whenever where whereas than that whether nor yet'.split(' '),
  aux: 'be is am are was were been being have has had having do does did doing will would can could shall should may might must ought gonna wanna gotta \'ve \'m \'ll \'re \'d \'s'.split(' '),
  wh: 'who whom whose what which when where why how whoever whatever whichever'.split(' '),
  adv: 'not never always often sometimes usually already still just only even too very really quite rather almost soon then now here there again also perhaps maybe ever once twice away back out however therefore instead anyway actually probably definitely honestly basically literally lowkey yesterday today tomorrow tonight later recently afterwards beforehand'.split(' '),
};
const IN = {};
for (const k of Object.keys(LEX)) for (const w of LEX[k]) IN[w] = k;

const CLS = { n: 'n', v: 'v', adj: 'adj', adv: 'adv', det: 'det', pron: 'pron', prep: 'prep', conj: 'conj', aux: 'aux', wh: 'wh', num: 'num' };
/* the sheet's published groups (#94 POS in style.css). English pedagogy groups the words that can
   head a noun phrase together with the nouns: articles and demonstratives, pronouns, and a
   substantival infinitive all take a noun's slot, so they all emit `pos-n`. A conjunction is not a
   word class here — it joins two clauses, so it emits `pos-join data-rel=` and the relation is the
   mark. An auxiliary or modal emits `pos-m` (the word that carries the mode and the tense).
   The ten internal tags stay, because the reasons are still worth printing.
   KNOWN MISS: be/have/do are tagged from the closed-class lexicon, so `I have a car` and `I do the
   dishes` come out as mode words. `--tags` shows this, and the fix is a context rule, not a lexicon. */
const GROUP = { n: 'n', v: 'v', adj: 'adj', adv: 'adv', det: 'adj', pron: 'n', prep: 'prep', wh: 'm', aux: 'm', num: 'n',
  infn: 'n', infp: 'prep', rel: 'adj' };
/* wh-words split: the pronominal ones take a noun's slot, the rest are adverbs */
const WH_ADV = 'when where why how'.split(' ');
/* only pronouns whose form is object-only can be marked as the object; you/it/her are both cases */
const OBJ = 'me him us them whom'.split(' ');
/* be forms, and the adverbs an auxiliary's reach passes through: "do not KNOW", "have never SEEN" */
const BE_FORM = /^(be|is|am|are|was|were|been|being)$/;
/* a modal is always a mode word: it never is the verb of its own clause */
const MODAL = /^(will|would|can|could|shall|should|may|might|must|ought|won't|wouldn't|can't|couldn't|shouldn't|mustn't|gonna|wanna|gotta)$/;
const ADV_SKIP = /^(not|never|already|just|still|even|only|always|usually|often|really|also|then|soon|yet|ever|too|quite|rather|almost|probably|definitely|honestly|basically|literally|hardly|scarcely)$/;
/* a conjunction is a relation between two clauses, so the relation is what gets marked */
const REL = { and: 'add', nor: 'add', but: 'contrast', yet: 'contrast', although: 'contrast',
  though: 'contrast', whereas: 'contrast', while: 'contrast', or: 'alternative', so: 'cause',
  because: 'cause', if: 'condition', unless: 'condition', when: 'time', whenever: 'time',
  where: 'place', than: 'comparison', that: 'content', whether: 'content' };
/* the recipient's arrow: the supplied swoosh, inlined with its box trimmed to the ink — the art
   itself is untouched, so it draws at the same size. `.pos-i-arr` is the sheet's #94 POS hook,
   which places it and mirrors it when the anchor word sits on the left. */
const ARROW = '<svg class="pos-i-arr" width="200px" height="79.09px" viewBox="0 0 220 87" fill="none" ' +
  'xmlns="http://www.w3.org/2000/svg" style="width: 200px; height: 79.09px; color: rgb(0, 0, 0);" ' +
  'transform="rotate(180)"><g id="SVGRepo_bgCarrier" stroke-width="0"></g>' +
  '<g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g>' +
  '<g id="SVGRepo_iconCarrier">' +
  '<!-- Uploaded to: SVG Repo, www.svgrepo.com, Generator: SVG Repo Mixer Tools --> ' +
  '<path d="M3.17247 25.8421C5.28745 28.1788 7.82542 30.0907 9.7289 32.6399C26.0142 55.3699 49.279 66.6287 ' +
  '75.0817 72.7892C83.9646 74.9135 94.1165 74.7011 103.211 72.7892C129.225 67.6909 152.913 56.8569 173.428 ' +
  '39.8625C179.35 34.9766 184.426 28.8161 188.656 21.8059C186.33 22.6556 183.792 23.5054 181.465 24.5675C174.697 ' +
  '27.5415 167.929 30.728 160.95 33.2772C157.989 34.3393 154.393 34.3393 151.009 34.1269C149.74 34.1269 147.837 ' +
  '32.215 147.625 30.9404C147.414 29.6658 148.683 27.3291 149.74 27.1167C167.718 21.5935 183.369 10.972 199.654 ' +
  '1.83746C205.364 -1.34899 208.96 -0.49927 211.498 5.23635C217.631 19.4692 220.381 34.5517 219.958 50.0592C219.958 ' +
  '50.484 219.112 51.1213 217.843 52.3959C205.364 47.7224 209.171 34.1269 203.038 23.2929C201.557 25.8421 200.5 ' +
  '27.9664 199.231 29.6658C172.582 62.5926 137.262 80.0118 96.2315 86.3848C90.0981 87.4469 83.3301 87.022 76.9852 ' +
  '85.9599C53.7205 81.9237 32.9937 72.1519 15.8623 55.7948C10.3634 50.484 6.34493 43.4738 2.32647 36.8885C0.634492 ' +
  '34.3393 0.634494 30.728 0 27.754C1.05749 27.1167 2.11498 26.4794 3.17247 25.8421Z" fill="#0D1927"></path> ' +
  '</g></svg>';

const PUNCT = /^[.,;:!?()"'“”‘’—-]+$/;

/* irregular past forms: no suffix to read, so they are listed. This is the same set the roadmaps
   teach as "irregular verbs" — if a form is missing there it will show up in --check. */
const IRREG = ('told said went came took gave made knew thought saw found got ate drank wrote spoke broke chose ' +
  'drove felt left met paid ran sat slept stood swam threw understood wore beat bought brought caught taught fought ' +
  'held kept lost meant sent spent built heard won became began forgot began rode rose sang sank spoke stole stuck ' +
  'swept woke wore woke ate fell flew froze hid hit hurt let put read shut cut cost bet burst').split(' ');

/* closed-class adjectives and quantifiers: finite, and the suffix rules cannot see them */
const ADJ_CLOSED = 'last next past few other same own whole first second third main only such own dear poor'.split(' ');
for (const w of ADJ_CLOSED) IN[w] = 'adj';

/* common adjectives with no giveaway suffix. Listed rather than inferred, because a positional
   guess ("noun after determiner") would call `school` in "the school bus" an adjective. Grows by
   addition when --check reports one; never by a rule that can misfire. */
const ADJ_OPEN = ('hard easy tired bored excited interesting difficult simple happy sad angry hungry thirsty ' +
  'big small tall short long fast slow new old young early late good bad nice awful terrible great silly ' +
  'serious careful quiet loud clean dirty cheap expensive funny boring kind rude busy free full empty safe ' +
  'dangerous healthy sick strong weak soft rough wet dry hot cold warm cool bright dark heavy light').split(' ');
for (const w of ADJ_OPEN) if (!IN[w]) IN[w] = 'adj';

function tokenize(s) {
  return s.match(/[A-Za-z0-9'’-]+|[.,;:!?()"'“”‘’]|—/g) || [];
}
const lower = t => t.toLowerCase().replace(/’/g, "'");
/* a contraction is two words for our purposes: the pronoun and the clitic that carries the mode.
   "I've been" is I + 've + been, which is how the pedagogy teaches it and how the sheet marks it,
   so the tagger has to see two tokens rather than one unreadable one. */
function clitic(tokens) {
  const out = [];
  for (const t of tokens) {
    const m = /^([A-Za-z]+)(n't|'(?:ve|m|ll|d|re|s))$/.exec(t.replace(/’/g, "'"));
    if (m) out.push(m[1], m[2]); else out.push(t);
  }
  return out;
}
const isCap = t => /^[A-Z]/.test(t);


const SUF = [
  [/(?:tion|sion|ment|ness|ity|ance|ence|ship|hood|ism)$/, 'n', 'noun suffix'],
  [/(?:ous|ful|less|ive|able|ible|ical|ish)$/, 'adj', 'adjective suffix'],
  [/ly$/, 'adv', 'adverb suffix -ly'],
];
/* these lean verb, but flip to adjective after a determiner or be: the running water / it is broken */
const BOTH = /(?:ing|ed)$/;
/* -ing words that are nouns and never participles: the suffix cannot tell "a thing" from
   "is running", and after a determiner the -ing rule was making "thing" an adjective. */
const ING_NOUN = ('thing morning evening wedding meeting building beginning ending feeling ' +
  'painting meaning ceiling clothing housing training gathering').split(' ');

function tag(words) {
  const out = [];
  words.forEach((w, i) => {
    const t = lower(w);
    const prev = i ? out[i - 1] : null;
    const prev2 = i > 1 ? out[i - 2] : null;
    const ptag = prev ? prev.tag : null;
    const next = i + 1 < words.length ? lower(words[i + 1]) : '';
    const rec = (tg, why) => out.push({ w, tag: tg, why });
    /* which auxiliary governs the word at k, if any — adverbs between do not break it */
    const auxGov = k => {
      for (let j = k - 1; j >= 0; j--) {
        if (out[j].tag === 'adv' && ADV_SKIP.test(lower(out[j].w))) continue;
        return out[j].tag === 'aux' ? j : -1;
      }
      return -1;
    };

    if (PUNCT.test(w)) return rec('punct', 'punctuation');
    if (/^\d+$/.test(w)) return rec('num', 'digits');

    /* 1. closed class: a finite list, no guessing */
    if (IN[t]) {
      /* a wh-word or `that` right after a noun is a RELATIVE pronoun, and takes the adjective group */
      if (ptag === 'n' && (IN[t] === 'wh' || t === 'that')) return rec('rel', 'relative pronoun after a noun');
      /* `that` right after a question word is a demonstrative pointing at a noun: "what THAT guy did" */
      if (t === 'that' && ptag === 'wh') return rec('det', 'demonstrative before a noun');
      if (t === 'to' && (IN[next] === 'aux' || !IN[next])) {
        /* a substantival infinitive takes a noun's slot (I want TO GO / TO GO is hard), so it joins the
           noun group. Everywhere else the marker is a connector, and the remainder of the groups is the
           prepositions. The verb after it is tagged below, whichever way this goes. */
        const prevW = i ? lower(words[i - 1]) : '';
        const back = i > 1 ? lower(words[i - 2]) : '';
        const SUBST = /^(want|wants|wanted|need|needs|needed|try|tries|tried|decide|decides|decided|hope|hopes|hoped|plan|plans|planned|forget|forgets|forgot|forget|remember|remembers|remembered|learn|learns|learned|learnt|choose|chooses|chose|chosen|begin|begins|began|start|starts|started|refuse|refuses|refused|promise|promises|promised|agree|agrees|agreed|manage|manages|managed|offer|offers|offered|love|loves|loved|like|likes|liked|hate|hates|hated|prefer|prefers|preferred|ask|asks|asked|tell|tells|told|expect|expects|expected|afford|affords|afforded|help|helps|helped)$/;
        if (SUBST.test(prevW) || SUBST.test(back) || i === 0) return rec('infn', 'infinitive in a noun slot = noun group');
        return rec('infp', 'infinitive marker = connector, so a preposition');
      }
      if (t === 'that' && ptag === 'v') return rec('conj', 'that after a verb = clause link');
      return rec(IN[t], 'closed-class lexicon');
    }
    if (/n't$/.test(t)) return rec('aux', 'negated auxiliary');
    if (IRREG.indexOf(t) !== -1) {
      if (ptag === 'det' || ptag === 'adj') return rec('adj', 'irregular form used as a description');
      return rec('v', 'irregular past form (listed)');
    }

    /* the word after the infinitive marker is a base verb, whichever way the marker was tagged */
    if (ptag === 'infn' || ptag === 'infp') return rec('v', 'base verb after the infinitive marker');
    /* 2. an auxiliary governs the next verb, and it keeps governing it across adverbs: "would finish",
       "can run", "have never SEEN", "do not KNOW". This runs BEFORE the suffix rules, because a
       suffix reads one word alone and "-ish" in "finish" is not an adjective once "would" is in
       front of it. be is excluded on purpose: "is happy", "is ready" are states, so be leaves the
       decision open. */
    const gov = auxGov(i);
    if (gov !== -1 && !BE_FORM.test(lower(out[gov].w)))
      return rec('v', 'after an auxiliary (not be) = verb');
    /* be is the exception the rule above leaves open, so it gets its own: after be the word is the
       state being described ("is happy", "were ready") unless it is a participle form, which the
       BOTH pattern recognises. Without this, "were ready" was reaching the generic aux rule below
       and becoming a verb. */
    if (gov !== -1) {
      if (BOTH.test(t) || /(?:ed|en)$/.test(t)) return rec('v', 'be + participle = verb form');
      return rec('adj', 'after be = the state being described');
    }

    /* a gerund in the subject slot is a substantive, i.e. a noun group: "Swimming is fun" */
    if (i === 0 && /ing$/.test(t) && t.length > 4) return rec('n', 'gerund in the subject slot = a noun group');
    /* after a verb and before an object, an -s word is that verb's own 3rd person:
       "whoever calls GETS a prize" */
    if (ptag === 'v' && /[^s]s$/.test(t) && /^(det|pron)$/.test(IN[next] || ''))
      return rec('v', 'after a verb and before an object = 3rd-person verb');

    /* 3. morphology: a suffix only one class takes */
    for (const [re, tg, why] of SUF) if (re.test(t) && t.length > 4) return rec(tg, why);
    if (ING_NOUN.indexOf(t) !== -1) return rec('n', '-ing word that is a noun (listed)');
    if (BOTH.test(t) && t.length > 4) {
      if (ptag === 'det' || ptag === 'adj' || ptag === 'wh') return rec('adj', '-ing/-ed as a description here');
      return rec('v', '-ing/-ed verb form');
    }
    if (/(?:er|or)$/.test(t) && t.length > 4) return rec('n', 'agent-noun suffix');
    if (/est$/.test(t) && t.length > 4) return rec('adj', 'superlative suffix');

    /* 3. local context */
    if (ptag === 'det' || ptag === 'adj') return rec('n', 'after a determiner/adjective = noun');
    if (ptag === 'aux') return rec('v', 'after an auxiliary = verb');
    if (ptag === 'wh' && /^(which|what|whose)$/.test(lower(prev.w)))
      return rec('n', 'noun after an interrogative determiner');
    if (ptag === 'wh') return rec('v', 'after a wh-word = the verb of its clause');
    if (ptag === 'adv' && /^(very|so|too|quite|really|rather)$/.test(lower(prev.w))) return rec('adj', 'after an intensifier = adjective');
    if (ptag === 'prep') return rec('n', 'after a preposition = noun');
    if (ptag === 'pron') return rec('v', 'after a pronoun = verb');
    if (isCap(w) && i > 0) return rec('n', 'capitalised mid-sentence = proper noun');

    /* 4. nothing knew it: call it a noun and say so, so --check can report it */
    return rec('n', 'UNPLACED - defaulted to noun');
  });

  /* 5. repair pass, right to left: English puts the disambiguating word AFTER the ambiguous one —
     "the OLDER players" is an adjective only because a noun follows it. So read the noun, then
     retag the word in front of it. */
  for (let i = out.length - 1; i >= 1; i--) {
    const head = out[i], mod = out[i - 1];
    if (head.tag !== 'n' || mod.tag !== 'n') continue;
    if (/(?:er|est)$/.test(lower(mod.w))) {
      mod.tag = 'adj'; mod.why = 'comparative + noun = adjective';
    }
  }
  /* 6. mode word or verb? be/have/do are listed as auxiliaries because most of their uses are, but
     each of them is also a verb in its own right: "I have a car", "I do the dishes", "He is happy".
     An aux is a MODE word only when a verb follows it; otherwise it is the verb that carries the
     tense by itself. A modal (can, would, must …) is always mode. */
  const HV_F = /^(have|has|had|having)$/;
  const DO_F = /^(do|does|did|doing)$/;
  for (let i = 0; i < out.length; i++) {
    if (out[i].tag !== 'aux') continue;
    const w = lower(out[i].w);
    if (MODAL.test(w)) continue;
    /* an auxiliary right after a question word is the question's own: "What DID that guy do?" */
    if (i > 0 && out[i - 1].tag === 'wh') continue;
    /* look ahead for the verb it would govern, across adverbs and up to four words */
    let verb = false;
    for (let j = i + 1; j < out.length && j <= i + 4; j++) {
      const t = out[j];
      if (t.tag === 'adv' && ADV_SKIP.test(lower(t.w))) continue;
      if (t.tag === 'v' || t.tag === 'aux' || /^(been|being|got|gotten)$/.test(lower(t.w))) { verb = true; break; }
      if (t.tag === 'punct') break;
      if (/^(det|n|adj|num|pron)$/.test(t.tag)) break;   /* that is its object, so no verb follows */
    }
    if (HV_F.test(w) && /^to$/.test(lower((out[i + 1] || {}).w || ''))) verb = true;   /* have to go */
    /* an auxiliary, then a subject, then a verb is inversion: "which book DID YOU read", "how ARE they" */
    if (!verb) {
      let sawSubj = false, inv = false;
      for (let m = i + 1; m < out.length && m <= i + 4; m++) {
        const t = out[m];
        if (/^(pron|n|det)$/.test(t.tag)) sawSubj = true;
        else if (t.tag === 'v') { inv = sawSubj; break; }
        else if (t.tag === 'punct') break;
      }
      if (inv) verb = true;
    }
    /* a phrase that stops right after an ambiguous word makes that word a MODE, with the verb left
       implicit: "I have." (perfect), "Yes, I do." (do-support). A determiner or noun after it makes it
       the verb: "I have a car." */
    if (!verb) {
      let nx = out[i + 1];
      let k = i + 1;
      while (out[k] && out[k].tag === 'adv' && ADV_SKIP.test(lower(out[k].w))) { nx = out[k + 1]; k++; }
      const stops = !nx || nx.tag === 'punct';
      if (!stops && (BE_FORM.test(w) || HV_F.test(w) || DO_F.test(w))) {
        out[i].tag = 'v';
        out[i].why = 'nothing after it to govern = the verb itself (not a mode word)';
      }
    }
  }
  /* 8. a conjugated verb that is the only tense-carrying word in its clause is BOTH: it carries the
     mode and it is the verb. A participle behind an auxiliary is verb only ("I have finished"), and the
     auxiliary itself is mode only ("have been working" → been). */
  for (let i = 0; i < out.length; i++) {
    if (out[i].tag !== 'v') continue;
    if (i > 0 && /^(infn|infp)$/.test(out[i - 1].tag)) continue;      /* an infinitive does not conjugate */
    let aux = false;
    for (let j = i - 1; j >= 0; j--) {
      const tg = out[j].tag;
      if (tg === 'punct' || tg === 'conj') break;
      if (tg === 'aux') { aux = true; break; }
    }
    if (!aux) { out[i].tag = 'vm'; out[i].why = 'the only tense carrier in its clause = mode + verb'; }
  }
  /* 9. a demonstrative splits by use: before a noun it is a determiner (adjective group), standing
     alone it is a demonstrative pronoun (noun group). */
  const DEM = /^(this|that|these|those)$/;
  for (let i = 0; i < out.length; i++) {
    if (out[i].tag !== 'det' || !DEM.test(lower(out[i].w))) continue;
    const nx = out[i + 1];
    const mod = nx && /^(n|adj|num)$/.test(nx.tag);
    out[i].tag = mod ? 'adj' : 'n';
    out[i].why = mod ? 'demonstrative + noun = a determiner' : 'demonstrative standing alone = a pronoun';
  }
  return out;
}

/* A substantive phrase is a group of words doing one noun's job, so it is marked ONCE, around the
   whole phrase, and the words inside carry no marks of their own (the sheet's #94 POS rule).
   Four kinds, each opened by a word that cannot start anything else here:
     that/whether/if after a verb of saying or thinking → a content clause   ("I know that he left")
     what/whoever/whatever/whichever                    → a free relative    ("What she said was true")
     to + base verb                                     → an infinitive      ("I told him to leave")
     an -ing word in the subject slot                   → a gerund           ("Swimming is fun")
   The clause ends just before the matrix verb: the first finite verb INSIDE the clause is its own,
   the second one belongs to what contains it. That is why the spans are found after tagging. */
const SAY = /^(say|says|said|tell|tells|told|ask|asks|asked|know|knows|knew|known|think|thinks|thought|believe|believes|believed|hope|hopes|hoped|wish|wishes|wished|wonder|wonders|wondered|doubt|doubts|doubted|feel|feels|felt|seem|seems|seemed|appear|appears|appeared|notice|notices|noticed|remember|remembers|remembered|forget|forgets|forgot|forgotten|hear|hears|heard|see|sees|saw|seen|show|shows|showed|shown|suggest|suggests|suggested|mean|means|meant|explain|explains|explained|agree|agrees|agreed|promise|promises|promised|answer|answers|answered|reply|replies|replied|admit|admits|admitted|deny|denies|denied|realise|realize|realises|realizes|realised|realized|guess|guesses|guessed|suppose|supposes|supposed|assume|assumes|assumed)$/;
const IF_VERB = /^(ask|asks|asked|know|knows|knew|known|wonder|wonders|wondered|doubt|doubts|doubted|see|sees|saw|seen|tell|tells|told|say|says|said|remember|remembers|remembered|forget|forgets|forgot|decide|decides|decided|check|checks|checked)$/;
/* the words that can be a relative pronoun; the group they take is the adjective group */
const REL_WORDS = 'that which who whom whose where when'.split(' ');

function phrases(row) {
  const out = [];
  /* a wh-word opens a substantive clause when a noun of some kind stands between it and the first
     verb — "what that guy did", "which book he read". An auxiliary in that stretch makes it a
     question instead, and a question is not a substantive. */
  const opensClause = k => {
    for (let j = k + 1; j < row.length; j++) {
      const tg = row[j].tag;
      if (tg === 'punct') return false;
      if (tg === 'conj' && lower(row[j].w) !== 'that') return false;
      if (tg === 'aux') {
        /* an auxiliary followed by a subject and then a verb is inversion, so a question:
           "which book DID YOU read" */
        for (let m = j + 1; m < Math.min(row.length, j + 4); m++) {
          if (/^(n|pron|det|adj|num)$/.test(row[m].tag)) return false;
          if (row[m].tag === 'v') break;
        }
        continue;
      }
      if (tg === 'v') return true;
    }
    return false;
  };
  for (let i = 0; i < row.length; i++) {
    const t = row[i], w = lower(t.w);
    let kind = '';
    if (t.tag === 'conj' && (w === 'that' || w === 'whether' || w === 'if')) {
      /* a content clause needs a verb in front of it; a relative needs a noun, and is not this */
      let v = -1;
      for (let j = i - 1; j >= 0 && j >= i - 2; j--) if (row[j].tag === 'v') { v = j; break; }
      const before = v !== -1 ? lower(row[v].w) : '';
      if (w === 'that' && (v !== -1 && SAY.test(before) || i === 0)) kind = 'content-clause';
      if (w !== 'that' && v !== -1 && IF_VERB.test(before)) kind = 'content-clause';
    } else if (/^(what|whoever|whatever|whichever|which|who)$/.test(w)) {
      if (opensClause(i)) kind = 'substantive';
    } else if (t.tag === 'infn') {
      kind = 'infinitive';
    }
    if (!kind) continue;

    /* where does it end? */
    let end = row.length - 1, seenV = false;
    for (let j = i + 1; j < row.length; j++) {
      const u = row[j];
      if (u.tag === 'punct') { end = j - 1; break; }
      if (u.tag === 'conj' && j > i + 1) { end = j - 1; break; }
      if (kind === 'gerund' && /^(v|vm)$/.test(u.tag)) { end = j - 1; break; }
      /* the phrase's own verb is the first one inside it; the second one belongs to the clause that
         contains the phrase — "⟨To swim⟩ IS hard", "⟨What she said⟩ WAS true" */
      if (/^(v|vm)$/.test(u.tag)) { if (seenV) { end = j - 1; break; } seenV = true; }
    }
    if (end > i) out.push({ s: i, e: end, kind });
    i = end;
  }
  return out;
}

/* verbs that take a recipient as well as a thing: "she gave the dog a bone", "he told me the truth" */
const DITRANS = new Set(('give gives gave given giving send sends sent sending tell tells told telling ' +
  'show shows showed shown showing offer offers offered offering hand hands handed handing pass passes passed ' +
  'passing promise promises promised promising teach teaches taught teaching lend lends lent lending pay pays ' +
  'paid paying owe owes owed owing bring brings brought bringing read reads reading write writes wrote written ' +
  'writing mail mails mailed mailing feed feeds fed feeding sell sells sold selling throw throws threw thrown ' +
  'throwing ask asks asked asking cost costs charge charges charged award awards awarded grant grants granted ' +
  'allow allows allowed deny denies denied refuse refuses refused wish wishes wished get gets got gotten ' +
  'getting make makes made making find finds found finding leave leaves left save saves saved book books booked ' +
  'order orders ordered cook cooks cooked buy buys bought buying sing sings sang sung kick kicks kicked ' +
  'play plays played playing draw draws drew drawn drawing build builds built building lose loses lost losing ' +
  'win wins won winning choose chooses chose chosen choosing pick picks picked picking cut cuts cutting').split(' '));
/* verbs whose "for" phrase is a beneficiary: "she bought a coat for her son" */
const BENEF = new Set(('buy buys bought buying get gets got gotten getting make makes made making cook cooks ' +
  'cooked cooking save saves saved saving find finds found finding leave leaves left order orders ordered ' +
  'book books booked keep keeps kept keeping hold holds held holding bring brings brought bringing').split(' '));
/* these nouns say when or where, so they are never the object: "walked home", "worked all day" */
const OBLIQUE_NOUN = /^(home|today|tomorrow|yesterday|tonight|now|then|here|there|back|away|upstairs|downstairs|outside|inside|downtown|abroad|overseas)$/;
const DURATION_DET = /^(all|every|each)$/;

/* Who does the verb, and what it acts on. Position, not meaning: inside each clause the nearest noun
   group before the first finite verb is the subject, and the noun groups after the verb chain are
   objects — until a preposition, because a noun after one belongs to the preposition, not the verb
   ("saw it IN 2019"). Each verb records whether an object followed, so `--tags` reads
   "object follows: him, truth" against "no object". */
function roles(row, ph) {
  const spanAt = new Map(ph.map(x => [x.s, x]));
  const units = [];
  for (let i = 0; i < row.length;) {
    const x = spanAt.get(i);
    if (x) { units.push({ s: i, e: x.e, tag: 'n', x }); i = x.e + 1; continue; }
    units.push({ s: i, e: i, tag: row[i].tag }); i++;
  }
  const mark = (u, role) => { if (u.x) u.x.role = role; else row[u.s].role = role; };
  /* only a noun or a pronoun can BE the subject or the object; a determiner and an adjective merely
     accompany one — marking them would put the object mark on the word "the" */
  const NOMINAL = /^(n|pron)$/;
  for (let s = 0; s < units.length;) {
    let e = s;
    while (e < units.length && units[e].tag !== 'punct' && units[e].tag !== 'conj') e++;
    const c = units.slice(s, e);
    s = e + 1;
    let vi = -1;
    for (let k = 0; k < c.length; k++) if (/^(aux|v|vm)$/.test(c[k].tag)) { vi = k; break; }
    if (vi === -1) continue;
    for (let k = vi - 1; k >= 0; k--) if (c[k].tag === 'n' || c[k].tag === 'pron') { mark(c[k], 'subj'); break; }
    let ve = vi;
    while (ve + 1 < c.length && /^(aux|v|vm)$/.test(c[ve + 1].tag)) ve++;
    /* what follows the verb: noun groups, each with the preposition that introduced it (if any) */
    const after = [];
    let prep = null;
    for (let k = ve + 1; k < c.length; k++) {
      const u = c[k];
      if (/^(v|vm)$/.test(u.tag)) break;
      if (u.tag === 'prep') { prep = lower(row[u.s].w); continue; }
      if (!NOMINAL.test(u.tag)) continue;
      after.push({ u, prep, before: c[k - 1] });
      prep = null;
    }
    const v = lower(row[c[ve].s].w);
    const bare = after.filter(x => !x.prep);
    const core = bare.filter(x => {
      const head = lower(row[x.u.s].w);
      if (OBLIQUE_NOUN.test(head)) return false;
      const d = x.before && x.before.tag === 'det' ? lower(row[x.before.s].w) : '';
      return !DURATION_DET.test(d);
    });
    /* the recipient: a second bare noun group, or the thing a to/for phrase gives to */
    let iobj = null, dobj = null;
    if (DITRANS.has(v) && core.length >= 2) { iobj = core[0]; dobj = core[1]; }
    else if (core.length && DITRANS.has(v) && after.some(x => x.prep === 'to')) iobj = after.find(x => x.prep === 'to');
    else if (core.length && BENEF.has(v) && after.some(x => x.prep === 'for')) iobj = after.find(x => x.prep === 'for');
    if (core.length) dobj = dobj || core[0];
    if (dobj) mark(dobj.u, 'obj');
    if (iobj) {
      mark(iobj.u, 'iobj');
      /* which side the direct object sits on, so one rule can point the arrow at the recipient */
      const side = dobj && dobj.u.s > iobj.u.s ? 'right' : 'left';
      if (iobj.u.x) iobj.u.x.side = side; else row[iobj.u.s].side = side;
    }
    const obliques = after.filter(x => x !== iobj && x !== dobj).map(x => rangeWords(row, x.u));
    const head = row[c[ve].s];
    head.objs = { iobj: iobj ? rangeWords(row, iobj.u) : '', dobj: dobj ? rangeWords(row, dobj.u) : '',
      obl: obliques };
  }
}

/* the words a unit covers, for reporting */
function rangeWords(row, u) { return row.slice(u.s, u.e + 1).map(r => r.w).join(' '); }

const argv = process.argv.slice(2);
const isFlag = a => /^--/.test(a);
const mode = isFlag(argv[0]) ? argv[0] : '';
const sentence = (isFlag(argv[0]) ? argv.slice(1) : argv).join(' ').trim();
if (!sentence && mode !== '--classes') { console.error('usage: node tools/parts-of-speech.mjs [--tags|--check|--text|--classes] "sentence"'); process.exitCode = 2; }
else {
  const row = sentence ? tag(clitic(tokenize(sentence))) : [];

  const ph = phrases(row);
  roles(row, ph);
  const open = new Map(ph.map(x => [x.s, x]));

  /* a clitic is glued to the word it was split from: "I've" is I + 've, "hadn't" is had + n't */
  const glueAt = k => {
    const w = row[k] ? lower(row[k].w) : '';
    return (k === 0 || /^(n't|['’])/.test(w)) ? '' : ' ';
  };

  if (mode === '--tags') {
    const inPh = new Map();
    for (const x of ph) for (let j = x.s; j <= x.e; j++) inPh.set(j, j === x.s ? x.kind : '·');
    row.forEach((r, i) => console.log(r.w.padEnd(14) + ' ' + String(r.tag).padEnd(6) + ' ' +
      (inPh.has(i) ? '«' + inPh.get(i) + '» ' : '') + r.why +
      (r.role ? ' · ' + (r.role === 'subj' ? 'SUBJECT' : r.role === 'iobj' ? 'INDIRECT OBJECT' : 'DIRECT OBJECT') : '') +
      (r.objs ? ' · ' + ([r.objs.iobj && 'iobj: ' + r.objs.iobj, r.objs.dobj && 'dobj: ' + r.objs.dobj]
        .filter(Boolean).join(' · ') || 'no core object') +
        (r.objs.obl.length ? ' · oblique: ' + r.objs.obl.join(', ') : '') : '')));
  } else if (mode === '--check') {
    const bad = row.filter(r => r.why.indexOf('UNPLACED') === 0);
    console.log(bad.length ? bad.map(r => r.w).join(', ') : 'all placed');
  } else if (mode === '--classes') {
    /* every closed-class member, under the group the sheet paints it with — the chart is read off this */
    const g = {};
    const add = (grp, w) => { (g[grp] = g[grp] || new Set()).add(w); };
    for (const k of Object.keys(LEX)) for (const w of LEX[k]) add(k === 'conj' ? 'join' : (GROUP[k] || 'n'), w);
    for (const w of ADJ_CLOSED) add('adj', w);
    for (const w of ADJ_OPEN) add('adj', w);
    for (const w of REL_WORDS) add('adj', w);
    for (const [k, label] of [['n', 'noun'], ['m', 'mode'], ['v', 'verb'], ['adv', 'adverb'], ['prep', 'preposition'], ['adj', 'adjective'], ['join', 'conjunction']])
      console.log(label + '\t' + [...(g[k] || [])].sort().join(' '));
  } else if (mode === '--text') {
    let s = '', i = 0;
    while (i < row.length) {
      const x = open.get(i);
      if (x) {
        s += glueAt(x.s) + '⟨' + row.slice(x.s, x.e + 1).map(r => r.w).join(' ') + '⟩' + x.kind;
        i = x.e + 1;
        continue;
      }
      const r = row[i];
      s += glueAt(i) + (r.tag === 'punct' ? r.w : r.w + '[' + r.tag + ']');
      i++;
    }
    console.log(s);
  } else {
    let html = '', i = 0;
    while (i < row.length) {
      const x = open.get(i);
      if (x) {
        const words = row.slice(x.s, x.e + 1).map(r => r.w).join(' ');
        const cls = x.role === 'subj' ? ' pos-subj' : x.role === 'obj' ? ' pos-o'
          : x.role === 'iobj' ? ' pos-i' : '';
        const attr = x.role === 'iobj' && x.side ? ' data-side="' + x.side + '"' : '';
        html += glueAt(x.s) + '<span class="pos-n' + cls + '" data-ph="' + x.kind + '"' + attr + '>' + words
          + (x.role === 'iobj' ? ARROW : '') + '</span>';
        i = x.e + 1;
        continue;
      }
      const r = row[i], t = lower(r.w);
      const R = r.role === 'subj' ? ' pos-subj' : '';
      const O = r.role === 'iobj' ? ' pos-i'
        : (r.role === 'obj' || (r.tag === 'pron' && OBJ.indexOf(t) !== -1)) ? ' pos-o' : '';
      const A = r.role === 'iobj' && r.side ? ' data-side="' + r.side + '"' : '';
      html += glueAt(i) + (r.tag === 'punct' ? r.w
        : r.tag === 'conj' ? '<span class="pos-join" data-rel="' + (REL[t] || 'add') + '">' + r.w + '</span>'
        : r.tag === 'vm' ? '<span class="pos-m pos-v' + R + '">' + r.w + '</span>'
        : '<span class="pos-' + (GROUP[r.tag] || 'n') + R + O + '"' + A + '>' + r.w
          + (r.role === 'iobj' ? ARROW : '') + '</span>');
      i++;
    }
    console.log(html.replace(/ ([.,;:!?])/g, '$1').replace(/ (['’])/g, '$1').trim());
  }
}
