# PASS 3 — LAYOUT, RENDER & VERIFY

## Job

Turn the Pass-2 checkpoint into the final lesson page. Own the shell, the section/block structure, the rows and cells, the visual looks, and verification. Do not rewrite the teaching to solve a layout problem.

## Read/write boundary

Read only:

- the lesson's `*.pass2.html` checkpoint;
- this file;
- `_shell.html`;
- `style.css`, for the page's markup and layout contract;
- the track's `track.json` for its display label;
- the track's resolved language profile, read with `node generation/language_profile.mjs <track>`; use `targetLocale` for `TARGET_LOCALE` and `nativeMarkup` for `NATIVE_MARKUP` in the shell metadata, without reading or interpreting `voice.md` here;
- `generation/checks/lesson-page-check.mjs` and `tests/screenshot-page.mjs` as verification tools.

Write `lesson_<NN>_wip.html` in the task's lesson folder. Do not modify the Pass-1 or Pass-2 checkpoints. Do not read other lessons, engines, or search the repository for precedent. If the content itself is defective, return it to Pass 2 rather than repairing prose here.

## Structure and grouping

Use the Pass-1/Pass-2 headings as the default visual structure: an `h2` starts a broad visual section, and an `h3` names a teachable element that can become a block title. These are defaults, not quotas: merge or split only when the content asks for it. A block may hold one paragraph or an entire lesson; its size is the teaching's decision.

Build three levels of `.rows`:

1. a horizontal row inside `.content-area`;
2. the row inside each of its cells;
3. the row inside a level-2 cell, where an item sits.

Use `.row` only for a line of chips or buttons. Use `.rows` and its cells for page layout.

Use only classes and attributes defined by the supplied markup/style contract; never import a remembered class from another page. Let an option set flow on one line and wrap naturally: write no `data-layout` and no alignment on one half of an item.

Group by meaning, not by a fixed two-column template. A row may hold one cell, two, three, or more. Put peers side by side, stack small related items in one cell, and give a wide item the line it needs. A section's first row may be one bare paragraph; later rows hold one or more blocks.

Keep every chart, player, map, and activity block beside the prose that uses it, in the same cell or row. Never leave one alone with blank paper beside it. Short items may read across a block with `.qgrid stack` and `--rows`; long corrections, translations, and sentence-length stems keep a line of their own.

Author no `flex` or width on a cell. The runtime solver sizes cells from their content. Do not add inline borders or frame wrappers; an element's own stylesheet rule draws its frame.

## Looks

A block with no `data-look` is the standard teaching block. Use a look only when the content is what that look is for:

| look | use |
|---|---|
| `outline` | important or stand-out content |
| `tape` | a note, tip, aside, or reminder; never two in one row |
| `tint` | content particular to one track |
| `dark` | a night scene |
| `stripes` | a block of keyed controls |
| `float` | section-level prose that should sit in flow without a frame |

Declare the look on the block; never infer it from the block's contents.

## Shell and placeholders

Pass 1 and Pass 2 produce HTML fragments. Wrap the Pass-2 fragment in `_shell.html` here:

- fill `TRACK_LABEL` from the track.json label in both the title and the on-page header (no uppercased variant), `TRACK` with the repo-relative track path (for example `tracks/Kids`), `L` with the lesson number, and `LESSON_TITLE` with the Pass-1 title;
- fill `TARGET_LOCALE` with the profile's `targetLocale` and `NATIVE_MARKUP` with its `nativeMarkup`, keeping the shell's `lang` and `data-native-markup` attributes intact;
- keep the shared scripts and stylesheet references intact;
- place the fragment after the shell's `<h1>` and do not duplicate it.

## Verification

Run the completion helper:

```
python generation/checks/verify_pass3.py tracks/Kids 01
```

It runs `generation/checks/lesson-page-check.mjs verify --no-shot` on `lesson_<NN>_wip.html`. A screenshot is an on-demand diagnostic, not part of the gate. Only a passing verify renames the WIP file to `lesson_<NN>.html`, runs the index build, and commits the page with the derived indexes, track ledger, and referenced media. A failure leaves the WIP file in place and commits nothing. Use `wrap --write` only as a helper; it is not a substitute for deciding the grouping.

The gate is page integrity: valid structure and closers, live anchors, blocks that open with an `<h3>`, no nested blocks or invalid nested rows, valid answer keys, no edit-tool artifacts, working engines/games, and no console errors.

Use rendered geometry as a diagnostic, not a quota. If a row collapses, a cell is stranded, or an element towers over its neighbour, reconsider the grouping. Never add filler, shorten a question, or cut a headline to satisfy a number. Content defects go back to Pass 2.

The old batch `align` command is not part of this pass. `engines/content-equalizer.js` remains the live runtime solver and is not edited here.

## Handoff

The verified `lesson_<NN>.html` is committed with the derived `lessons.json`/`tracks.json` indexes, the track ledger, and the media it references. The `*.pass1.html` and `*.pass2.html` checkpoints stay in the lesson folder as ignored local recovery points. The index build is part of the same Pass-3 step because each page is pushed when its pass finishes.