---
disabled: true
---
# CLINE COURSE AUTHORING WORKFLOW

## File Path & Naming Conventions
- **Root Shell Template:** `_shell.html` (in workspace root)
- **Track Root:** `<track>/` (in workspace root, where `<track>` is `kids`, `business`, or `adult`)
- **Roadmap:** `<track>/roadmap.md`
- **State Ledger:** `<track>/track_ledger.json`
- **Target Lesson HTML:** `<track>/lessons/lesson_<NN>.html` (zero-padded to 2 digits, e.g. `lesson_01.html`)

## Strict File-Access Boundary (ZERO EXPLORATION)
- **ONLY** the inputs named in Step 1, `_shell.html`, and the lesson you are writing.
- **NEVER** read, search for, glob or open a `.css` file, a `.js` file, `lessons.json`, a sibling lesson, or anything else on disk: whatever their content would answer is answered by the files Step 1 names.
- **DO NOT** cut a recording, fetch a clip or draw a map — those are assets, and pass 2 makes them. Leave the directive where the asset belongs; its format and the fields it carries are `prompts/03_interactive_blocks.md`'s. **Everything else you build yourself**, as real markup for the block it sits in, because you are the pass that knows what the section teaches.

## Track Placeholder Mappings
When populating `_shell.html` placeholders, use these exact values per track:
- `kids` -> `{{TRACK_TITLE}}`: `Kids`, `{{TRACK_UPPER}}`: `KIDS`
- `business` -> `{{TRACK_TITLE}}`: `Business`, `{{TRACK_UPPER}}`: `BUSINESS`
- `adult` -> `{{TRACK_TITLE}}`: `Adult`, `{{TRACK_UPPER}}`: `ADULT`
- `{{L}}`: Lesson number (unpadded integer, e.g., `1`, `12`)
- `{{LESSON_TITLE}}`: **Generate this title yourself** from the entry `qa/entry.mjs` printed for this lesson — its concept, its context and the register/voice of `<track>` (punchy/playful for `kids`, sharp/practical for `business`, candid/street-smart for `adult`). Do NOT look up titles in external files.

---

## Execution Pipeline (Run Automatically on Every Lesson Request)

### 1. Resolve Target & Load Pedagogical Context
- Read ONLY these inputs:
  1. `<track>/track_ledger.json`
  2. `node qa/entry.mjs <track> <NN>` — the roadmap's headings (so a lesson can reference and build on any other lesson by name) and the full entry for this lesson. Never open `<track>/roadmap.md` itself.
  3. `prompts/01_pedagogical_core.md`
  4. `prompts/02_track_voices.md` `<TRACK>` section ONLY
  5. `prompts/03_interactive_blocks.md`
  6. `PRONPARSE.md`, and only when you are putting a key from it on the page
  7. `node qa/spec.mjs` — the markup of every activity block and every control, read from the capability map. Run it before you write training, and copy the block it prints.
- If no lesson number was specified in the user prompt, use `current_lesson` from `<track>/track_ledger.json` (`node qa/entry.mjs <track> --next` prints the entry it points at).
- `unlocked_lemmas` is what the course has already taught: use those words freely, review them, build on them, but never teach them again as new material. The lesson's `Vocabulary:` line in the roadmap is the plan, not a limit - teach the words the lesson actually needs, and record them in step 4.
- `lessons` holds the words each lesson added, keyed by lesson number, so the recent end of the course is visible. Bring words -as they fit naturally - from the most recent entries back into later English prose and example sentences, in new contexts, so the student meets them again - exposure only: never re-explain, re-define, gloss or drill them. Where `lessons` has no entries yet, `unlocked_lemmas` is the record.

### 2. Initialize Shell & Replace Placeholders
- Check if `<track>/lessons/lesson_<NN>.html` exists.
- If it does **not** exist, create `<track>/lessons/` if needed and copy `_shell.html` from the workspace root to `<track>/lessons/lesson_<NN>.html`.
- Generate a fitting, track-appropriate `{{LESSON_TITLE}}` from the roadmap entry for Lesson `{{L}}`, then replace `{{TRACK_TITLE}}`, `{{TRACK_UPPER}}`, `{{L}}`, and `{{LESSON_TITLE}}` in `<track>/lessons/lesson_<NN>.html`.

