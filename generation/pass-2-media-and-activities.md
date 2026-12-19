# PASS 2 — MEDIA, ELEMENTS & TRAINING

## Step 1 - Final Language Items

<!-- REVIEW INVARIANT KEY: PASS2_L1_DIFFICULTIES — one-time interference/difficulty analysis tied to the lesson's taught concepts; feeds quiz design and trap selection. -->
Read and understand the taught concepts of the lesson - consider the difficulties that a learner who speaks [NATIVE LANGUAGE] often has has with this lesson's content. 


## Quiz - Every lesson requires a comprehensive quiz
Write an exhaustive quiz which truly tests the understanding and ability of the student. Each quiz contains at least 16 keyed answers. Quiz A and Quiz B contain no games.
- For each activity/block that you author which tests a given idea or ability, author it into a penultimate section that this pass adds to the page called "Quiz B"(h2 title) and label it`<section id="quiz-b">`. Author a sister version of each quiz A item - which tests the same concept or core vocabulary item, but with an independently generated phrase/question/options (never a copy) - into a section which this pass also adds to the page directly above Quiz B `<section id="quiz-a">`and label the section "Quiz A". 
Retain mandatory target vocabulary or collocations when they are part of the concept, but change the scenario, subjects, and surrounding context so Quiz B is not a surface copy of Quiz A
- Mark Quiz B on the section element itself: `<section id="quiz-b" data-quiz-b>`. Do not mark its children.
### 2. L1–L2 Interference Trap Integration
<!-- REVIEW INVARIANT KEY: PASS2_TRAP_PLAN — one-time selection and weighting of trap categories across quiz items; [ELIGIBLE_TRAPS] itself is source-derived and re-readable. -->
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




### 1. 70/30 Spaced Retrieval :** Include 30% of the quiz questions as retrieval items that combine today's target rule with structures from the previous three lessons (`N-1`, `N-2`, `N-3`).
* Generate **Quiz A** for initial post-lesson completion and **Quiz B** as a second assessment of the same ideas for live teacher-led remediation. Quiz B must cover the same concepts as Quiz A at a similar difficulty; it need not use the same activity type, item count, item order, or a one-to-one item mapping.
* **Quiz A presentation.** Quiz A may use any registered activity type, including a map, song, audio clip, video clip, or dialog, provided the activity remains a valid keyed assessment. It never contains a game and must contain at least 16 keyed answers.
  * If Quiz A uses a song, audio clip, or video clip, author a standard text question/answer activity on the same concepts. Do not fetch or reuse media in Quiz B.
  * If Quiz A uses the canonical street map, Quiz B may include its own copy of the same canonical map with new questions.
  * If Quiz A uses a text dialog, Quiz B may use a new dialog with different lines that preserve the same concepts and difficulty.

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
- `generation/elements/element.mjs` (the registry reader; `generation/elements/index.json` is its data file). After the blueprint in the authoring order below, run `node generation/elements/element.mjs --id=prompt,response,containers` and read those objects before authoring Quiz A and Quiz B items. After the quiz step, run `node generation/elements/element.mjs --id=games` for the compact game options and `--id=options` for the name and usage of the remaining activities and elements not already consumed (no prompt, response, containers, or games). Do not read full entries for unchosen items. After the selection gate below, run `node generation/elements/element.mjs --id=<id>` to receive the selected entry's complete instructions and markup. For `tense-axis`, add `--tense=<tense> --sentence="..."` and optional `--gloss-before`/`--gloss-now` to resolve every top-level form's markup. The helper is the only element/markup source;
- Registry mechanics: `prompt`, `response`, `containers`, `standalone`, and `elements` are top-level catalogs. `listen-button` is a markup item, not a lesson element. Entries with `game: true` are games; run `node generation/elements/element.mjs --id=games` for the compact list, use at most one per lesson only in a training section (never Quiz A or Quiz B), and read its full entry with `--id=<id>` after the selection gate;


## Fragment boundaries

Do not emit `rows`, `row`, `block`, `qgrid`, `page-container`, `content-area`, `itemrow`, `panel`, `card`, `data-look`, `data-span`, `data-fit`, or `data-layout` unless a registry entry explicitly requires one as content. The quiz `<section>` containers are content, not shell.

