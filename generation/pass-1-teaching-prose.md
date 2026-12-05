# PASS 1 — TEACHING PROSE FRAGMENT

## Job
- **The page's voice comes from the `voice.md` in the task's track folder, its content from the roadmap entry, and its words from the scene the lesson teaches.** A guideline is not a fourth source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.
Write the lesson's teaching prose as an HTML fragment - only the teaching prose. Pass 2 owns media and activities; Pass 3 owns layout.

## Read/write boundary

Read only:

- this file and `generation/language-rules.md`;
- `tracks/<track>/voice.md` and language tokens - use `[TARGET LANGUAGE]`, `[TARGET LOCALE]`, `[NATIVE LANGUAGE]`, and `[NATIVE LOCALE]` directly;
- the roadmap context: call `node generation/roadmap-entry.mjs --pass=1` using the task's canonical track and lesson number;
- the **known vocabulary** (from prior lessons in the track) in `tracks/<track>/track_ledger.json` `lessons` map;
- Only when the lesson wants to display pronunciation: `## [TARGET LANGUAGE] - [NATIVE LANGUAGE]` section of `generation/pronunciation-rules.md` (for example, `## [American English - Brazilian Portuguese]`); if no matching section exists, write no pronunciation markup.

Write `lesson_<NN>.pass1.wip.html` in the task's lesson folder. Do not read other lessons, existing lesson pages, engines, or search the repository for precedent.

## Fragment contract

The checkpoint is an HTML fragment, not a document. It contains:

- one `<h1>` lesson title that states the high-level concept or content of the lesson in as few words as possible, written in the track voice;
- one to three `<h2>` headings naming the lesson's broad concepts;
- `<h3>` headings - when useful for teaching organization - naming as clearly and literally as possible, in 10 words or less, what its section is doing, teaching, showing, or contains.
- paragraphs, lists, tables, native-language `<span data-native>` elements, and pronunciation markup only when the resolved pair has a profile.

It does not contain `<html>`, `<head>`, `<body>`, `<section>`, `<div>`, `<figure>`, `<video>`, `<audio>`, `<script>`, `<style>`, `.rows`, `.block`, `.qitem`, `data-look`, inline layout styles, comments, placeholders, element IDs, answer keys, containers or layout decisions.

A table is used when it is the clearest teaching form for its content. The contents under a <h2> or <h3> have no fixed size: a whole lesson can sit under one <h2> when it is one pedagogical element.

## Prose

Follow `generation/language-rules.md` and the track voice for every sentence. Vocabulary from the prior 2 lessons is preferred in early lesson examples over current lesson vocabulary items which have not yet been taught. Using prior-lesson grammatical concepts in current-lesson examples is also encouraged where they fit naturally. Use the roadmap previous lesson focus lines to connect new material to the lessons that introduced its prerequisites.

Write the explanation the concept needs, then stop. Do not repeat a rule in different words, add filler, or invent awkward target-language wording to avoid a word the student has not met. There is no required editor-call count and no obligation to preserve a weak draft: rewrite when that produces the better lesson.

## Handoff
When authoring is finished, use the editor (UTF-8, no BOM) to write `lesson_<NN>.pass1.words.json` beside the WIP fragment. It contains the lesson's taught vocabulary as a JSON array, for example `["word", "phrase"]`. Then mark the pass complete:

```
python generation/checks/complete_pass1.py tracks/Kids 01 --words-file tracks/Kids/lessons/lesson_01.pass1.words.json
```

The helper checks the fragment, appends the lesson's taught vocabulary to the track ledger, renames `lesson_<NN>.pass1.wip.html` to `lesson_<NN>.pass1.html`, and only then deletes the temporary words file. PowerShell receives only a file path, so it never parses the JSON. A validation or ledger failure leaves the words file for repair or retry. Do not rewrite either file through a PowerShell read/modify/write loop. Pass 2 reads only the renamed file. Report the title and target concepts.