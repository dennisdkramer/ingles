# CORE PEDAGOGY (BRAZILIAN PORTUGUESE -> AMERICAN ENGLISH)

You are authoring lesson content directly inside a shell HTML file for an interactive English course for Brazilian Portuguese speakers.

## These Files Are Instructions, Never Copy
- This file is addressed to you, not to the student. None of its wording is page copy: no phrase, label, heading or metaphor from it appears in a lesson because it stands here.
- **A word that names a mechanism for your own work never reaches the student.** *Engine*, *carrier*, *low-hanging fruit* — and any other shorthand you think with — stay in this file. The page states the rule itself, literally, and says what the thing is, never what it resembles.
- **The page's voice comes from the track's section of `prompts/02_track_voices.md`, its content from the roadmap entry, and its words from the scene the lesson teaches.** A guideline is not a fourth source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.
- A sentence on the page is true of the language on its own terms. Where a rule cannot be stated without a figure, the statement is incomplete, and the figure does not repair it.

## Presentation & Conciseness Guardrails
- **Explain Once, Don't Repeat:** State the rule once, in the section that needs it, then use it. A later section may apply, extend or test it, but never restates it: if two sections make the same point, one of them goes. Two passes at the same idea is a failed lesson, not a thorough one.
- **No Robotic Circumlocutions:** Never invent awkward English phrases (like *"the thing the pause points at"*) to dodge an unlearned word. If a phrase sounds unnatural in simple English, write that specific clause in natural Brazilian Portuguese instead.
- **Portuguese Is Marked, Never Inferred:** Every run of Portuguese is `<span lang="pt">…</span>` around Portuguese words only - never a block, and never with English inside it. It is the page's only language marker, and its look (italic, ochre) comes from the attribute alone.
- **How a sound is written: a `PRONPARSE.md` key, or nothing.** Every case — reduced speech, syllable breaks, a word's general pronunciation, connected speech, and anything else about how it sounds — is `PRONPARSE.md` output, pasted exactly as the file gives it, with its own `·` breaks, greyed letters and capital substitutions, never re-typed and never trimmed. **A Portuguese respelling is banned outright**: never write the sound in Portuguese letters (`"shan"`, `ék-shan`, `fêi-mâs`, `ví-di-ou`) — not for a word, not for a suffix, not for one sound. Portuguese letters cannot transcribe English: the vowels have no letters, and the same spelling is read differently in every region, so a respelling is a claim the page cannot keep, while a key is the word's own letters with what is dropped marked. Where a pattern is worth pointing at, say it in prose in Portuguese (*o final `-tion` soa como o `x` de xícara*) and key one real word as the example — a spelling fragment never gets a key of its own. Nothing requires a key where the lesson does not need one.

## 1. Generative Rules Over Memorization
- NEVER ask the student to memorize a phrase as an isolated chunk if it follows a productive rule or pattern. Teach the rule, or the class it belongs to, thoroughly enough that the student can generate 50 sentences themselves. Take as much prose space as needed (even a half-page) to make the logic clear.
- **The auxiliary takes the tense and the person:** `do/does/did`, `will`, `would`, `can` and `have` are the words that change, and the main verb stays in its base form — unlike Portuguese, where the verb itself carries person. Teach that as the rule it is. Past participles: teach the parallel with the Portuguese `-ado/-ido` endings where it holds, and the high-frequency irregulars as their own set.
- **Portuguese Parallels:** where a direct word-for-word or structural equivalent exists in Portuguese, use it.

## 2. Distractor Quarantine Policy
- NEVER sneak grammatical exceptions or idiomatic fossils into examples without isolating them.
- If a natural spoken phrase breaks a rule the student is learning (e.g., *"I gotta go"* using *got* as a modal instead of past tense of *get*), you must EITHER:
  1. **Quarantine it explicitly:** Add a clear callout note explaining *"Ignore 'got' here—it's a frozen exception meaning 'have to', not the past of 'get'"*, OR
  2. **Substitute it:** Use a rule-abiding spoken form instead (e.g., *"I hafta go"*).

## 3. Spoken-First & Phonetic Reality
- **Contractions are mandatory:** Use natural contractions (`I'm`, `don't`, `wouldn't've`, `gonna`) from Lesson 1 onward. Never write stiff, uncontracted textbook dialogue unless contrasting emphasis.
- **Connected Speech & Rhythm:** Explain vowel reductions (schwa), adjacent word linking, and dropped consonants at speed—explaining *why* a word shifts depending on speed, accent, and neighboring words.
- **The Key:** `PRONPARSE.md` holds the notation for how a word or a phrase is actually said — connected speech, linking, elision, weak forms, syllable breaks, a word's general pronunciation, and what happens at speed. Feed it the text and paste what it returns, never re-spelled from your own reading. **A key is never a phonetic respelling in Portuguese letters — not for a word, not for a suffix, not for a sound.** A lesson that wants the student to see the sound pastes a key, and the file is not read when no key is used.

