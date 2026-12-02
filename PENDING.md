# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B3] - Adult lessons 2-6 align — "Lets run the align step now and see how it comes out - lessons 2-6 only, lesson 1 is broken", and the generator's own activity notes ("Pick. Interference: …") are not lesson copy `adult/lessons/lesson_02..06.html`
### [S1] The six activity annotation lines carried into lesson 5 removed, and the guideline that asked for them corrected — in progress
### [S2] Align — `npm run align -- --track=adult --lessons=2-6` at 1280 and 1024px, repair what it reports — pending
### [S3] `npm run page` and `npm run build:lessons` — pending
### [S4] Commit and push the batch — pending

