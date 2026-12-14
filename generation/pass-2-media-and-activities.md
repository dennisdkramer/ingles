# PASS 2 — MEDIA, ELEMENTS & TRAINING

*********************
## End-of-Lesson Quiz Generation (Quiz A & Quiz B)

Every lesson requires two end-of-lesson assessments (**Quiz A** and **Quiz B**) covering the concepts taught in Lesson `[LESSON_NUMBER]` at a similar difficulty. Generate them after the main lesson prose is finalized; do not alter or add tangents to the main lesson explanations.

### Quiz artifact

- Write both quizzes as sections in the Pass 2 fragment: `<section id="quiz-a">` followed by `<section id="quiz-b">`. They remain in normal lesson flow; Quiz B immediately follows Quiz A. Mark Quiz B's `<h2>` and every atom inside Quiz B with `data-quiz-b`.
- Each quiz is exactly one canonical keyed activity. Quiz A may use any registered activity type, including a game or media-backed activity. Quiz B uses an unskinned standard activity, except that it may include the canonical street map or a text dialog as described below.
- **Item count and difficulty.** There is no fixed numerical target. Choose the count and difficulty from the coverage needed to demonstrate learning. A 10-item quiz is allowed only when its breadth and difficulty are sufficient that answering every question correctly requires mastery of all the lesson's taught concepts.
- Leave Quiz B's visibility to the shared CSS and engine; do not add the `hidden` attribute, reveal controls, persistence logic, or Complete-related behavior to the fragment.

### 1. Question Mix & Structure
* **70% Current Lesson Targets:** Require active production (L1-to-L2 translation, sentence transformation, or error repair) testing today's grammar, vocabulary, and connected-speech mechanics.
* **30% Spaced Retrieval (`N-1`–`N-3`):** Include 30% of the quiz questions as retrieval items that combine today's target rule with structures from the previous three lessons (`N-1`, `N-2`, `N-3`).

### 2. L1–L2 Interference Trap Integration
<trap_injection_logic>
  <if_traps_provided condition="[ELIGIBLE_TRAPS] is non-empty">
    * **Distribution & Diversity:** Select at least 3 distinct trap `category` items from `[ELIGIBLE_TRAPS]` and weave them across **50% of the quiz questions**.
    * **Recency Weighting:** Prioritize recently unlocked traps, while including at least one earlier foundational trap when the eligible set contains one.
    * **Trap Source:** Use the entry's `trap` text as the interference being tested and its `id` in the teacher diagnostic note.
    * **Anti-Frankenstein Cap:** Embed **at most ONE** trap per question. Never force multiple unrelated traps into the same sentence, and never use a specific lexical trap (e.g., `weren't`) more than once per quiz.
    * **Teacher Diagnostic Note:** Beneath the expected answer for any question containing an embedded trap, include a single compact line listing only the hidden trap(s) for live teacher review:
      `Hidden Trap: [trap id / brief note]`
  </if_traps_provided>
  <else>
    * Proceed with standard quiz generation using only Section 1 (Question Mix & Structure) and Section 3 (Concept and Difficulty Alignment), with no L1 trap injection or diagnostic trap tags.
  </else>
</trap_injection_logic>

### 3. Concept and Difficulty Alignment (Quiz A vs. Quiz B)
* Generate **Quiz A** for initial post-lesson completion and **Quiz B** as a second assessment of the same ideas for live teacher-led remediation. Quiz B must cover the same concepts as Quiz A at a similar difficulty; it need not use the same activity type, item count, item order, or a one-to-one item mapping.
* **Quiz A presentation.** Quiz A may use any registered activity type, including a game, map, song, audio clip, video clip, or dialog, provided the activity remains a valid keyed assessment.
* **Quiz B presentation.** Quiz B uses an intelligently authored unskinned standard activity. Do not copy Quiz A's game or media and merely remove its skin or change its questions.
  * If Quiz A uses a game, author a different standard activity that assesses the same concepts at a similar difficulty. Do not reproduce the game's items with the skin removed.
  * If Quiz A uses a song, audio clip, or video clip, author a standard text question/answer activity on the same concepts. Do not fetch or reuse media in Quiz B.
  * If Quiz A uses the canonical street map, Quiz B may include its own copy of the same canonical map with new questions.
  * If Quiz A uses a text dialog, Quiz B may use a new dialog with different lines that preserve the same concepts and difficulty.
