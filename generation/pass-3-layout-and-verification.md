# PASS 3 — MODEL-AUTHORED LAYOUT, RENDER & VERIFY

## Job

Turn the Pass-2 checkpoint into the final lesson page. Own the shell, section and block structure, rows and cells, visual looks, and verification. Author the layout directly; do not delegate it to an external layout tool.
Treat the layout as editorial design: compose each section so the teaching content is clear, readable, and visually varied. Blocks are deliberate groupings where they help, not a default wrapper.
Do not modify the Pass-1 or Pass-2 checkpoints.
Never repair a teaching defect to solve a layout problem. Record the concern in `PENDING.md`, naming the lesson and the content, then continue formatting as well as the content permits. If the resulting page is broken, follow the broken-page rule below.
No planning artifact is required. Plan internally only as needed and let the structure evolve while authoring.

## Read/write boundary

Read only:
- the lesson's `*.pass2.html` checkpoint;
- this file;
- `_shell.html`;
- `tracks/<track>/voice.md` to get `[TARGET LOCALE]` for `TARGET_LOCALE` in the shell;
- PNG slices produced from your WIP page by `tests/screenshot-page.mjs`.

Do not read `style.css`, engines, other lessons, or repository precedent. The visual facts needed from the stylesheet are stated below.
Read the checkpoint directly as text. Do not write or run a helper that parses the checkpoint into an intermediate representation or generates layout, and do not substitute such a helper for reading the checkpoint. If a read is truncated, read the remaining line ranges before authoring.
`tests/screenshot-page.mjs` is the only authoring-time helper you may run. It renders the current WIP page and writes disposable screenshots; it does not parse the checkpoint or generate layout.
Before finalization, write only the WIP page, its disposable screenshots under `.cache/screenshots/`, and any required `PENDING.md` entry. The completion helper owns the final rename, derived indexes, commit, and push.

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

Compose each section as an editorial design, not a uniform template. Plain cells and blocks are both normal choices: use plain cells where content reads best directly on the page, and make a block—a cell with a direct-child `<h3>`—when grouping content into a labeled unit makes a clearer chunk. A section may mix plain rows and blocks, or use no blocks at all.
- Section 0 is everything after the shell's `<h1>` and before the first `<h2>`. Keep it visually separate as a full-width introduction. It may remain as unrowed content directly inside `.content-area` unless rows clearly improve it; if rowed, it follows the normal two-level rules.
- Every `<h2>` is a direct child of `.content-area`, outside all rows. A section is the `<h2>` and the level-1 rows following it until the next `<h2>` or the end of `.content-area`. It has no wrapper and may contain zero rows.
- Preserve the Pass-2 `<h2>` headings and their order. You may rephrase an `<h2>` when a clear intuition says it improves teaching through layout, but do not merge, split, remove, reorder, or move section boundaries. Pass-2 section membership is fixed, and section captures are numbered from the current `<h2>`s.
- A level-1 row is a `.rows.rows1` flex row that is a direct child of `.content-area`.
- Each direct child of a level-1 row is a level-1 cell: a `div` with `class="block"` when the block rules below make it one, and a plain `div` otherwise.
- The only allowed direct children of a level-1 cell are its direct-child `<h3>`, if it has one, followed by one or more `.rows.rows2` level-2 rows. A level-1 cell with no level-2 row is an error.
- Each direct child of a level-2 row is a level-2 cell: a `div` with `class="block"` when the block rules allow it, and a plain `div` otherwise. Level-2 cells directly contain the Pass-2 content. They must not contain `.rows1` or `.rows2`.
- There is no third row level. Levels 1 and 2 have no semantic distinction; both are layout tools.
- Use judgment rather than a fixed cell-count limit. Avoid cramped rows, text walls, and excessive fragmentation. A single-cell level-1 row is allowed when the content clearly needs the full width, but it is not the default row shape.
- Aim for a varied editorial rhythm, not a uniform stack of similar grids. Grouping may create visual interest even when the content has no strong semantic relationship, but it must not damage teaching coherence.

