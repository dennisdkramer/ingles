# PASS 2 — MEDIA, ELEMENTS & TRAINING

## Job

Turn the Pass-1 fragment into the complete teaching content of the lesson. Choose and integrate the elements and activities that make the lesson work, and write or revise the prose around them. The output is another HTML fragment: Pass 3 wraps it in the shell and owns all layout.

## Read/write boundary

Read only:

- the lesson's `*.pass1.html` checkpoint;
- this file and `generation/language-rules.md`;
- `tracks/<track>/voice.md` and language tokens - use `[TARGET LANGUAGE]`, `[TARGET LOCALE]`, `[NATIVE LANGUAGE]`, and `[NATIVE LOCALE]` directly;
- the roadmap context: call `node generation/roadmap-entry.mjs --pass=2` using the task's canonical track and lesson number;
- the track's `track_ledger.json` `lessons` map, including the current lesson's Pass-1 vocabulary;
- `generation/media/clips.json`, and `generation/media/clip-pools.json` / `generation/media/clip-patterns.json` when searching for a clip;
- Only when adding more displayed pronunciation: `## [TARGET LANGUAGE] - [NATIVE LANGUAGE]` section of `generation/pronunciation-rules.md` (for example, `## [American English - Brazilian Portuguese]`); if no matching section exists, write no pronunciation markup.
- `generation/media/clip.mjs`, `generation/media/audio.mjs`, and `generation/media/AUDIO.md` when acquiring or registering media. Pass `clip.mjs` the canonical `--track=<track>` for asset identity and `--target-locale=<[TARGET LOCALE]>` so captions, audio, and transcript matching use the track's language; `audio.mjs` needs no language flag;
- `generation/activity-templates.md` for the seeded activity-item conventions. It is a working seed, not a complete Capability Map extraction.

Write:

- `tracks/<track>/lesson_<NN>.pass2.wip.html`, leaving the Pass-1 checkpoint untouched;
- at handoff, `tracks/<track>/lesson_<NN>.pass2.words.json`, written with the editor (UTF-8, no BOM);
- new media and their manifest entries, through the media tools.

Do not read other lessons, existing lesson pages, engines, or search the repository for precedent. Network access is through the named media tools, not arbitrary browsing.

## Editing the Pass-1 draft

Preserve what works, but do not preserve a weak draft out of sunk cost. Fix errors, split or merge sections, remove redundant headings, and rewrite where the teaching is unclear. A bad Pass-2 result can be discarded and rebuilt from the clean Pass-1 checkpoint.

Every sentence added or changed follows `generation/language-rules.md` and the track voice. Expand only where the reader gains something usable: another example, an exception, a contrast, or the sentence that sets an element up and the paragraph that works on what it showed. Never pad to fill a future cell.
- **Sections divide concepts, blocks divide for organization.** One section is the default: split only where the split earns its place in clarity. Meaning, formation and contraction are aspects of one ability, not three sections.

## Media and elements

An element is optional. Add one only when it does teaching work that the prose alone cannot do as well. There is no quota and no required mix.

Every element is integrated: the prose before it says what to notice, and the prose after it uses what the element showed. An element the lesson never returns to is decoration.

## Video/Audio Clips

Use the roadmap clip first. It is the default, not a quota.

At most **one supplemental media item total**—one clip or one song—may follow it, and only when a specific artifact immediately comes to mind as materially improving the lesson. Use one normal acquisition route. If the source, file, or integration resists, drop the optional item and keep the lesson as it stands; do not hunt for alternates.

A missing or broken roadmap clip is a repair case, not a supplemental slot: use the ordinary replacement search. No lesson exceeds two clips and two audio files. The 2-4 minute acquisition target is measured, not enforced as a timer.

- **Clips.** Quote the chosen clip's transcript exactly from the manifest. Choose `subs`, `dialog`, or `none` for a teaching reason: introductory lessons print the words; `none` belongs to a lesson about sound or delivery. Register any newly acquired clip with `generation/media/clip.mjs` before using it.
- **Songs.** Use a real song and artist whose actual words carry the point, acquired through `generation/media/audio.mjs`. Name what to hear before the player, then work on the line after it. Run reduced or linked lyric words through the matching pair section of `generation/pronunciation-rules.md` when it exists. Never invent a recording or lyric.

## Other elements

- **Dialog.** A dialog is one presentation style among many, not an obligation. Set it up, use its lines, and return to it. A `dialoggap` built from the same conversation would print its answers above it; reuse one conversation for both only when the owner explicitly asks for that.
- **Maps and images.** Use only a canonical asset supplied for the lesson. Do not invent map geography or an image credit. Register a newly acquired image and its credit before use.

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

Keep one exercise to one activity type and number its items from `1.`; a second type is a second exercise. Use the canonical item markup, not a remembered approximation. A `.qitem` holds one item; number it with `.qnum`. A gap or written field carries its accepted answer in `data-answer` (`|` between alternatives); a radio/checkbox item carries `data-a` naming the correct input's `value`. Use `--gap-w` at about 1.3× the longest accepted answer. Write no raw game DOM and never name a game.

Pass 3 decides the surrounding block, rows, cells, grids, and looks. Write the activity's content and item markup, not its page layout.

An item uses only language the lesson has taught. It never asks the student to copy a sentence already printed on the page; a meaning question about a printed line is valid, and so is an exercise whose purpose is to find something in the text.

## End-of-pass audit

First use the editor (UTF-8, no BOM) to write `lesson_<NN>.pass2.words.json` beside the WIP fragment. It contains a JSON array of the vocabulary this pass adds (`["new", "words"]`; use `[]` when it adds none). Then run the audit through the completion helper:

```
python generation/checks/complete_pass2.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.pass2.words.json
```

The helper audits `lesson_<NN>.pass2.wip.html` for answer keys, self-answering items, and shell/layout constructs. It does not re-check media: the acquisition tools validate a clip or recording when it is added, and the page verification checks that referenced local files exist. Only a passing audit appends the lesson's vocabulary to the ledger and renames the WIP file to `lesson_<NN>.pass2.html`; only then does the helper delete the temporary words file. PowerShell receives only a file path, so it never parses the JSON. A failure leaves the WIP and words file in place for repair; Pass 3 reads only the renamed file.

Then confirm by reading what a script cannot judge: every element is set up and used, every item uses language the lesson taught, lyric quotations match their source, and the prose matches `generation/language-rules.md` and the track voice.

If the draft is weak, rebuild it from the Pass-1 checkpoint rather than layering repairs on repairs.

## Handoff

Write `lesson_<NN>.pass2.wip.html` beside the Pass-1 checkpoint as an HTML fragment. Report the elements added, any media registered, and any substantial prose changes. Pass 3 reads the promoted `lesson_<NN>.pass2.html`, wraps it in the shell, and produces the final page.