Do not emit document shell tags (`html`, `head`, `body`, `main`, and the like), scripts, styles, or free-form inline layout styles. Registry examples may use their named custom properties, including `--gap-w`, `--lines`, `--flip-h`, `--map-w`, `--pct`, `--score`, `--w`, `--bar-h`, `--a`, `--b`, `--at`, and `--now`; canonical SVG paint and required SVG width/height attributes are content, not layout.

## Editing the Pass-1 draft

Preserve what works, but do not preserve a weak draft out of sunk cost. Fix errors, split or merge sections, remove redundant headings, and rewrite where the teaching is unclear. A bad Pass-2 result can be discarded and rebuilt from the clean Pass-1 checkpoint.

Every sentence added or changed follows `generation/language-rules.md` and the track voice. Expand only where the reader gains something usable: another example, an exception, a contrast, or the sentence that sets an element up and the paragraph that works on what it showed. Never pad to fill a future cell.
- **Sections divide concepts and have `<h2>` headers, blocks divide for organization and have `<h3>` headers.** One section is the default: split only where the split earns its place in clarity. Meaning, formation and contraction may be aspects of a single concept. An entire verb tense and its uses and conjugations may be a single 'concept'/section, they earn division only when defensibly taught better independently/separately than connectedly. No lesson should have more than four teaching sections, plus the two required quiz sections.

## Authoring order and selection gate

Pass 2 has three responsibilities: teaching/assessment content, media/visual presentation, and the Pass 3 handoff.
Do not run them as three independent passes over the lesson.
Use this order:

<!-- REVIEW INVARIANT KEY: PASS2_TEACHING_CONTRACT — structured contract fixed before presentation (target constructs, operation, difficulty, locale/dialect, vocabulary, traps, item counts); referenced by the selection gate and end-of-pass audit. -->
1. **Establish the teaching and assessment contract.** Read the allowed lesson inputs.
   Fix the target constructs, intended student operation, difficulty, target locale/dialect, vocabulary, traps, and item counts before choosing presentation.
   <!-- REVIEW INVARIANT KEY: PASS2_QUIZ_BLUEPRINT — structured Quiz A/B concept-and-difficulty blueprint sketched before item authoring and used to author and audit both quizzes. -->
   Sketch the Quiz A/B concept-and-difficulty blueprint now, but do not author quiz items yet.
2. **Consume the core registry objects.** Run `node generation/elements/element.mjs --id=prompt,response,containers` and read those objects before authoring Quiz A and Quiz B items.
3. **Author Quiz A and Quiz B items** from the blueprint and the core registry markup (no games).
   Apply the same selection gate to Quiz A's presentation and Quiz B's standard activity and markup.
4. **Choose and author the lesson's game, if any.** Run `node generation/elements/element.mjs --id=games` to read the game presentations. After the selection gate below, read the chosen game's full entry with `--id=<id>` and author it into a training section as a complete `.game` block with ordinary items. Do not put a game in Quiz A or Quiz B.
5. **Consume the remaining activity and element options.** Run `node generation/elements/element.mjs --id=options` and read the name and usage of the remaining activities and elements not already consumed (no prompt, response, containers, or games). Decide what the teaching needs, then after the selection gate read each chosen entry with `--id=<id>`.
6. **Build the main teaching and training content.** Acquire and integrate the lesson's clip and/or song and the media and activities the teaching needs, then revise the Pass-1 prose around them.
   Complete the selection gate below before reading any selected entry's full markup.
7. **Audit language and assessment before structure.** Confirm that the chosen presentation has not changed the construct, operation, difficulty, dialect, vocabulary load, or answer requirements, except for the explicit Quiz B presentation transformations above.

### Selection gate: lock content and operation before presentation

<!-- REVIEW INVARIANT KEY: PASS2_SELECTION_BRIEF — internal selection-gate brief (construct/operation, count/difficulty, locale/vocabulary, traps/retrieval, accepted answers and Quiz B coverage, teaching reason); referenced when choosing and reading registry entries. -->
Before selecting an activity type, game, alternate, or visual treatment, make an internal brief, not part of the student fragment, containing:

- the target construct and intended student operation;
- the item count and intended difficulty;
- the target locale/dialect and permitted vocabulary;
- trap and spaced-retrieval requirements;
- accepted answers and, for Quiz B, the Quiz A concepts and difficulty it must cover;
- the teaching reason for considering the presentation.

Only after that brief is complete may you run `node generation/elements/element.mjs --id=<id>` and read the returned object's instructions and markup.
The registry supplies presentation options; it never sets the lesson's teaching targets, difficulty, dialect, or assessed operation.

