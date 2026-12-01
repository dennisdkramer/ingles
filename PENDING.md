# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B4] - A set of questions was sized in cells by hand, so a builder could not let four short items share a line "organize the rest of the question types in the same way" — all six types now sit in `.qgrid.flow`
- [S4] `multiple choice`, `unscramble`, `correction`, `dictation` and `translation` converted to one `.qgrid.flow` of six `.qitem`s each, in the shape fill-in-the-blank takes; each set measured at 3 columns × 2 rows on the live page.
- [S5] One defect found after the move and fixed at the root: a column narrower than a field's drawn length pushed the field's number or level chip onto a second line. On a line that carries a field, the field is now the part that gives way (`style.css`, `.qgrid.flow>.qitem>p:has(>input.gap)`); every dictation chip now sits on its field's line.


## [B1] - Three drawings in the kids track still stand alone: `align` names `#clip-isnt-it` (lesson 3), `#clip-who-are-you` (4) and `#clip-theres-an-island` (5) at 553px of a 1400px page "Im much more concerned with making it not happen again rather than repairing the existing lessons"
- [S1] lessons 3, 4 and 5: give each clip the prose that reads it in its own cell beside it, so `npm run align -- --track=kids` prints clean and the gate can stay strict.
