# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

 - make pass 1 give the right output - include quiz, not split the lesson up with a bunch of headlines
 
 -video clip fetching and make a decision on music/video frequency
 
 - guidance in pass 1 for how to integrate music/video
 
 - specify inclusions in the roadmap
 
- make sure the lesson tracks actually teach everything that the student needs (directions missing from business track)

- wire up pedagogoy-map.md to the new pass 1 system so one prompt can make a whole lesson start to finish

## [B4] - close every hole the concept-ordered rewrite opened — "I need the tracks to be comprehensive" — kids/business/adult roadmap.md
- [S1] kids: 189 of 556 words have no home (186 lexical). By the lesson that used to teach them: facts about animals (cat, dog, spider, snake, bite, sting, slaps, hits different); app and device verbs (search, scroll, type, click, charge, log in, chat, lol, wtf); sense and opinion words (taste, sound, smell, opinion, truth, joke, secret); gift and favour nouns (gift, card, favor, prize, ride, winner, coin, tip, balloon); travel (weather, party, trip, crowd, line, beach, hill, farm, hotel); the future and plan set (reminder, group chat, selfie, movie, concert, camping, barbecue, fit check); perfect and experience (write, win, lose, hear, feel, send, spend, sell, tell, try, mountain, cave, island, jungle, snowboard, surf); time spans (age, childhood, high school, first time, last time, month, year, decade, anniversary, day one); ranking (champion, record, medal, trophy, legend, ranking, scoreboard, rival, season); reported speech (rumor, whisper, shout, reply, argument, apology, gossip); agreement (me neither, me too, same here, right?, seriously, for real, I guess); tone (emoji, meme, vibe, flex, brb, idk, tbh, ngl, dm).
- [S2] kids: two systems, not only words, lost their home — verb+preposition (wait for, depend on, listen to, agree with, belong to, worry about, ask for, pay for, laugh at, think about) has no lesson, and the new past-simple lesson fills its list with regular verbs, so take, keep, leave, find, buy, bring, catch, throw, break, fall have nowhere. Give verb+preposition its own lesson after the prepositions one, and put the irregulars inside the past-simple lesson.
- [S3] business: 290 of 524 have no home (234 lexical), and directions is a system. Restore directions as a lesson after the commands lesson (take a left, go straight, past the, at the end of, can't miss it, across from, next to, on the corner), then fold: time phrases into the deadlines lesson (until, by then, ago, during, within, for a week, in an hour, two days ago, at the latest); request frames into can/could/would (could you, would you mind, of course, sure, no problem, let me, help with, send me); work-regret into the unreal conditional (should have, could have, I'm afraid, a slight delay, it slipped, two weeks behind, keep you posted); reporting frames into reported speech (wanted to know, insist, clarify, pass on, check with, update you, in person); data terms into the figure lesson (average, target, share, at most, too early to say, ballpark figure); idioms into the idiom lesson (swing by, drop the ball, a level playing field, step up, call it, the final whistle); calendar words into the numbers lesson (hour, minute, week, month, year).
- [S4] adult: 88 of 336 have no home, though the track now carries more vocabulary than before. Re-home the clusters still worth teaching: the result set (screwed, cooked, done for, fix, sort out, make it, figure out); duration (all day, all week, these days, for ages, at it, grind, hustle); quantity (plenty of, a bit of, tons of); place (in the middle of, on the corner, next to, across from, a few, no idea); catching up (long time no see, catch up, fill in, spill the beans, come clean, bring up, go through); and the four pragmatics that were lessons and must survive as vocabulary or Also carries: slang currency (basic, extra, sick, dope, bogus, hype), humour (storytime, just kidding, no but seriously, on a serious note), self-expression (straight up, no filter, real talk, to be honest), and AAVE respect with attribution.
- [S5] American spellings: favourite, neighbour and rumour drifted into the kids and business files in a course whose register is American — favourite -> favorite, neighbour -> neighbor, rumour -> rumor.
- [S6] re-run `node qa/coverage.mjs` on each track, reading the previous commit's file (`git show ba5685ec^:kids/roadmap.md`), until every remainder is a cut the roadmap states in its own words.