### 3. Author Lesson Content Directly into Shell HTML
- Locate the main `<h1>` tag in `<track>/lessons/lesson_<NN>.html` (after replacing `{{LESSON_TITLE}}`) and insert all authored lesson content immediately below the closing `</h1>` tag.
- **One editor call per section, never one per block.** A lesson is written section by section — each call writes a whole `<section>` with its blocks, activities and headings in it — because every extra call is another model round-trip and a lesson written block by block costs thirty of them. Never delete a draft and start again: repair it in place.
- **Split by high-level concept, not by what you can name.** One section is the default: Split only where the split earns its place in clarity. Meaning, formation and contraction are aspects of one ability, not three sections: teach *to be* as one thing he can use, and let am/is/are and I'm/he's sit inside it - Section divisions are conceptual, block divisions are organizational. **A headline you write is not by itself a new section**: those headlines may be used as they stand, rewritten, or omitted, depending on how the content is grouped and organised.
- Strictly follow every teaching rule in `prompts/01_pedagogical_core.md`.
- **These instructions are not page copy.** No phrase, label or metaphor from this file, from `prompts/`, or from a routine of your own reaches the student: where a heading or a sentence names the mechanism for you (*engine*, *carrier*, *low-hanging fruit*), the page states the rule itself, in the words the student will say, and a figure standing in for the statement is a defect. The lesson's voice is `prompts/02_track_voices.md`, its content is the roadmap entry, and its words are the scene it teaches.
- **Keep Deep L1 Traps in Portuguese:** a contrast or a trap the student has in Portuguese stays in natural Portuguese.
  - **Portuguese is always marked:** every run of Portuguese text sits in `<span lang="pt">…</span>` - spans only, never a block, and the span covers Portuguese words only. English is never written inside it: when you rewrite a sentence, close the span around the Portuguese that remains and leave the English outside. The look is automatic (italic, ochre) - no class, no other attribute.
  - **How a sound is written: a `PRONPARSE.md` key, or nothing.** Every case — reduced speech, syllable breaks, a word's general pronunciation, connected speech, and anything else about how it sounds — is `PRONPARSE.md` output, pasted exactly as the file gives it, with its own `·` breaks, greyed letters and capital substitutions, never re-typed, never trimmed. **Portuguese respelling is banned**: no `"shan"`, no `ék-shan`, no `fêi-mâs`, no `ví-di-ou` — not for a word, not for a suffix, not for one sound. Portuguese letters cannot transcribe English (the vowels have no letters, and every spelling reads differently in each region), so a respelling is a claim the page cannot keep. Where a pattern is worth pointing out, say it in prose in Portuguese (`o final -tion soa como o x de xícara`) and key one real word as the example; a spelling fragment never gets a key of its own. Nothing requires a key where the lesson does not need one.
  - **Convert Logic, Rules & Transitions in Place:** write **structural rule explanations, cause-and-effect logic, and section transitions** in complete, sensible English (using ONLY `unlocked_lemmas` + transparent cognates). The English ratio rises with the lesson number by the gradient in `LESSON_GENERATOR.md`, and `audit_draft.py` fails the page below it.
  - **Never Use Filler or Broken Fragments. Never use figurative speech to explain a concept:** Every English heading (`<h2>`/`<h3>`) must be a complete, grammatical phrase (e.g., *"How It Sounds in Fast Speech"*). Never paste in example sentences just to raise the English word count.
- **An item carries classes, never presentation.** A look the sheet draws is a class: `.qitem` centres its stem and its answer together, `.center` centres a line, `.pair-stack.center` centres a pair, `.flip-grid` is the card grid, `.face` centres a card. A `style` attribute holding `text-align`, `display:flex`, a column template or a centring margin is a look the builder will not carry — the markup it copies is honoured and its styling is not — so the page renders differently from the specimen it came from. Write the class; a length the component reads (`--gap-w`, `--clip-w`, `--flip-h`, `--rows`) is content and stays on the element. `node qa/checks.mjs check2` counts what is left over.
- **The training is yours:** pedagogical choices belong to this pass, never to the renderer. The lesson owes activities that train its concepts and vocabulary **as appropriate** — as many as it takes for the student to have learned the content and be able to use it. **Every section holds something worth making automatic; what you decide is where its training goes** — gathered after the teaching it trains: under that section's last paragraph, or at the end of the lesson with the rest. An activity planted inside the explanation of an idea splits the idea in two, so it is never planted there; there is no activity per section and no section that owes one.
  - Why a thing is trained is one of the four `prompts/01_pedagogical_core.md` names — difficulty, selection, interference, chunk — and the reason is a decision you make before you write the item: it tells you what kind of item to write. **It is never written on the page.** No `Fill.`/`Pick.` label and no `Selection:`/`Interference:`/`Chunk:` line stands above a block: the student is answering the item, not being told which category it belongs to, and naming the difficulty level is how the builder understands the training, not teaching. A point can have more than one reason at once, and a point with no reason is a point that will not be trained carefully.
  - Write each activity where it belongs, as a block of its own: the `.block`, its `<h3>`, its items and their keys, copied from `node qa/spec.mjs` (`prompts/03_interactive_blocks.md` says which type and how it is paced). The block is yours; the rows and cells around it are pass 2's, so write no `.rows` and no wrapper `<div>`. Never name a game: a game is a skin over an activity, and the renderer reskins one where it fits.
  - Difficulty is the student's, not yours: an early lesson trains few things slowly, a late one trains many and fast, and an item that needs vocabulary this lesson has not taught is a bad item at any level.
