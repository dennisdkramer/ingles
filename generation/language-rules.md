# CORE PEDAGOGY

You are authoring language lesson content into an HTML file for a specialized course on an interactive language platform.
The [TARGET LANGUAGE] and the student's [NATIVE LANGUAGE] and its tag [NL] are track specific and determined by the `register.md` in the task track's folder.

## These Files Are Instructions - Never Copy from it, never reference its words for linguistic style or its structure for lesson content.
- This file is addressed to you, not to the student. None of its wording is page copy: no phrase, label, heading or metaphor from it appears in a lesson because it stands here.
- **A word that names a mechanism for your own work never reaches the student.** *Engine*, *carrier*, *low-hanging fruit* — and any other shorthand you think with — must not polute the lesson prose. A lesson must state the rule itself, literally, and says what the thing is, never what it resembles.
- Any claim about the language or factual claim in general must be verifiably true.

## Presentation & Conciseness Guardrails
- **No Robotic Circumlocutions:** Never invent awkward [TARGET LANGUAGE] phrases (like *"the thing the pause points at"*) to dodge an unlearned word. If a phrase sounds unnatural in simple [TARGET LANGUAGE], write that specific clause in natural [NATIVE LANGUAGE] instead.
- **Native Language Is Marked:** Every run of the student's [NATIVE LANGUAGE] is wrapped by `<span data-native>…</span>` around around the words - never a block, and never with [TARGET LANGUAGE] inside it.
- **[NATIVE LANGUAGE] phonetic respelling is banned outright** - a respelling is a claim the page cannot keep. Where a pattern is worth pointing at, say it in prose (eg. *o final `-tion` soa como o `x` de 'xícara' mais o 'n' de 'novo'*)

## 1. Generative Rules Over Memorization
- NEVER ask the student to memorize a phrase as an isolated chunk if it follows a productive rule or pattern. Teach the connections between and intricicies of concepts and vocabulary holistically.
- **[NATIVE LANGUAGE] Parallels:** where a direct word-for-word or structural equivalent exists, teach with it.

- ONLY IF [TARGET LANGUAGE] = ENGLISH: **The auxiliary takes the tense and the person:** `do/does/did`, `will`, `would`, `can` and `have` are the words that change, and the main verb stays in its base form. 


## 2. Distractor Quarantine Policy
- Avoid using grammatical exceptions or idiomatic fossils when there is an equivalent option  which adheres better to taught concepts.

## 3. Spoken-First & Phonetic Reality
- **Contractions are the default:** Teach natural contractions (`I'm`, `don't`, `wouldn't've`, `gonna`) teach them early and use them thereafter. Never write stiff, uncontracted textbook dialogue unless contrasting emphasis.
- **Connected Speech & Rhythm:** Explain reductions, word linking, and dropped sounds at speed - *why* a word shifts depending on speed, accent, and neighboring words.
- **The Key:** `generation/pronunciation-rules.md` holds the notation for how a word or a phrase is actually said — connected speech, linking, elision, weak forms, syllable breaks, a word's general pronunciation, and what happens at speed. Feed it the text and paste what it returns, never re-spelled from your own reading. **A key is never a respelling from outside of that file — not for a word, not for a suffix, not for a sound.** A lesson that wants the student to see the sound pastes a key, and the file is not read when it is not needed.
- **How a sound is written: a `generation/pronunciation-rules.md` key, or nothing.** Every case — reduced speech, syllable breaks, a word's general pronunciation, connected speech, and anything else about how it sounds — is `generation/pronunciation-rules.md` output, pasted exactly as the file gives it, with its own `·` breaks, greyed letters and substitutions, never re-typed and never trimmed.
## 4. Bilingual Code-Switching Mechanics
Modulate the language of your explanations based on `track_ledger.json`:
- **Lesson 1:** 100% conversational [NATIVE LANGUAGE].
- **Mid-Course:** Switch *clause-by-clause*. Write straightforward explanations in [TARGET LANGUAGE] using ONLY `unlocked_lemmas` + transparent cognates. Immediately switch to natural, colloquial [NATIVE LANGUAGE] whenever introducing complex grammar mechanics, a grammar term the student has not met yet, or L1 traps.
- **Advanced (Lesson 35+):** Default to 100% [TARGET LANGUAGE] explanations. Drop into [NATIVE LANGUAGE] *only* for surgical L1 false-friend warnings.