### Charts and tables

Charts and tables are compact components: their natural width is the width of their own items, not the full content width. Do not park a chart or table alone in a full-width single-cell row just because the section contains one, and do not let it stretch across the page. When its items are narrower than the page, put the chart in one cell of a multi-cell row and place related prose in the neighboring cell so text fills the space beside it; keep the rest of the section's text flowing beside or around the chart instead of stacking it below in a cramped column. If one long or jagged entry inside a sealed chart inflates its width, compose around it; if trimming that entry is the only way to reach a better layout, either record the exact proposed wording cut in `PENDING.md` for explicit approval, or apply it only when the task prompt explicitly approves that exact wording change. Never edit sealed chart wording on your own.

## Atoms and content integrity

- Keep every `data-lid` attribute. Pass 2 owns atom IDs; do not run `atom_ids.py` or renumber/reassign them. A `data-lid` element is an indivisible atom: move, wrap, and group whole atoms, but never split one or distribute its interior across cells or rows. Atoms may contain other atoms inside them; the outermost atom is the indivisible unit, and nested `data-lid` elements and their boundaries must be preserved.
- Atoms may share a cell or block, but do not fuse them into a new element or remove their atom boundaries.
- Keep every atom in its Pass-2 section (the `<h2>` boundary it arrived under, with Section 0 meaning the content before the first lesson `<h2>`). Within one section, a whole atom may be reordered and grouped freely; an atom may never move to another section.
- Minor wording adjustments for flow are allowed only in unkeyed prose. They must not change teaching meaning, component behavior, or anything that could cue, change, or invalidate an answer. Keyed-answer atoms are text-immutable.
- Completed video figures, pair contrasts, dialogue sequences, charts/tables, exercise items, and quiz-specific markup are sealed components. Move and wrap them as units; do not split them or add, remove, rebuild, or restyle their internal markup.
- Quiz A follows the normal rules.
- Quiz B is a closed, order-preserving section. Its internal two-level layout may vary, but its atoms must keep their Pass-2 order, none may leave the section, and no outside content may enter it.

## Headings and blocks

An `<h3>` may title a cell at either level; choose its level as part of the layout. A block has exactly one direct-child `<h3>`, and it must be the block's first child.

- A level-1 cell with a direct-child `<h3>` is a block.
- A level-2 cell with a direct-child `<h3>` is a block only when its containing level-1 cell is not a block. If the level-1 cell is a block, its level-2 cells are plain and every direct-child `<h3>` in them is deleted.
- You may group related content within a section into a new block and give it a concise new `<h3>` when the grouping makes a clearer editorial unit, even if no existing heading names that unit. Use the simplest literal reference to the grouped content.
- You may freely delete any direct-child `<h3>` when the content reads better unboxed; the cell becomes plain, with no `class="block"` and no `data-look`. Do not preserve a heading merely because it arrived with the chunk.
- If you keep a block, it must have exactly one heading: keep the direct-child `<h3>` that best labels the block, or author a concise new one if no existing heading fits; delete the other direct-child `<h3>` elements and place the kept heading first. If no single heading clearly labels the block, delete the headings and leave the content unboxed instead.
- Deleting an `<h3>` deletes only the heading. All teaching content beneath it remains.

## Styling

Style only blocks—level-1 or level-2 cells with a direct-child `<h3>`. Plain cells never receive `class="block"` or `data-look`. After the structure and wording are final, style the blocks in one pass. A block with no `data-look` is the standard teaching block. Where appropriate, set `data-look="<look>"` on the block according to this table:

| look | use |
| `outline` | important or stand-out content |
| `tape` | casual note, tip, aside, or reminder |
| `tint` | content **about** the register or its use of the language, or teaching/training content unique to this track's register |
| `dark` | optional block containing content, situations, or context about night time or night life |
| `stripes` | primarily training/quiz content and/or keyed controls |
| `float` | less discrete content, or occasionally to reduce repetitiveness on a page with too many similar blocks |