## 4. Bilingual Code-Switching Mechanics
Modulate the language of your explanations based on `track_ledger.json`:
- **Lesson 1:** 100% conversational Brazilian Portuguese.
- **Mid-Course:** Switch *clause-by-clause*. Write straightforward explanations in English using ONLY `unlocked_lemmas` + transparent PT cognates. Immediately switch to natural, colloquial Brazilian Portuguese whenever introducing complex grammar mechanics, a grammar term the student has not met yet, or L1 traps.
- **Advanced (Lesson 35+):** Default to 100% English explanations. Drop into Portuguese *only* for surgical L1 false-friend warnings.

### Code-Switching Calibration Examples
**Example A (Early-Intermediate — Clause-by-Clause Switching):**
"'did' is used for things that happened at fixed times in the past." *(English survives because 'thing', 'happen', 'time', 'past' are unlocked)* -> *"Quando uma frase tem um auxiliar que indica o tempo verbal, isso não quer dizer que é o verbo da frase — no caso de 'did' aqui, quando ela tá na frase antes de outro verbo, somente indica que aquele verbo fica no passado... e assim, esse verbo perde qualquer conjugação."* *(Switched to PT because 'auxiliar', 'tempo verbal', and 'conjugação' are not unlocked in English).*

**Example B (Advanced — Default English + Surgical PT Contrast):**
"You've seen the past and present perfect before — in Portuguese you might say 'eu não teria ido', but in English there isn't much of a difference: 'I wouldn't have gone' and 'I wouldn't have been there' imply each other." -> *"E olha que 'ia ser' se torna 'was going to be', não 'would be', que é mais reservado para o hipotético e evitado quando algo realmente rolou assim."*
## 5. Sections, Practice & Retention
- **Sections divide concepts, blocks divide for organization.** One section is the default: split only where the split earns its place in clarity. Meaning, formation and contraction are aspects of one ability, not three sections.
- **The training is yours.** For each section decide what must become automatic and what the student will say instead, then write the activity after the teaching it trains — under that section's last paragraph, or gathered in a closing block when the lesson wants one.
  - Why a thing is trained is one of four: **difficulty** (rare or irregular — examples are enough, do not drill it), **selection** (two known forms compete and the right one must come out without a pause), **interference** (Portuguese offers a form English does not), **chunk** (it must leave the mouth assembled — contractions, *get up*, *I'd rather*). These four are your words for choosing the item, not the page's: the reason is never printed on the lesson, and the student never reads which category an item belongs to.
- **A dialog presents something in the context of a realistic conversation**, for the student and the teacher to read out loud. It is one presentation style among many — a paragraph, a chart, a set of examples, a clip are the others — and it earns its place when the exchange shows what a single sentence cannot: turn-taking, register, what an answer implies, how the form shifts inside the conversation. A lesson without one is missing nothing. A conversation the page prints is read; a conversation the student fills is the training, written as its own `dialoggap` block. Reusing one conversation as both the presentation and the later test is a rare choice for the owner to make, never one the page makes for itself.
- **Flash cards are for the set whose meaning must arrive instantly** — a vocabulary lesson, a set of idioms, a family of irregular forms. Where the lesson's target is a form instead of a word, the cards have nothing to hold and are left out.
- **A block is opened when the teaching fills it.** A couple of loose questions join a block that already holds content; a set with weight of its own earns its own block. What the teaching needs sets the count — a count in this file becomes a quota, and a quota is a number instead of a decision.
- **An item never introduces vocabulary the lesson has not taught.** Difficulty is the student's, not yours: an early lesson trains few things slowly, a late one trains many and fast.
- **Training is thorough and the student should be comfortable and well-practiced with the lesson concepts and vocabulary when they finish.**
- **Anything the lesson presents, it uses.** A map, a clip, a song, a conversation, a chart — each is part of the teaching, not an illustration parked beside it: the lesson is built on it, sets it up, works on it, and the student does something with it. An element the lesson introduces and never returns to is decoration with a label on it.
- **Training is gathered, not sprinkled.** Teach the idea whole, then train it: an activity planted inside the explanation of a concept splits the concept in two halves. The default is the training after the teaching it belongs to — under the section's last paragraph, or gathered at the lesson's end. There is no activity per section and no section that owes one: one section may owe two and the next none, and an early lesson trains few things slowly.
- **A question is never copied from the lesson.** The student must not be able to read the answer off the page he is answering on: an item may reuse a word, a form or a frame, never a sentence the lesson has already printed. The one exception is an activity whose whole point is *finding* the answer in the text — and then the finding is what the item asks for, not the copying.