* **Carrier frame.** Retain mandatory target vocabulary or collocations when they are part of the concept, but change the scenario, subjects, and surrounding context so Quiz B is not a surface copy of Quiz A.
****************************
## Job

Turn the Pass-1 fragment into the complete teaching content of the lesson. Choose and integrate the elements and activities that make the lesson work, and write or revise the prose around them. The output is another HTML fragment: Pass 3 wraps it in the shell and owns all layout.

## Read/write boundary

Read only:

- the lesson's `*.pass1.html` checkpoint;
- this file and `generation/language-rules.md`;
- `tracks/<track>/voice.md` for a track lesson, or `tracks/Track Templates/voice.md` for lesson 00; use its `[TARGET LANGUAGE]`, `[TARGET LOCALE]`, `[NATIVE LANGUAGE]`, and `[NATIVE LOCALE]` tokens directly;
- for a track lesson, the roadmap extract: Call `node generation/roadmap-entry.mjs tracks/<track> <NN> --pass=2`. It returns only the current lesson's `Clip:` line and the `Concepts:` lines for `N-1` through `N-3`, in that order. Lesson 00 skips the roadmap call and uses the Pass-1 checkpoint and the user-supplied lesson prompt as its source of truth;
 **Respect Pass 1** - The `Concepts:` lines are retrieval tags only. If Pass 1's taught concepts differ from them, follow Pass 1; do not use roadmap tags to add or redirect teaching;
- the track's `track_ledger.json` `lessons` map, including the current lesson's Pass-1 vocabulary;
- for a track lesson, `tracks/<track>/l1_traps.json` if it exists. `[ELIGIBLE_TRAPS]` is the array of entries whose `unlock_lesson` is less than or equal to the current lesson number; if the file is absent or no entries qualify, it is empty. Lesson 00 has no trap map;
- `generation/media/clips.json`, and `generation/media/clip-pools.json` / `generation/media/clip-patterns.json` when searching for a clip;
- Only when adding more displayed pronunciation: `## [TARGET LANGUAGE] - [NATIVE LANGUAGE]` section of `generation/pronunciation-rules.md` (for example, `## [American English - Brazilian Portuguese]`); if no matching section exists, write no pronunciation markup.
- `generation/media/clip.mjs`, `generation/media/audio.mjs`, and `generation/media/AUDIO.md` when acquiring or registering media. Pass `clip.mjs` the canonical `--track=<track>` for asset identity and `--target-locale=<[TARGET LOCALE]>` so captions, audio, and transcript matching use the track's language; `audio.mjs` needs no language flag;
- `generation/elements/index.json` and `generation/elements/element.mjs`. At the start of Pass 2, run `node generation/elements/element.mjs --list` and read `id`, `common_name`, and `usage` for every registry entry, including the field map appended to each usage string. Do not read full entries for unchosen items. After the selection gate below, run `node generation/elements/element.mjs --id=<id>` to read only the chosen entry's `parent`, `versions`, and `optional_subelements` fields and obtain its complete markup. The index is the only element/markup source;
- Registry mechanics: `entry_type: "markup_item"` and `inclusion_possibility: false` are not lesson elements. Do not select `percentage-ring`; it is registered only as a DO NOT USE reminder;
- `generation/layout-topology.md` only at the topology handoff, after the fragment's content is complete.

Write:

