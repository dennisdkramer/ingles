# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B1] - Two drawings in the kids track still stand alone: `align` names `#clip-isnt-it` (lesson 3), `#clip-who-are-you` (4) and `#clip-theres-an-island` (5) at 553px of a 1400px page, un-repaired by instruction "Im much more concerned with making it not happen again rather than repairing the existing lessons"
- [S1] lessons 3, 4 and 5: give each clip the prose that reads it in its own cell beside it, so `npm run align -- --track=kids` prints clean and the gate can stay strict.
- [S2] The stem+field justification, the `data-fit` deletion, the two cell-filling arrangements, the four `markup-*` anchors and kids 5's three attributes are done; only S1 holds this batch open.
- [S3] The map's inline presentational styles are gone: every look an item carries (flip grid and its faces, the flip question, chips, a turns dialog and its number badge, the timeline caption, the lyrics) is a rule in `style.css`, so a lesson built from the copied markup renders exactly as the map shows it. `check2` warns on one that is left (`qa/checks.mjs` static rule, `ITEM`/`OWNED`).
- [S4] `node qa/checks.mjs check2 --track=kids --lessons=1-6` names the stale item styles still in kids 1, 2, 3, 5 and 6 (flip-grid, flip-ask, face, chips): the sheet carries the same values now, so the attributes are noise. Strip them when that lesson is next touched.

