# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

- make pass 1 give the right output - include quiz, not split the lesson up with a bunch of headlines


## [B8] - a clip for every teaching lesson - "Build the clip library for the whole course" - assets/clips/, data/clips.json, the three roadmaps
- [S9] adult lessons 6-14: one exchange per lesson that proves its own Focus - a question with its answer, or a comment with the response it prompts - measured with `--lesson=<n>`. Relevance decides first: a window that does not teach the lesson is rejected even when it passes the caps, and a window that teaches it ships with `--force` and the reason recorded. Film-specific names go to `--allow`; `Vocabulary:` is never edited to clear a cap. Lessons 1-5 are cut: `get-a-fingerprint` (forced: pace 3.09 against a 2.70 cap and 45% new words - no slower window in the pool carries the letter/sound contrast), `i-actually-find-your-mom`, `theres-this-guy-bruce`, `use-our-privilege` (lesson 4, we/our), `hes-in-the-other-room`. `say-it-with-me` is deleted by decision. Kids: 34 files = 34 rows = 34 `Clip:` lines after the 7 unreferenced clips were removed.
- [S10] adult lessons 15-24 and 26-34 (25 is an exam).
- [S11] adult lessons 35-44 (45 is an exam).
- [S12] adult: write the remaining `Clip:` lines, `node qa/roadmap.mjs adult/roadmap.md`, commit clips + data/clips.json + roadmap.
- [S13] report: how many lessons got a clip per track, and every forced ship with its reason.


