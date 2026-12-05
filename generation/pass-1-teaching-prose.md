# PASS 1 — TEACHING PROSE FRAGMENT

## Job
- **The page's voice comes from the `voice.md` in the task's track folder, its content from the roadmap entry, and its words from the scene the lesson teaches.** A guideline is not a fourth source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.
Write the lesson's teaching prose as an HTML fragment. Pass 2 adds media and activities; Pass 3 wraps the fragment in the shell and builds the layout. This pass owns neither.

## Read/write boundary

Read only:

- this file and `generation/language-rules.md`;
- the `voice.md` in the task's track folder;
- the roadmap context for the track and lesson named in the task, read with `node generation/roadmap-entry.mjs --pass=1` using the task's canonical track and lesson number: the full current entry without its `Clip:` line, plus only the `Focus:` lines of the prior three lessons (no prior headings);
- the prior-lesson vocabulary in that track's `track_ledger.json` `lessons` map (not `unlocked_lemmas`);
- `generation/pronunciation-rules.md` when a sound needs a key.

Write `lesson_<NN>.pass1.wip.html` in the task's lesson folder. Do not read other lessons, existing lesson pages, engines, or search the repository for precedent.

## Fragment contract

The checkpoint is an HTML fragment, not a document. It contains:

- one `<h1>` lesson title that states the high-level concept or content of the lesson in as few words as possible, written in the track voice;
- one to three `<h2>` headings naming the lesson's broad concepts;
- `<h3>` headings naming teachable elements within those concepts, which Pass 3 may use as block titles;
- paragraphs, lists, tables, `<span lang="pt">`, and `generation/pronunciation-rules.md` markup.

It does not contain `<html>`, `<head>`, `<body>`, `<section>`, `<div>`, `<figure>`, `<video>`, `<audio>`, `<script>`, `<style>`, `.rows`, `.block`, `.qitem`, `data-look`, inline layout styles, comments, placeholders, element IDs, or answer keys. Do not group content into containers and do not make layout decisions.

A table may present a paradigm, a contrast, or a set when that is the clearest teaching form. A block has no fixed size: a whole lesson can sit under one heading when it is one pedagogical element.

## Prose

Follow `generation/language-rules.md` and the track voice for every sentence. Vocabulary from the prior 2 lessons is preferred in early lesson examples over current lesson vocabulary items which have not yet been taught. Using prior-lesson grammatical concepts in current-lesson examples is also encouraged where they fit naturally. Use the roadmap headings to connect new material to the lessons that introduced its prerequisites.

Write the explanation the concept needs, then stop. Do not repeat a rule in different words, add filler, or invent awkward English to avoid a word the student has not met. There is no required editor-call count and no obligation to preserve a weak draft: rewrite when that produces the better lesson.

## Handoff

Write the WIP fragment, then mark it complete:

```
python generation/checks/complete_pass1.py tracks/Kids 01 --words-json '["word", "phrase"]'
```

The helper checks the fragment, appends the lesson's taught vocabulary to the track ledger, and renames `lesson_<NN>.pass1.wip.html` to `lesson_<NN>.pass1.html`. Pass 2 reads only the renamed file. Report the title and target concepts.