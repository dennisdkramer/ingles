# PASS 3 — MODEL-AUTHORED LAYOUT, RENDER & VERIFY

## Job

Turn the Pass-2 checkpoint into the final lesson page. Own the shell, section and block structure, rows and cells, visual looks, and verification. Author the layout directly; do not delegate it to an external layout tool.
Do not modify the Pass-1 or Pass-2 checkpoints.
Never repair a teaching defect to solve a layout problem. Record the concern in `PENDING.md`, naming the lesson and the content, then continue formatting as well as the content permits. If the resulting page is broken, follow the broken-page rule below.
No planning artifact is required. Plan internally only as needed and let the structure evolve while authoring.

## Read/write boundary

Read only:
- the lesson's `*.pass2.html` checkpoint;
- this file;
- `_shell.html`;
- `tracks/<track>/voice.md` to get `[TARGET LOCALE]` for `TARGET_LOCALE` in the shell.

Do not read `style.css`, engines, other lessons, or repository precedent. The visual facts needed from the stylesheet are stated below.
Read the checkpoint directly as text. Do not write or run a helper that parses the checkpoint into an intermediate representation or generates layout, and do not substitute such a helper for reading the checkpoint. If a read is truncated, read the remaining line ranges before authoring.
Before finalization, write only the WIP page and any required `PENDING.md` entry. The completion helper owns the final rename, derived indexes, commit, and push.

## Shell and placeholders

Pass 2 hands you an HTML fragment. Use the shell's lesson-title `<h1>` as the only lesson title: take the lesson title from the Pass-2 fragment's leading `<h1>`, remove that fragment `<h1>`, put the remaining content into `.content-area` after the shell's `<h1>`, and write `lesson_<NN>_wip.html` in the task's lesson folder.
- fill `TRACK_LABEL` placeholders with `<track>`, `TRACK` with `tracks/<track>`, `L` with the lesson number, and `LESSON_TITLE` with the lesson title;
- fill `TARGET_LOCALE` from `voice.md`'s `[TARGET LOCALE]` value, keeping the shell's `lang` and `data-native-role` attributes intact;
- confirm that the shared scripts and stylesheet references are intact.

## Visual contract

These are the only stylesheet facts needed for authoring; do not read `style.css` to supplement them.
- The lesson uses a fixed desktop canvas. `.content-area` is 1200px wide, displays as a grid, and gives its direct children a 20px row rhythm.
- Every direct child of `.content-area`, including an `<h2>` and a level-1 row, occupies the full content width.
- A `.rows` element is a non-wrapping flex row with a 26px gap and stretched cells. Its direct cells have `flex:1` and `min-width:0`, so they take equal shares and may shrink rather than overflow.
- A direct-child `<h2>` has a 34px top margin. Section numbers are generated automatically. `<h3>` letters are also generated automatically and restart after each `<h2>`.
- A `.block>h3` is one line with ellipsis clipping. A heading that does not fit is a sign that its cell is too narrow.
- Runtime equalization remains live and owns width decisions. Do not author `width`, `flex`, grid, or other sizing styles on cells.

## Structure and grouping

- Section 0 is everything after the shell's `<h1>` and before the first `<h2>`. Keep it visually separate as a full-width introduction. It may remain as unrowed content directly inside `.content-area` unless rows clearly improve it; if rowed, it follows the normal two-level rules.
- Every `<h2>` is a direct child of `.content-area`, outside all rows. A section is the `<h2>` and the level-1 rows following it until the next `<h2>` or the end of `.content-area`. It has no wrapper and may contain zero rows.
- Preserve the Pass-2 `<h2>` headings and their order by default. Only a clear intuition that changing, moving, merging, splitting, or reordering them improves teaching through layout grants authority to do so.
- A level-1 row is a `.rows.rows1` flex row that is a direct child of `.content-area`.
- Each direct child of a level-1 row is a level-1 cell: a `div` with `class="block"` when the block rules below make it one, and a plain `div` otherwise.
- The only allowed direct children of a level-1 cell are its direct-child `<h3>`, if it has one, followed by one or more `.rows.rows2` level-2 rows. A level-1 cell with no level-2 row is an error.
- Each direct child of a level-2 row is a level-2 cell: a `div` with `class="block"` when the block rules allow it, and a plain `div` otherwise. Level-2 cells directly contain the Pass-2 content. They must not contain `.rows1` or `.rows2`.
- There is no third row level. Levels 1 and 2 have no semantic distinction; both are layout tools.
- Use judgment rather than a fixed cell-count limit. Avoid cramped rows, text walls, and excessive fragmentation.
- Aim for a varied editorial rhythm, not a uniform stack of similar grids. Grouping may create visual interest even when the content has no strong semantic relationship, but it must not damage teaching coherence.

## Atoms and content integrity