- the WIP HTML: `tracks/<track>/lessons/lesson_<NN>.pass2.wip.html` for a track lesson, or `tracks/Track Templates/lessons/lesson_00_<slug>.pass2.wip.html` for lesson 00, leaving the Pass-1 checkpoint untouched;
- at handoff, the topology seed beside the WIP: `lesson_<NN>.pass2.layout.wip` or `lesson_00_<slug>.pass2.layout.wip`;
- at handoff, the words file beside the WIP: `lesson_<NN>.pass2.words.json` or `lesson_00_<slug>.pass2.words.json`, written with the editor (UTF-8, no BOM);
- new media and their manifest entries, through the media tools.

Do not read other lessons, existing lesson pages, engines, or search the repository for precedent. The Capability Map is retired and is not an input. Network access is through the named media tools, not arbitrary browsing.

## Fragment boundaries

Do not emit `rows`, `row`, `block`, `qgrid`, `page-container`, `content-area`, `itemrow`, `panel`, `card`, `data-look`, `data-span`, `data-fit`, or `data-layout` unless a registry entry explicitly requires one as content. The quiz `<section>` containers are content, not shell.

Do not emit document shell tags (`html`, `head`, `body`, `main`, and the like), scripts, styles, or free-form inline layout styles. Registry examples may use their named custom properties, including `--gap-w`, `--lines`, `--flip-h`, `--map-w`, `--pct`, `--score`, `--w`, `--bar-h`, `--a`, `--b`, `--at`, and `--now`; canonical SVG paint and the registry comic's required width/height attributes are content, not layout.

## Editing the Pass-1 draft

Preserve what works, but do not preserve a weak draft out of sunk cost. Fix errors, split or merge sections, remove redundant headings, and rewrite where the teaching is unclear. A bad Pass-2 result can be discarded and rebuilt from the clean Pass-1 checkpoint.

Every sentence added or changed follows `generation/language-rules.md` and the track voice. Expand only where the reader gains something usable: another example, an exception, a contrast, or the sentence that sets an element up and the paragraph that works on what it showed. Never pad to fill a future cell.
- **Sections divide concepts and have `<h2>` headers, blocks divide for organization and have `<h3>` headers.** One section is the default: split only where the split earns its place in clarity. Meaning, formation and contraction may be aspects of a single concept. An entire verb tense and its uses and conjugations may be a single 'concept'/section, they earn division only when defensibly taught better independently/separately than connectedly. No lesson should have more than four teaching sections, plus the two required quiz sections.

## Authoring order and selection gate

Pass 2 has three responsibilities: teaching/assessment content, media/visual presentation, and the Pass 3 handoff.
Do not run them as three independent passes over the lesson.
Use this order:

1. **Establish the teaching and assessment contract.** Read the allowed lesson inputs and the registry catalog first.
   Fix the target constructs, intended student operation, difficulty, target locale/dialect, vocabulary, traps, and item counts before choosing presentation.
   Sketch the Quiz A/B concept-and-difficulty blueprint now, but do not author quiz items yet.
2. **Build the main teaching and training content.** Revise the Pass-1 prose and integrate the media and activities the teaching needs.
   Complete the selection gate below before reading any selected entry's full markup.
3. **Author Quiz A and Quiz B after the main prose is stable.** Derive them from what the finished lesson actually teaches.
   Apply the same selection gate to Quiz A's presentation and Quiz B's standard activity and markup.
4. **Audit language and assessment before structure.** Confirm that the chosen presentation has not changed the construct, operation, difficulty, dialect, vocabulary load, or answer requirements, except for the explicit Quiz B presentation transformations above.
5. **Do the topology handoff last.** Pass 3 owns the surrounding layout.

### Selection gate: lock content and operation before presentation

Before selecting an activity type, game, version, or visual treatment, make an internal brief, not part of the student fragment, containing:

- the target construct and intended student operation;
- the item count and intended difficulty;
- the target locale/dialect and permitted vocabulary;
- trap and spaced-retrieval requirements;
- accepted answers and, for Quiz B, the Quiz A concepts and difficulty it must cover;
- the teaching reason for considering the presentation.