## [B5] - retune the guidelines to the two-pass split — "pass 1 should be creating the training, authoring the dialog, directly; give pass 2 the power to choose any activity section to transform into a game" — .clinerules/.clinerules.md, PEDAGOGY-MAP.md, scripts/audit_draft.py
- [S1] `.clinerules`: delete TRAIN_HERE, QUIZ_HERE, DIALOG_HERE and GAME_HERE (§13, §56-61, §65). Pass 1 writes the activity as its own HTML — the gap with its data-answer, the option set, the dialog turns — and keeps only MUSIC_HERE, the new CLIP_HERE and MAP_HERE, because those need an asset or a drawing that pass 2 owns.
- [S2] `.clinerules`: pass 1 owes one activity per section and a closing quiz, and no new headline for every idea.
- [S3] `scripts/audit_draft.py`: count the authored training instead of the directives — sections, gaps with data-answer, options, dialog turns, quiz items — and fail a section with no activity, a lesson with no closing quiz, and an item with no answer.
- [S4] `PEDAGOGY-MAP.md`: restore the 46-line owner version from checkpoint 7316d2fb as the base, then take out every pass-1 mention that survives, so the map reads only as what the builder does with a finished draft.
- [S5] `PEDAGOGY-MAP.md`: pass 2 may turn any activity cell into a game of its choosing, and may rewrite that activity's items and answers so they fit the game, with the change and its reason in the commit message.
- [S6] one prompt runs pass 1, the audit, pass 2 and verify to a finished lesson.

## [B6] - build the video clip tool — "i want actual video not just audio clipped out" — qa/clip.mjs, assets/, Capability Map
- [S1] DONE `qa/clip.mjs --find-source="<query>"` prints eight candidates with duration and whether English captions exist, human or auto, and writes nothing. `.cache/clips/<id>.json` holds the untracked index; `.cache/` is ignored.
- [S2] DONE captions are human before auto, pulled as VTT, and each cue keeps only the words it added — auto-captions scroll, so the previous cue's tail is matched against this cue's head and stripped. `--finds=` refuses a phrase the captions do not contain, and `--list` marks a line whose caption has a gap.
- [S3] DONE the cut is video: `--download-sections` pulls only the window, ffmpeg re-encodes to 426x240 h264 + 64k aac, faded at both ends, and the shipped length is read back from the mp4's own `mvhd`. `--min=15` grows the window by whole caption lines and never crosses a pause over 2.5 s, so a coherent 22 s exchange beats a truncated 15 s one.
- [S4] DONE prints the figure, one `data-t` per line, and updates `data/clips.json`. Nothing identifying is printed: no credit line, no source URL on the page.
- [S5] DONE `--link-only` ships no file and prints a link that opens the source at the start time.
- [S6] DONE the player takes `<video class="vz-video">` where it required `<audio>`, sets `playsinline`, lights `.vz-script` lines as well as `.vz-lyrics`, and scrolls only a `.is-window` list. `qa/clip.test.mjs` proves it in jsdom (12 assertions); `qa/clip-preview.html` shows the three transcript forms.
- [S7] TO DO the Capability Map gains one `#clip` specimen beside the `#music` one, so pass 2 copies the figure instead of reproducing it.
- [S8] TO DO one clip per lesson per track (kids 33, business 39, adult 41 after B4), each `Reference:` line in the roadmap naming the show, the exchange and the point it proves — kids Avatar, business Breaking Bad, adult It's Always Sunny, with a cross-track clip only where it is the best example of its concept.
- [S9] DONE selection is a search, not a memory: `data/pools.json` lists a show's long captioned uploads, `data/clip-patterns.json` holds one query per concept slug (61 written), and `--pool=<show> --concept=<slug>` prints candidates with line numbers, timestamps and context. Measured: the Always Sunny montage indexes 2,570 lines of garbled auto-caption (montage audio, `[Music]` cues) and is unusable; the Breaking Bad compilation and its three scene uploads index 603 lines of clean continuous dialogue. Bracketed sound cues are dropped and the cache carries a parser version, so a stale index rebuilds instead of being trusted.
- [S10] DONE the roadmap entry carries `Clip: <show>/<slug> · <mode> · "<line>" · <purpose> · <follow-up>`, and `qa/roadmap.mjs` refuses five-parts-missing, a mode outside lines|dialog|none, a purpose outside illustrate|read aloud|decode|listen, a `none` clip that only illustrates, a slug absent from `data/clips.json`, and a quoted line absent from that clip's transcript. Proven on all four failure modes plus one pass.
- [S11] BLOCKED the kids pool: Avatar (two queries) and Adventure Time both answer "this video is not available" for every hit, so no source can be indexed. Needs `--cookies-from-browser` from the owner's browser, or a different anchor show, before the kids track can be seeded at all.
- [S12] TO DO `--allow="Name,Name"` so a captioned proper noun that auto-captions mangle does not defeat `--finds`, and `--fill` to transcribe a bleeped word at cut time.