- Keep every `data-lid` attribute. Pass 2 owns atom IDs; do not run `atom_ids.py` or renumber/reassign them. A `data-lid` element is an indivisible atom: move, wrap, and group whole atoms, but never split one or distribute its interior across cells or rows.
- Atoms may share a cell or block, but do not fuse them into a new element or remove their atom boundaries.
- Except for Quiz B, whole atoms may be reordered and moved freely throughout the lesson, including across `<h2>` boundaries, when teaching dependencies, explanations, examples, and exercises remain coherent.
- Minor wording adjustments for flow are allowed only in unkeyed prose. They must not change teaching meaning, component behavior, or anything that could cue, change, or invalidate an answer. Keyed-answer atoms are text-immutable.
- Completed video figures, pair contrasts, dialogue sequences, charts/tables, exercise items, and quiz-specific markup are sealed components. Move and wrap them as units; do not split them or add, remove, rebuild, or restyle their internal markup.
- Quiz A follows the normal rules.
- Quiz B is a closed, order-preserving section. Its internal two-level layout may vary, but its atoms must keep their Pass-2 order, none may leave the section, and no outside content may enter it.

## Headings and blocks

An `<h3>` may title a cell at either level; choose its level as part of the layout. A block has exactly one direct-child `<h3>`, and it must be the block's first child.

- A level-1 cell with a direct-child `<h3>` is a block.
- A level-2 cell with a direct-child `<h3>` is a block only when its containing level-1 cell is not a block. If the level-1 cell is a block, its level-2 cells are plain and every direct-child `<h3>` in them is deleted.
- When a cell is eligible to be a block and has direct-child `<h3>` elements, keep the first and delete the others. If the kept heading is not the first child, move it there.
- If heading ownership or placement is doubtful, author a new, super-concise `<h3>` as the first child, using the simplest literal reference to the block's contents, and delete every other direct-child `<h3>`.
- Deleting an `<h3>` deletes only the heading. All teaching content beneath it remains.

## Styling

After the structure and wording are final, style the blocks in one pass. A block with no `data-look` is the standard teaching block. Where appropriate, set `data-look="<look>"` on the block according to this table:

| look | use |
| `outline` | important or stand-out content |
| `tape` | casual note, tip, aside, or reminder |
| `tint` | content **about** the register or its use of the language, or teaching/training content unique to this track's register |
| `dark` | optional block containing content, situations, or context about night time or night life |
| `stripes` | primarily training/quiz content and/or keyed controls |
| `float` | less discrete content, or occasionally to reduce repetitiveness on a page with too many similar blocks |

`data-look` is the only block-presentation attribute Pass 3 may author. Do not add or change `data-structure`, cell sizing, flex, width, grid, or other styling unless explicitly prompted. Sealed components receive no internal styling or skin changes.

## Sanity check

After layout and styling, run a quick one-shot sanity read only if you already suspect a problem; otherwise skip it. These authoring rules do not require a separate structural validator, rendered-geometry gate, or measured layout score.
- If MINOR issues are found, describe them in 1-3 sentences, author those sentences as a `<p>` directly under the `<h1>` for later review, and continue without otherwise worrying about them.
- If the page is broken, add a batch to `PENDING.md` explaining what you found and a quick recommendation for the underlying problem, stop all processing, and report to the user.

## Finalization

Run the completion helper:
```
python generation/checks/finalize_pass3.py tracks/<track> NN
```

The helper consumes `lesson_<NN>_wip.html` and no Pass-2 sidecar file. Its only content check is shell integrity: exactly one lesson `<h1>` inside `.content-area`, all placeholders filled, and shared script/stylesheet references present. Its HTML parsing is limited to that check; it does not interpret lesson content or participate in layout.
- On success, it renames the WIP page to `lesson_<NN>.html`, runs the index build, commits the page with the derived indexes, track ledger, and referenced media, and pushes the commit.
- If the lesson file itself is defective, it preserves the WIP file and copies the defective artifact to `lesson_<NN>_FAIL.html`; it does not commit or push that artifact.
- A commit or push failure leaves the normal `lesson_<NN>.html` filename. A push failure leaves the local commit in place. Report the failure.

For a cautious first test, run `python generation/checks/finalize_pass3.py tracks/<track> NN --no-index --no-commit`, inspect `lesson_<NN>.html`, then rerun the helper with no flags to build indexes, commit, and push. The first command still performs the WIP-to-final rename.

`engines/content-equalizer.js` remains the live runtime solver and is not edited here.

## Handoff

The finalized `lesson_<NN>.html` is committed and pushed with the derived `lessons.json`/`tracks.json` indexes, the track ledger, and the media it references. The `*.pass1.html` and `*.pass2.html` checkpoints stay in the lesson folder as ignored local recovery points. The index build is part of the same Pass-3 step because each page is pushed when its pass finishes.