Only after that brief is complete may you run `node generation/elements/element.mjs --id=<id>` and read the selected entry's full instructions and markup.
The registry supplies presentation options; it never sets the lesson's teaching targets, difficulty, dialect, or assessed operation.

A game or visual treatment is allowed only when removing the skin would leave the same items, student operation, answers, and difficulty.
If it would not, use the plain activity or element.
A game must never turn production into recognition, add untaught language or instructions, or change the assessed concepts or difficulty merely because the skin supports a different interaction.

## Media and elements

An element is optional. Add one only when it does teaching work that the prose alone cannot do as well. There is no quota and no required mix.

Every element is integrated: the prose before it says what to notice, and the prose after it uses what the element showed. An element the lesson never returns to is decoration.

## Video/Audio Clips

Use the roadmap's `Clip:` brief first. If it is `—`, no roadmap clip is required. Otherwise it may name an existing clip or describe the media to find; it is the default, not a quota.

At most **one supplemental media item total**—one clip or one song—may follow it, and only when a specific artifact immediately comes to mind as materially improving the lesson. Use one normal acquisition route. If the source, file, or integration resists, drop the optional item and keep the lesson as it stands; do not hunt for alternates.

A missing or broken roadmap clip is a repair case, not a supplemental slot: use the ordinary replacement search. No lesson exceeds two clips and two audio files. A clip window is a coherent exchange, not a fixed duration; audio length follows the selected lyric lines.

- **Clips.** Acquire through `generation/media/clip.mjs`; it writes `assets/clips/<track>/<slug>.mp4` and registers the clip in `generation/media/clips.json`. Quote the transcript exactly from the manifest. Choose `subs`, `dialog`, or `none` for a teaching reason: introductory lessons print the words; `none` belongs to a lesson about sound or delivery.
  - Search with `node generation/media/clip.mjs --pool=<show> --concept=<slug> --target-locale=<[TARGET LOCALE]>` only when both the pool and a `clip-patterns.json` entry for the concept exist. Otherwise use `--find-source="<query>"`, then `--source=<id> --finds="<words>"`; never invent a pattern.
  - Cut with `node generation/media/clip.mjs --source=<id> --line=<n> --track=tracks/<track> --out=<slug> --mode=<subs|dialog|none> --target-locale=<[TARGET LOCALE]>`. `--mode=dialog` needs named speakers (`--sp` or captions); otherwise use `subs`. The model chooses the window for the authored lesson; there are no pace or vocabulary gates.
- **Songs.** Use a real song and artist whose actual words carry the point, acquired through `generation/media/audio.mjs`. It writes `assets/audio/<name>.mp3` and embeds provenance in the file's own tags; do not create a repository provenance table.
  - Search with `node generation/media/audio.mjs --search="<artist> <song>"` without `--out` to inspect the pairing, then rerun with `--out=<name> --lrc-id=<id> --lines=<first>,<count>` or `--finds="<line words>" --count=<n>`.
  - For Commons or local audio, use `--file="File:<name>"` with `--lyrics="line|line"` (and `--times=` when needed), or `--in=<path>` with `--lrc-id`/`--lrc-file`. `audio.mjs` has no language flag; verify the recording and sheet language before use.
  - Name what to hear before the player, then work on the line after it. Run reduced or linked lyric words through the matching pair section of `generation/pronunciation-rules.md` when it exists. Never invent a recording, lyric, or credit.

## Other elements

- **Dialog.** A dialog is one presentation style among many, not an obligation. Set it up, use its lines, and return to it. A `dialoggap` built from the same conversation would print its answers above it; reuse one conversation for both only when the owner explicitly asks for that. Use the registry `dialog` entry for display/transcripts and `dialoggap` for missing turns.
- **Maps.** Use only the canonical `street-map` registry entry, including its complete SVG. Do not invent map geography or a second map. The keyed `map-response` activity is dropped; do not author its tick overlay. Registry `image/media figure`, `set/grid`, `plain/numbered sequence`, `reveal panel`, and `folded section` entries do not exist and must not be invented.
- **Pair and POS.** Pair contrast is complete Pass-2 markup; Pass 3 must not rebuild it. Parts of speech is active, with the recipient arrow as version `a` only for direct/indirect-object teaching.

