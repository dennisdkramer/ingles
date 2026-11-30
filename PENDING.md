# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B2] - Align the kids batch, 1-5, before commit and push, then commit and push the batch with the alignment result in the commit message
- [S1] Run `npm run align -- --track=kids --lessons=1-5` and repair every reported row above 30px in kids/lessons/lesson_01..05.html
- [S2] Run `npm run page` and `npm run build:lessons`; commit and push the kids batch stating the alignment result

