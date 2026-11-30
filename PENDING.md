# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

- make pass 1 give the right output - include quiz, not split the lesson up with a bunch of headlines

## [B1] - Fix the findings the checks reported
- [S1] business 20 — tag: a closer with nothing to close: </div> (`check2` · `tag` · fix)

## [B2] - A drawn element names the markup boxes it needs The drawings are supposed to point to the markup boxes - the build looks at the drawn elements and decides to include it and then references the markup box data-mk-for on every box
- [S1] write `data-mk-for` on the 22 `<details>` of `.markup-row`, each selector measured against the page
- [S2] gate: a box without a claim, and a selector that matches nothing, both fail — naming the selector
- [S3] `node qa/checks.mjs mk` prints the reverse index (drawn element → boxes) so the build has a lookup
- [S4] re-run `PAGE_FORMAT`, restamp via `index`, `npm run map`, `check2`, `index --check`, commit
- [S5] extra/lesson1-The Capability Map.html — markup box markup-controls: `.complete-row` matches nothing on the page — a renamed class leaves the box pointing nowhere (`check2` · `markup-box-markup-controls` · fix)