## Training and activities


- **Flash cards are for the set whose meaning must arrive instantly** — a vocabulary lesson, a set of idioms, a family of irregular forms. Where the lesson's target is a form instead of a word, the cards have nothing to hold and are left out.
- **A block is opened when the teaching fills it.** A few loose questions join a block that already holds content; your decision about what the teaching needs sets the count, there is no quota or limit.
- **An item never introduces vocabulary the lesson has not taught.** 
- **Training is thorough and the student should be comfortable and well-practiced with the lesson concepts and vocabulary when they finish.**
- **A question is never copied from the lesson.** The student must not be able to read the answer off the page he is answering on: an item may reuse a word, a form or a frame, never a sentence the lesson has already printed. The one exception is an activity whose whole point is *finding* the answer in the text — and then the finding is what the item asks for, not the copying.
Add training where it helps the student make the language automatic. Placement follows the teaching: immediately after a point that must be secured before moving on, after a group of related points, or at the end of the lesson. Two concepts may also be taught back-to-back without interruption when the contrast is the point.

Choose the activity by what the student must do:

| type | what the student does |
|---|---|
| `fill` | types the exact form into the sentence that needs it |
| `mc` | chooses the one right answer among the wrong ones |
| `matching` | pairs each item with its meaning from one shared pool |
| `chunks` | rebuilds a sentence from its pieces |
| `correction` | finds the wrong word and writes the sentence again |
| `translation` | moves the taught meaning between the native and target languages |
| `dictation` | hears a sentence and writes it down |
| `dialoggap` | supplies turns in a conversation |
| `flip` | recalls single words or short phrases |
| `chartanswer` | answers row-by-row in a chart with keyed gaps |
| `strip-panel-gaps` | answers questions or wires another activity from the four registry comic panels |

An exercise normally has one dominant activity type so the directions and the student's operation stay stable, but mixing is allowed when it serves one coherent purpose. For example, a substantial set of multiple-choice items may end with two open responses that consolidate the same point. Do not alternate types at random, and do not create a thin exercise in its own block just to hold one item. Number each coherent exercise from `1.`.

Use the canonical item markup, not a remembered approximation. A `.qitem` holds one item; number it with `.qnum`. A gap or written field carries its accepted answer in `data-answer` (`|` between alternatives); a radio/checkbox item carries `data-a` naming the correct input's `value`. Use `--gap-w` at about 1.3× the longest accepted answer. When a game is pedagogically useful, select its registry row and emit its complete `.game` shell and ordinary answer content; never author `.g4-*` internals, and do not leave game-skin selection to Pass 3.

Pass 3 decides the surrounding block, rows, cells, grids, and looks. Write the activity's content and item markup, not its page layout. For pair and game entries, Pass 2 already emits the complete internal markup; Pass 3's later work is limited to surrounding block styling. For a game in a quiz section, set `data-retry="0"`; training leaves the default. Authored game content remains the real answer key and the no-JS fallback.

An item uses only language the lesson has taught. It never asks the student to copy a sentence already printed on the page; a meaning question about a printed line is valid, and so is an exercise whose purpose is to find something in the text.

## Topology handoff

Do this after the fragment's content is stable, and before the completion command.

1. Read `generation/layout-topology.md`.
2. Leave `h1`, `h2`, and `h3` unmarked. Mark atoms with an empty `data-atom`
   according to the registry atom boundaries in `generation/layout-topology.md`:
   the whole timeline, the comic wrapper, each whole game, each pair, matching,
   chart-answer, chart/table, dialog, flip, map, and tense figure is one atom;
   an ordinary `.qitem` activity is one atom per item; a bar chart uses one atom
   per `.bar-row`; and media/transcript groupings follow their entry. Never mark
   individual game qitems, comic SVGs, or other composite internals, and never
   nest atoms. A grouping wrapper that must move as one object carries the only
   `data-atom`; otherwise leave the wrapper unmarked and mark its children.
   Every atom inside Quiz B also carries `data-quiz-b`.