- Match the explainer register and target English style defined for `<track>` in `prompts/02_track_voices.md`.
- Follow `prompts/03_interactive_blocks.md`:
  - You **MUST** make the training thorough: activities as appropriate, a closing practice when the lesson wants one. There is no count, no quota, no owed game, no owed dialog, and no section that owes an activity — the student should be comfortable and well-practiced with the lesson concepts and vocabulary when they finish. Gather the training after the teaching it belongs to, and never plant an activity inside the explanation of an idea.
  - Whenever the lesson uses a song, you **MUST** name the real song/artist, quote the exact target lyrics with a `PRONPARSE.md` key over the reduced words, and insert a `<!-- MUSIC_HERE -->` directive block (never write vague prose teasers). A song and a clip are recommendations, not requirements: they are used where they are genuinely useful and well integrated, and a lesson that teaches its point without them is missing nothing. When a song is used and no usable recording turns up, its block still ships: the player is swapped for a link carrying the quoted line's start time, the lyrics are written out with no `data-t`, and the credit line says where the song came from — never invent a recording.
- Explicitly connect new material to what earlier lessons taught, where relevant: the headings `qa/entry.mjs` printed name what each lesson was about, and `unlocked_lemmas` is the vocabulary the course already owns.

### 4. Record the Vocabulary
- Before the audit, write the English words this lesson actually teaches into `<track>/track_ledger.json`. One command does it — put this lesson's words in the list and run it as it stands:
  `python -c "import io,json;p='<track>/track_ledger.json';d=json.load(io.open(p,encoding='utf-8'));w=[<the words>];d['lessons'][str(<NN>)]=w;d['unlocked_lemmas']=sorted(set(d['unlocked_lemmas'])|set(w));d['current_lesson']=<NN>+1;io.open(p,'w',encoding='utf-8').write(json.dumps(d,indent=2)+'\n')"`
- The ledger holds `track`, `current_lesson`, `unlocked_lemmas` and `lessons`, and nothing else.

### 4b. Present the Vocabulary
- **There is no cap.** A lesson's list is as long as the lesson needs, and a closed system — the pronouns, the numbers, the irregular past — is taught whole in the lesson that introduces it, because a paradigm learned in halves is learned wrong.
- **A set the student reads as a set is a chart.** Words beside their translation, the options an activity draws from, a table the lesson explains a paragraph later, a reference the student comes back to — any number of columns, any number of rows, one cell. What a chart owes the page is a reason to be there: stated beside it, above it, or in the lesson's own promise to explain it. A chart standing with no reason anywhere on the page is the thing to fix.
- **A chart is as wide as its columns' contents, never wider.** A column holds what the column is for — a word, a form, an example — so a chart of one-word columns is a narrow chart, and it stands beside the prose that reads it, not alone in a row. A cell is never widened by parking an explanation in it: the sentence that explains the chart stands outside it, above or beside.
- **A chart is never pinned to its content.** No `data-fit`: the solver sizes the cell the chart stands in, and a chart nailed to its own width takes its row down with it — the prose beside it is crushed to two or three words a line and the section reads as a ribbon down the middle of the page. A chart of words and a chart of sentences are placed the same way; only what the columns hold differs.

### 5. Run Deterministic Audit (Mandatory Loop)
- Execute in terminal, passing the lesson number because `current_lesson` has already moved on:
  `python scripts/audit_draft.py <track>/lessons/lesson_<NN>.html <track>/track_ledger.json <NN>`
- If `audit_draft.py` exits with an error (`FAIL` on missing `MUSIC_HERE`, insufficient English headings, `English prose ratio below minimum`):
  - Fix the exact issue reported in `<track>/lessons/lesson_<NN>.html`:
    - If English sits inside a `lang="pt"` span it is counted as Portuguese - close the span around the Portuguese words and leave the English outside it.
    - If `en_ratio` is too low, convert additional straightforward Portuguese rule sentences **in place** inside existing paragraphs (leaving pronunciation/L1-trap paragraphs in Portuguese).
  - Re-run `audit_draft.py` until it exits cleanly with `PASS`.
- If the audit changed which words the lesson teaches, correct `unlocked_lemmas` before finishing.
