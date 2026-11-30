# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

- make pass 1 give the right output - include quiz, not split the lesson up with a bunch of headlines

- guidance in pass 1 for how to integrate music/video

- specify inclusions in the roadmap

- wire up pedagogoy-map.md to the new pass 1 system so one prompt can make a whole lesson start to finish

## [B8] - a clip for every teaching lesson - "Build the clip library for the whole course" - assets/clips/, data/clips.json, the three roadmaps
- [S1] kids: 39 clips shipped, one exchange per lesson, exams 19 and 36 carry `Clip: -` with the reason. Recut for mono, 1.5 s fade and no chapter track; not to be recut again.
- [S2] `qa/clip.mjs`: a cut now leaves 2 s of air on each end and fades in and out over 1.5 s (`--lead`, `--tail`, `--fade`), so the exchange starts and ends on purpose instead of at the seek.
- [S3] business: `8PnJurh7t_Y` (48:05, human en-US, S01E06) already in `data/pools.json`; index it and read its captions.
- [S4] business lessons 1-14: one exchange per lesson that proves its concept - a question with its answer, or a comment with the response it prompts - measured with `--lesson=<n>`; film-specific words go to `--allow`, never to `Vocabulary:`.
- [S5] business lessons 15-26 and 28-40 (27 and 41 are exams): same routine.
- [S6] business: write the `Clip:` lines, `node qa/roadmap.mjs business/roadmap.md`, commit clips + data/clips.json + roadmap.
- [S7] adult: add long human-captioned Always Sunny uploads to `data/pools.json` (search first, index each).
- [S8] adult lessons 1-12: same routine.
- [S9] adult lessons 13-24 and 26-44 (25 and 45 are exams): same routine.
- [S10] adult: write the `Clip:` lines, `node qa/roadmap.mjs adult/roadmap.md`, commit clips + data/clips.json + roadmap.
- [S11] report: how many lessons got a clip per track, and every `Clip: -` with its reason.
## [B7] - the kids clips, chosen against the rules instead of by ear - "I would like you to find a better clip for lesson 2 as well" - kids/roadmap.md, assets/clips/kids/
- [S1] lesson 1: `as-an-airbender` was cut as `none`, which contradicts the rule at the top of `qa/clip.mjs`. Re-cut from source 16:51 (Is that even possible?, 2.9 s, 1.72 words a second - the same word started twice, and possible with three vowels that do not sound Portuguese) in `lines` mode, and delete the `none` cut.
- [S2] lesson 2: re-cut from source 33:25-33:30 (What is your name? / My name is Tagah, 5.4 s, 1.49 words a second, name twice - the silent e doing its work while the words are visible). Replaces `perfect-timing`.
- [S3] lesson 4: re-cut from source 20:39-20:46 (And I am bored / Master Toph, there is a bird on your head / It looks like it has a message, 6.9 s, 2.77 words a second, zero unfamiliar nouns). Replaces `theres-our-ballast`, which measured 3.43 words a second with four nouns outside the course.
- [S4] `qa/coverage.mjs`: split on commas outside quotes, then re-run all three tracks against `git show ba5685ec^:<track>/roadmap.md` and record every remainder that is a hole rather than a stated cut.
- [S5] kids lesson 13 owns verb/preposition only beside in/on/at; decide whether it gets its own lesson when the kids track is regenerated.
- [S6] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)
- [S7] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)
- [S8] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)
- [S9] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)
- [S10] extra/lesson1-The Capability Map.html — wrap: a .rows holds a .rows directly — a row is a cell's child, never a row's (`check2` · `wrap` · fix)
- [S11] extra/lesson1-The Capability Map.html — wrap: a .rows holds a .rows directly — a row is a cell's child, never a row's (`check2` · `wrap` · fix)
- [S12] extra/lesson1-The Capability Map.html — wrap: a .rows holds a .rows directly — a row is a cell's child, never a row's (`check2` · `wrap` · fix)
- [S13] extra/lesson1-The Capability Map.html — wrap: … and 23 more rows inside rows (`check2` · `wrap` · fix)
- [S14] extra/_t1.html — tag: <figure> is never closed (`check2` · `tag` · fix)
- [S15] extra/_t1.html — wrap: … and 1 more rows inside rows (`check2` · `wrap` · fix)
- [S16] extra/lesson1-The Capability Map.html — 1 block(s) nested inside a block — a block is never a second block (`check2` · `1-block` · fix)
- [S17] extra/lesson1-The Capability Map.html — wrap: … and 27 more rows inside rows (`check2` · `wrap` · fix)
- [S18] extra/_t4.html — 12 block(s) nested inside a block — a block is never a second block (`check2` · `12-block` · fix)