A game or visual treatment is allowed only when removing the skin would leave the same items, student operation, answers, and difficulty.
If it would not, use the plain activity or element.
Choose a game directly when it fits; do not author a traditional activity first and convert it. Use at most one game per lesson, only in a training section (never Quiz A or Quiz B), and only when it suits the teaching operation. A game must never turn production into recognition, add untaught language or instructions, or change the assessed concepts or difficulty merely because the skin supports a different interaction.

## Media and elements

An element is optional. Add one only when it does teaching work that the prose alone cannot do as well. There is no quota and no required mix. The remaining registered elements (`timeline-sequence`, `tense-axis`, `interactive-time-relation-axis`, `street-map`, `video-clip`, `song-audio`, `parts-of-speech`, `inline-gloss`, `ruby-translation`, `ruby-sound`) are listed by `--id=options`; after the selection gate, read a chosen entry with `--id=<id>` for its complete instructions and markup.

Every element is integrated: the prose before it says what to notice, and the prose after it uses what the element showed. An element the lesson never returns to is decoration.
An activity should sit near the content it references.

## Video/Audio Clips

<!-- REVIEW INVARIANT KEY: PASS2_MEDIA_PLAN — chosen clip/song and acquisition route once selected; referenced while acquiring and integrating media. -->

Use the roadmap's `Clip:` brief first. If it is `—`, no roadmap clip is required. Otherwise it may name an existing clip or describe the media to find; it is the default, not a quota.

At most **one supplemental media item total**—one clip or one song—may follow it, and only when a specific artifact immediately comes to mind as materially improving the lesson. Use one normal acquisition route. If the source, file, or integration resists, drop the optional item and keep the lesson as it stands; do not hunt for alternates.

A missing or broken roadmap clip is a repair case, not a supplemental slot: use the ordinary replacement search. No lesson exceeds two clips and two audio files. A clip window is a coherent exchange, not a fixed duration; audio length follows the selected lyric lines.

- **Clips.** Acquire through `generation/media/clip.mjs`; it writes `assets/clips/<track>/<slug>.mp4` and registers the clip in `generation/media/clips.json`. Quote the transcript exactly from the manifest. Choose `subs` or `none` for a teaching reason: introductory lessons print the words; `none` belongs to a lesson about sound or delivery.
  - Search with `node generation/media/clip.mjs --pool=<show> --concept=<slug> --target-locale=<[TARGET LOCALE]>` only when both the pool and a `clip-patterns.json` entry for the concept exist. Otherwise use `--find-source="<query>"`, then `--source=<id> --finds="<words>"`; never invent a pattern.
  - Cut with `node generation/media/clip.mjs --source=<id> --line=<n> --track=tracks/<track> --out=<slug> --mode=<subs|none> --target-locale=<[TARGET LOCALE]>`. Use `subs` when introductory lessons should print the words as they are spoken; otherwise use `none`. The model chooses the window for the authored lesson; there are no pace or vocabulary gates.
- **Songs.** Use a real song and artist whose actual words carry the point, acquired through `generation/media/audio.mjs`. It writes `assets/audio/<name>.mp3` and embeds provenance in the file's own tags; do not create a repository provenance table.
  - Search with `node generation/media/audio.mjs --search="<artist> <song>"` without `--out` to inspect the pairing, then rerun with `--out=<name> --lrc-id=<id> --lines=<first>,<count>` or `--finds="<line words>" --count=<n>`.
  - For Commons or local audio, use `--file="File:<name>"` with `--lyrics="line|line"` (and `--times=` when needed), or `--in=<path>` with `--lrc-id`/`--lrc-file`. `audio.mjs` has no language flag; verify the recording and sheet language before use.
  - Name what to hear before the player, then work on the line after it. Run reduced or linked lyric words through the matching pair section of `generation/pronunciation-rules.md` when it exists. Never invent a recording, lyric, or credit.

## Other elements

