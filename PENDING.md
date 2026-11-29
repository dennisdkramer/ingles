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

## [B5] - retune the guidelines to the two-pass split - "pass 1 should be creating the training, authoring the dialog, directly; give pass 2 the power to choose any activity section to transform into a game" - .clinerules/.clinerules.md, PEDAGOGY-MAP.md, scripts/audit_draft.py
- [S1] `.clinerules`: pass 1 owes one activity per section and a closing quiz, and no new headline for every idea.
- [S2] `scripts/audit_draft.py`: count the authored training instead of the directives - sections, gaps with data-answer, options, dialog turns, quiz items - and fail a section with no activity, a lesson with no closing quiz, and an item with no answer. It still counts TRAIN_HERE and QUIZ_HERE, which can only now be zero.
- [S3] `PEDAGOGY-MAP.md`: it reads only as what the builder does with a finished draft; every surviving pass-1 mention inside the build rules comes out.
- [S4] `PEDAGOGY-MAP.md`: pass 2 may turn any activity cell into a game of its choosing, and may rewrite that activity items and answers so they fit the game, with the change and its reason in the commit message.
- [S5] one prompt runs pass 1, the audit, pass 2 and verify to a finished lesson.
- [S6] the clip contract between the passes: the roadmap `Clip:` line is pass 1 input, and `data/clips.json` holds the exact timed lines. Pass 1 writes the lesson around the clip in the form the line names - `lines` puts the proved line and its neighbours in the text; `dialog` writes the turns with their speakers; `none` writes no transcript and adds what the lesson does with the words instead. Pass 2 builds the `<figure class="vz-play">` with `<video class="vz-video">` in that same form and never rewrites a word of it.

## [B6] - the clip library
- [S1] `--allow="Name,Name"` so a captioned proper noun that auto-captions mangle does not defeat `--finds`, and `--fill` to transcribe a bleeped word at cut time.
- [S2] one clip per lesson per track (kids 34, business 39, adult 43), each `Clip:` line naming the show, the exchange and the point it proves - kids from the MKV own subtitle track, business Breaking Bad, adult It is Always Sunny, a shared clip only where it is the best example of its concept - never above the pace or vocabulary ramp stated at the top of `qa/clip.mjs`.

## [B7] - the kids clips, chosen against the rules instead of by ear - "I would like you to find a better clip for lesson 2 as well" - kids/roadmap.md, assets/clips/kids/
- [S1] lesson 1: `as-an-airbender` was cut as `none`, which contradicts the rule at the top of `qa/clip.mjs`. Re-cut from source 16:51 (Is that even possible?, 2.9 s, 1.72 words a second - the same word started twice, and possible with three vowels that do not sound Portuguese) in `lines` mode, and delete the `none` cut.
- [S2] lesson 2: re-cut from source 33:25-33:30 (What is your name? / My name is Tagah, 5.4 s, 1.49 words a second, name twice - the silent e doing its work while the words are visible). Replaces `perfect-timing`.
- [S3] lesson 4: re-cut from source 20:39-20:46 (And I am bored / Master Toph, there is a bird on your head / It looks like it has a message, 6.9 s, 2.77 words a second, zero unfamiliar nouns). Replaces `theres-our-ballast`, which measured 3.43 words a second with four nouns outside the course.
- [S4] `qa/coverage.mjs`: split on commas outside quotes, then re-run all three tracks against `git show ba5685ec^:<track>/roadmap.md` and record every remainder that is a hole rather than a stated cut.
- [S5] kids lesson 13 owns verb/preposition only beside in/on/at; decide whether it gets its own lesson when the kids track is regenerated.