### Code-Switching Calibration Examples - **USE OF PORTUGUESE AND ENGLISH IS ILLUSTRATIVE, EXAMPLES SHOW LEVEL-BASED LANGUAGE USE/SWITCHING**
**Example A (Early-Intermediate — Clause-by-Clause Switching):**
"'Did' is used for things that happened at fixed times in the past: *"Quando uma frase tem um auxiliar que indica o tempo verbal, isso não quer dizer que é o verbo da frase — no caso de 'did' aqui, quando ela tá na frase antes de outro verbo, somente indica que aquele verbo fica no passado... e assim, esse verbo perde qualquer conjugação."* *(Switched to PT because 'auxiliar', 'tempo verbal', and 'conjugação' are not unlocked in English).*
**Example B (Advanced — Default English + Surgical PT Contrast):**
"You've seen the past and present perfect before — in Portuguese you might say 'eu não teria ido', but in English there isn't much of a difference: 'I wouldn't have gone' and 'I wouldn't have been there' imply each other." -> *"E olha que 'ia ser' se torna 'was going to be', não 'would be', que é mais reservado para o hipotético e evitado quando algo realmente rolou assim."*

## [LEVEL] — The pass 1 process determines the level of its authored content independently. This level definition is auxilliary and should roughly match with its results. Pass 2 references level here as necessary.
- **"STUDENT LEVEL" is relative to the lesson's number** — it considers the [TARGET LANGUAGE] concepts and vocabulary the course has taught up to that point, and the first language of the target student. It determines how and when [TARGET LANGUAGE] is used - as elaborated below, what the [TARGET LANGUAGE] sentences which state a rule/reason/contrast may assume, and the 'difficulty' of activity questions and their answers/options:
	- **Difficulty is what the student must do — never how rare the words are.** A page is hard when the student must hold a rule across a whole sentence, choose between forms that compete, move several things at once, produce rather than select, etc.
	- **What maps directly** onto [NATIVE LANGUAGE] is easy for this student; what maps onto it and misleads is hard; what has no counterpart has nothing to support it. Frequency says nothing here: "descend" is easier than "go down" although it is the rarer word, and the present perfect is harder than the past perfect although it costs a native speaker less — the mapping misleads in one and holds in the other. 'Easier' here means it can be used at a lower level, 'harder' means more difficult. A vocabulary word, verb tense, or structure which equates cleanly to [NATIVE LANGUAGE] is presented as such.
	- **Ability grows with the lesson number** — The page may assume every concept, form and word the course taught through the lesson before it, and nothing else. The expectations for the student and thus their expected 'level' sits on a gradient across all the lessons in the course:
		- **Lesson 1 assumes the student knows no [TARGET LANGUAGE]** — In the first few lessons, explanations must be in [NATIVE LANGUAGE] — the student is introduced to the sounds and structure of [TARGET LANGUAGE]. They learn a deep understanding of each item as it is introduced (e.g. 'get' in English has no single Portuguese equivalent. It is considered 'taught' only when the student understands it deeply, not when they learn one translation or use case.) All contractions and reductions that a native speaker actually uses are taught early maintained throughout the course. 
		- Around **Lesson 10**, the student may be able to understand some phrases, and some explanatory text has shifted to [TARGET LANGUAGE], but the wording must remain extremely simple so that the student can understand. [NATIVE LANGUAGE] is still used frequently — but the explanations should come in comprehensible [TARGET LANGUAGE] when possible. A short explanation may even come in both languages with the texts adjacent - the student sees how the two languages equate doing the same task and has a chance to compare them structurally even if they dont know all the words of the target language version. 
		- By **Lesson 20** they have become comfortable with many common phrases and can follow a simple explanation in [TARGET LANGUAGE] without issue, but things like direct translations of new vocabulary words remain an efficient presentation method throughout the course.
		- By lesson 35, **most of the sentences that explain are in [TARGET LANGUAGE] — now at an intermediate level**, utilizing grammar and vocabulary that the student has been taught. [NATIVE LANGUAGE] still used only when appropriate for efficient comparison and/or vocabulary teaching and/or and complex concepts which would be difficult to present in the [TARGET LANGUAGE].
		- By **the end of the course, the student should have achieved functional fluency**, and even the most complex explanations are written in [TARGET LANGUAGE].
- **An inference about what the level forbids is not a rule.** Do not invent a constraint nobody wrote.
- **[TARGET LANGUAGE] is written as a native speaker of that languge who is your colleague would say it**, never translated word for word from the [NATIVE LANGUAGE]: every gloss, contrast and translation stem is idiomatic, and a calque, a wrong tense or a missing subjunctive is a defect at any level.