`data-look` is the only block-presentation attribute Pass 3 may author. Do not add or change `data-structure`, cell sizing, flex, width, grid, or other styling unless explicitly prompted. Sealed components receive no internal styling or skin changes.

## Visual review

Layout is not final until it has been rendered and inspected. The screenshot helper opens the WIP page in headless Chrome, lifts the login gate, reveals Quiz B for inspection, waits for fonts and row equalization, and captures `.content-area` as PNG slices. It prints one absolute PNG path per line and does not modify the page. Slices start at the content-area's left edge, are 1200px wide and up to 1300px tall, run top to bottom, and the final slice may be shorter. The shell header and controls are not included.

After the first complete WIP draft, after every change that can affect layout or legibility, and once more before finalization, run:

```
node tests/screenshot-page.mjs "<repo-relative-page-path>"
```

`<repo-relative-page-path>` is the exact path from the repository root to the WIP HTML file, including its filename and `.html` extension—for example `tracks/Kids/lessons/lesson_15_wip.html`.

For section-local work, add `--section=<n>`:

```
node tests/screenshot-page.mjs "<repo-relative-page-path>" --section=<n>
```

Section numbering follows the lesson's direct-child `<h2>` headings in the current WIP: 0 is the preamble after the lesson `<h1>` and before the first lesson `<h2>`; 1 is the first lesson `<h2>` section; and so on. The shell Remarks heading is not a lesson section. A section capture returns only that section's slices, named with `-s<n>-`, using the same width, height, and ordering rules. Work one section at a time. Use the full-page capture for the first review, the final review, and whenever a change affects overall page rhythm or how one section flows into the next. While revising a section, capture only that section with `--section=<n>`; when a change affects the transition to a neighboring section, inspect that neighbor too by capturing it or doing a full-page capture.

Use `read_files` to inspect the PNGs. They show rendered appearance only; the source remains authoritative for text, answers, and structural rules. Slices are contiguous, so a row can cross a slice boundary; read the adjacent slice before judging it.

When judging a render, look for visible editorial problems such as content clipped at the right edge, cramped cells, `<h3>` headings truncated with ellipses, large dead spaces or badly mismatched row heights, and a monotonous stack of similar blocks. If a row is cramped or clipped, resolve it by changing its grouping or row composition rather than adding sizing styles. These are review cues, not a mandate to make every page look a particular way.

The first complete render is a blind baseline, not a near-final draft. Expect it to look poor — oversized or stretched components, uniform full-width rows, cramped side columns, dead spaces, and a monotonous stack of similar blocks are normal at that stage. Revision must therefore be substantial: recompose each problem area (change row and cell groupings, move prose beside compact components such as charts, switch between blocks and plain cells, redistribute atoms within the section) rather than making cosmetic nudges. A cycle that only trims spacing or moves one item does not count as a real iteration when high-impact editorial problems remain. Keep iterating until no high-impact issue remains or the five-cycle limit is reached.

For each visual pass:
1. State the concrete visual issue you are checking for.
2. Read the relevant slices.
3. Make a deliberate, substantial layout change that addresses the issue (recompose the row, regroup atoms, or move content between cells), rerun the helper, and read the new slices.
4. Compare the new candidate with the previous one; keep the better version and revert regressions.
5. Stop after at most five visual revision cycles, or sooner when no high-impact issue remains. Do not stop while the page still reads as the blind baseline.

Do not rerun the helper without changing the page. Do not claim a visual improvement you have not inspected. If image input is unavailable, stop and report the blocker.
- If MINOR issues remain, describe them in 1-3 sentences, author those sentences as a `<p>` directly under the `<h1>` before the final full-page capture, and continue without otherwise worrying about them.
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