- **Dialog.** A dialog is one presentation style among many, not an obligation. Set it up, use its lines, and return to it. A `gaps` version built from the same conversation would print its answers above it; reuse one conversation for both only when the owner explicitly asks for that. Use the registry `dialog` entry's `default` for display and `gaps` for missing turns.
- **Timeline.** When the lesson teaches the temporal characteristics, use, or limitations of a verb tense, add the timeline element — `tense-axis` for English targets or `interactive-time-relation-axis` for other target languages — generally one per page. `timeline-sequence` is for chronological events, stages, or steps whose order is the teaching point, not for a verb form's relation to now.
- **Maps.** Use only the canonical `street-map` registry entry, including its complete SVG. Do not invent map geography or a second map.
- **POS.** Parts of speech uses the `recipient` sibling only for direct/indirect-object teaching.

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
| `matching` | pairs each item with its meaning from one shared pool |
| `dialog` (`gaps`) | supplies turns in a conversation |
| `flip` | recalls single words or short phrases |
| `emoji-phrases` | writes a phrase from a person/action emoji pair and the lesson's cues |

An exercise normally has one dominant activity type so the directions and the student's operation stay stable, but mixing is allowed when it serves one coherent purpose. For example, a substantial set of multiple-choice items may end with two open responses that consolidate the same point. Do not alternate types at random, and do not create a thin exercise in its own block just to hold one item. The sheet numbers items automatically from 1 in each `h2` section; never author item numbers.

Choose one stem type for an exercise and author 4-8+ items with it before moving to another. Do not mix stem types arbitrarily within a block. Stem types are language-agnostic: a translation task is still a stem/answer operation, not a language-specific stem category.

Use the canonical item markup, not a remembered approximation. Author no item wrapper, item number, or number span: the sheet numbers every item automatically (restarting at each `h2` section) and letters every multiple-choice option in DOM order. A gap or written field carries its accepted answer in `data-answer` (`|` between alternatives) on the control itself; author no class, width, or `--gap-w`. Multiple choice is always a `qtable` table: each item is one `tbody[data-group]` with a short random token, the prompt is the first row, option rows hold `label > input[type="radio"] + span`, and the correct option's input alone carries `data-correct`. Author no option `value`, radio `name`, or `.opt` class; options may be placed in any order. When a game is chosen in the game step, emit its complete `.game` shell and ordinary answer content; never author `.g4-*` internals, and do not leave game-skin selection to Pass 3.

Pass 3 decides the surrounding block, rows, cells, grids, and looks. Write the activity's content and item markup, not its page layout. For game entries, Pass 2 already emits the complete internal markup; Pass 3's later work is limited to surrounding block styling. Games are training content and leave the default retry behavior. Authored game content remains the real answer key and the no-JS fallback.

An item uses only language the lesson has taught. It never asks the student to copy a sentence already printed on the page; a meaning question about a printed line is valid, and so is an exercise whose purpose is to find something in the text.

## End-of-pass audit

First use the editor (UTF-8, no BOM) to write `lesson_<NN>.pass2.words.json` (or `lesson_00_<slug>.pass2.words.json`) beside the WIP fragment. It contains a JSON array of the vocabulary this pass adds (`["new", "words"]`; use `[]` when it adds none). Then run the audit through the completion helper:

```
python generation/checks/complete_pass2.py <track-directory> <lesson-number> --words-file <words-file-path>
```

Use `tracks/Track Templates 00` as the track directory for lesson 00, with the lesson-00 words file. For a track lesson, use that track's directory and normal lesson number.

The helper audits `lesson_<NN>.pass2.wip.html` for answer keys, self-answering items, and shell/layout constructs. It does not re-check media: the acquisition tools validate a clip or recording when it is added, and the page verification checks that referenced local files exist. After the audit passes, the helper attempts the vocabulary ledger update, then promotes the HTML. It deletes the temporary words file only after that promotion. PowerShell receives only a file path, so it never parses the JSON. A failure leaves the WIP and words files in place for repair. Pass 3 reads only the promoted `.pass2.html`.

Then confirm by reading what a script cannot judge: every activity preserves its locked operation, difficulty, locale/dialect, and answer requirements, except for the explicit Quiz B presentation transformations above; every game or visual treatment passes the selection gate; every element is set up and used; every item uses language the lesson taught; lyric quotations match their source; and the prose matches `generation/language-rules.md` and the track voice. Every selected registry element was emitted from its entry; all `[[...]]` placeholders were replaced with lesson-specific values.

If the draft is weak, rebuild it from the Pass-1 checkpoint rather than layering repairs on repairs.

## Handoff

Write the WIP fragment beside the Pass-1 checkpoint (`lesson_<NN>.pass2.wip.html` or `lesson_00_<slug>.pass2.wip.html`) at handoff. Report the registry element ids added, any media registered, and any substantial prose changes. Pass 3 reads the promoted `.pass2.html`, wraps the fragment in the shell, and produces the final page.