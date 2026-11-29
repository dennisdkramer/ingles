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

## [B7] - the kids clips, chosen against the rules instead of by ear - "I would like you to find a better clip for lesson 2 as well" - kids/roadmap.md, assets/clips/kids/
- [S1] lesson 1: `as-an-airbender` was cut as `none`, which contradicts the rule at the top of `qa/clip.mjs`. Re-cut from source 16:51 (Is that even possible?, 2.9 s, 1.72 words a second - the same word started twice, and possible with three vowels that do not sound Portuguese) in `lines` mode, and delete the `none` cut.
- [S2] lesson 2: re-cut from source 33:25-33:30 (What is your name? / My name is Tagah, 5.4 s, 1.49 words a second, name twice - the silent e doing its work while the words are visible). Replaces `perfect-timing`.
- [S3] lesson 4: re-cut from source 20:39-20:46 (And I am bored / Master Toph, there is a bird on your head / It looks like it has a message, 6.9 s, 2.77 words a second, zero unfamiliar nouns). Replaces `theres-our-ballast`, which measured 3.43 words a second with four nouns outside the course.
- [S4] `qa/coverage.mjs`: split on commas outside quotes, then re-run all three tracks against `git show ba5685ec^:<track>/roadmap.md` and record every remainder that is a hole rather than a stated cut.
- [S5] kids lesson 13 owns verb/preposition only beside in/on/at; decide whether it gets its own lesson when the kids track is regenerated.

## [B9] - business cannot run through batch_author.py at all - it opens `<track>/track_ledger.json` before every pass and business has none - business/track_ledger.json
- [S1] only `kids/track_ledger.json` and `adult/track_ledger.json` exist. `current_lesson` is 37 if the 36 existing business pages stand, but `unlocked_lemmas` must hold what those 36 lessons actually taught or pass 1 will re-teach words as new. Decide: derive it from the existing pages, start it empty and regenerate the track, or fill it by hand from the roadmaps.

## [B8] - the citations the file sweep left behind - engine4.js
- [S1] `engine4.js` has 79 comments citing `qa/NOTES.md` item numbers (`item [40]`, `31: the miss sound 50% quieter`, `item [37]` …) and the file is deleted. Each comment still states its rule, so nothing is lost by leaving them, but the citations now point at nothing. Strip the parentheticals — they come in three shapes, so it is a careful pass, not one regex.
- [S2] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)
- [S3] extra/lesson1-The Capability Map.html — tag: <div> is never closed (`check2` · `tag` · fix)