3. Run `python generation/topology_seed.py ids <the WIP HTML>`. It replaces the
   markers with `data-lid` and prints the ID/text crosswalk. If it reports a
   boundary error, repair the HTML and rerun it. Existing IDs are preserved; do not
   renumber them by hand.
4. Write the WIP seed using that crosswalk and the section-order and relationship
   notation in `generation/layout-topology.md`: `lesson_<NN>.pass2.layout.wip`
   for a track lesson or `lesson_00_<slug>.pass2.layout.wip` for lesson 00.
   A section with no atoms gets no block. Constrain only relationships that are
   pedagogically necessary: linguistic relationships and referential language
   whose meaning depends on relative position (for example this/that,
   above/below, former/latter, left/right). Use topology for hard row/stack/order
   and relation lines for softer adjacency/proximity. Do not add relationships
   merely to preserve source order or fill the seed; an atom omitted from the
   seed is intentionally free. Use topology groups for row/stack/sequence
   structure and relation lines for adjacency, proximity, or sequence constraints.
   Numbered sequences and any order the student must read must be expressed.
5. Run `python generation/topology_seed.py build --check --html <WIP HTML> --seed <WIP seed>`
   to check the pair. Repair any reported reference, section, or nesting error
   before continuing.

The completion helper repeats the atom and seed checks and writes the JSON record
as part of a successful promotion. A missing or invalid seed leaves the WIP files
unpromoted.

## End-of-pass audit

First use the editor (UTF-8, no BOM) to write `lesson_<NN>.pass2.words.json` (or `lesson_00_<slug>.pass2.words.json`) beside the WIP fragment. It contains a JSON array of the vocabulary this pass adds (`["new", "words"]`; use `[]` when it adds none). Then run the audit through the completion helper:

```
python generation/checks/complete_pass2.py <track-directory> <lesson-number> --words-file <words-file-path>
```

Use `tracks/Track Templates 00` as the track directory for lesson 00, with the lesson-00 words file. For a track lesson, use that track's directory and normal lesson number.

The helper audits `lesson_<NN>.pass2.wip.html` for answer keys, self-answering items, and shell/layout constructs, and it compiles the WIP topology seed against the WIP atom IDs. It does not re-check media: the acquisition tools validate a clip or recording when it is added, and the page verification checks that referenced local files exist. After both checks pass, the helper attempts the vocabulary ledger update, then promotes the HTML and seed and writes `lesson_<NN>.pass2.layout.json`. It deletes the temporary words file only after that promotion. PowerShell receives only a file path, so it never parses the JSON. A failure leaves the WIP and words files in place for repair. For its Pass-2 inputs, Pass 3 reads only the promoted files.

Then confirm by reading what a script cannot judge: every activity preserves its locked operation, difficulty, locale/dialect, and answer requirements, except for the explicit Quiz B presentation transformations above; every game or visual treatment passes the selection gate; every element is set up and used; every item uses language the lesson taught; lyric quotations match their source; and the prose matches `generation/language-rules.md` and the track voice. Every selected registry element was emitted from its entry; all `[[...]]` placeholders were replaced with lesson-specific values.

If the draft is weak, rebuild it from the Pass-1 checkpoint rather than layering repairs on repairs.

## Handoff

Write the WIP fragment beside the Pass-1 checkpoint (`lesson_<NN>.pass2.wip.html` or `lesson_00_<slug>.pass2.wip.html`) and its matching `.layout.wip` seed at handoff. Report the elements added, any media registered, and any substantial prose changes. Pass 3 reads the promoted `.pass2.html` and `.pass2.layout.json`, wraps the fragment in the shell, and produces the final page.