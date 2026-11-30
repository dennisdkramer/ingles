# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

- make pass 1 give the right output - include quiz, not split the lesson up with a bunch of headlines


## [B8] - a clip for every teaching lesson - "Build the clip library for the whole course" - assets/clips/, data/clips.json, the three roadmaps
- [S9] adult lessons 6-14: one exchange per lesson that proves its concept - a question with its answer, or a comment with the response it prompts - measured with `--lesson=<n>`; film-specific or above-level words go to `--allow`, never to `Vocabulary:`; 2 s of air and a 1.5 s fade on every cut. Lessons 1-5 are cut and their `Clip:` lines written: `use-our-privilege`, `i-actually-find-your-mom`, `theres-this-guy-bruce`, `say-it-with-me`, `hes-in-the-other-room`. The stray adult cut is deleted (S8 done). `hes-in-the-other-room` shipped with `--force` on a vocabulary-only failure (41%, cap 30%) - no window in the pool passes both caps.
- [S10] adult lessons 15-24 and 26-34 (25 is an exam).
- [S11] adult lessons 35-44 (45 is an exam).
- [S12] adult: write the remaining `Clip:` lines, `node qa/roadmap.mjs adult/roadmap.md`, commit clips + data/clips.json + roadmap.
- [S13] report: how many lessons got a clip per track, and every `Clip: -` with its reason.


