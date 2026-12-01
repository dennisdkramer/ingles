# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B3] - An unscramble's number sat inside a chip and the chips gave the first word away "on unscramble stems, it should be number (no chip) then words in chips with no numbers (eg. 1. [teacher] [she] [is] [a]) and have it strip capital letters by default" -> a chip carries its word only, lowercased, and the item's number stands beside the chips
- [S1] `style.css`: the chip counter and its `::before` number are gone; `.chips>.qnum` is a plain number at the head of the line; a chip's word is lowercased by default (`class="keep"` for a name that must keep its capital).
- [S2] The map's six unscramble items: `<b>N</b>` deleted from every chip and the words written lowercase, so the copied markup is the shape the sheet expects.
- [S3] The `#chunks` markup box and the line above the chips state the rule; the note `*****take the numbers off the chips …` is executed and deleted.

## [B4] - A set of questions was sized in cells by hand, so a builder could not let four short items share a line
- [S1] `style.css`: `.qgrid.flow` — the questions' container flows like a set of options (`flex-wrap`, each `.qitem` at its own width, no `--rows`, no `--cols`).
- [S2] `equalize.js`: the balance pass is one function (`balanceGroup`) used by both an option set and a `.qgrid.flow`, so a question alone on the last line is squared off by the same equal share.
- [S3] The map's Fill in the blank items became one `.qgrid.flow#fill` (which also gives the `markup-fill` box an element to point at).
- [S4] NOT YET: the other question types still sit in hand-made cells — applied to fill-in-the-blank only, pending the owner's read of it.


## [B2] - An item's stem and its options were justified differently, and the map's rendered-activities block is one exercise of five kinds "the question under the clip still has its stem centered and its options left justified ... in bloco N, the question examples look like a mess" -> the sheet packs an option set at its item's edge, and block N's five activities are separated so one block is one activity
- [S4] Block N ("Fill in the blank") holds chips, a correction, a fill, a dictation, a translation and a choice as one numbered run of items 1–6 — the shape no page has. The user decides its replacement before it is rewritten (see reply).
## [B1] - Two drawings in the kids track still stand alone: `align` names `#clip-isnt-it` (lesson 3), `#clip-who-are-you` (4) and `#clip-theres-an-island` (5) at 553px of a 1400px page, un-repaired by instruction "Im much more concerned with making it not happen again rather than repairing the existing lessons"
- [S1] lessons 3, 4 and 5: give each clip the prose that reads it in its own cell beside it, so `npm run align -- --track=kids` prints clean and the gate can stay strict.
- [S2] The stem+field justification, the `data-fit` deletion, the two cell-filling arrangements, the four `markup-*` anchors and kids 5's three attributes are done; only S1 holds this batch open.
- [S3] The map's inline presentational styles are gone: every look an item carries (flip grid and its faces, the flip question, chips, a turns dialog and its number badge, the timeline caption, the lyrics) is a rule in `style.css`, so a lesson built from the copied markup renders exactly as the map shows it. `check2` warns on one that is left (`qa/checks.mjs` static rule, `ITEM`/`OWNED`).
- [S4] `node qa/checks.mjs check2 --track=kids --lessons=1-6` names the stale item styles still in kids 1, 2, 3, 5 and 6 (flip-grid, flip-ask, face, chips): the sheet carries the same values now, so the attributes are noise. Strip them when that lesson is next touched.
- [S5] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)
- [S6] extra/lesson1-The Capability Map.html — wrap: a .rows holds a .rows directly — a row is a cell's child, never a row's (`check2` · `wrap` · fix)
- [S7] extra/lesson1-The Capability Map.html — wrap: a .rows holds a .rows directly — a row is a cell's child, never a row's (`check2` · `wrap` · fix)
- [S8] extra/lesson1-The Capability Map.html — wrap: a .rows holds a .rows directly — a row is a cell's child, never a row's (`check2` · `wrap` · fix)
- [S9] extra/lesson1-The Capability Map.html — wrap: … and 30 more rows inside rows (`check2` · `wrap` · fix)
- [S10] extra/lesson1-The Capability Map.html — markup box markup-matching: `#matching` matches nothing on the page — a renamed class leaves the box pointing nowhere (`check2` · `markup-box-markup-matching` · fix)
- [S11] extra/lesson1-The Capability Map.html — markup box markup-fill: `#fill` matches nothing on the page — a renamed class leaves the box pointing nowhere (`check2` · `markup-box-markup-fill` · fix)
- [S12] extra/lesson1-The Capability Map.html — wrap: … and 36 more rows inside rows (`check2` · `wrap` · fix)
- [S13] extra/lesson1-The Capability Map.html — wrap: … and 66 more rows inside rows (`check2` · `wrap` · fix)
- [S14] extra/lesson1-The Capability Map.html — wrap: … and 41 more rows inside rows (`check2` · `wrap` · fix)
- [S15] extra/lesson1-The Capability Map.html — wrap: … and 34 more rows inside rows (`check2` · `wrap` · fix)

