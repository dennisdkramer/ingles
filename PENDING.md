# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

 - make pass 1 give the right output - include quiz, not split the lesson up with a bunch of headlines
 
 - video clip fetching and make a decision on music/video frequency

 - guidance in pass 1 for how to integrate music/video
 
 - specify inclusions in the roadmap
 
- make sure the lesson tracks actually teach everything that the student needs (directions missing from business track)

- wire up pedagogoy-map.md to the new pass 1 system so one prompt can make a whole lesson start to finish

## [B8] - Remaining work the roadmap pass exposed
- [S1] kids clips: re-cut lesson 1 as "Is that even possible?" in lines, lesson 2 as "What's your name?", lesson 4 as "Birds on your head"; keep im-getting-old; delete as-an-airbender, perfect-timing, theres-our-ballast
- [S2] qa/coverage.mjs: split on commas outside quotes, so the three residual counts stop being upper bounds
- [S3] .clinerules: pass 1 writes training as real HTML — TRAIN_HERE / QUIZ_HERE / DIALOG_HERE / GAME_HERE come out of the file and out of scripts/audit_draft.py, which then counts .gap, option items, dialog turns and the closing quiz
- [S4] seed one clip per lesson: read the roadmap's Clip line, run qa/clip.mjs against the pool, cut, record in data/clips.json, write the Clip line back
- [S5] kids lesson 13 owns verb/preposition only beside in/on/at; decide whether it gets its own lesson when the kids track is regenerated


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
- [S7] the clip contract between the passes: the roadmap `Clip:` line is pass 1's input, and `data/clips.json` holds the exact timed lines. Pass 1 writes the lesson around the clip in the form the line names — `lines` puts the proved line and its neighbours in the text; `dialog` writes the turns as a dialog with its speakers; `none` writes no transcript at all and adds the listening or decode activity that withholding the words demands. Pass 2 builds the `<figure class="vz-play">` with `<video class="vz-video">` in that same form and never rewrites a word of it.

## [B6] - build the video clip tool — "i want actual video not just audio clipped out" — qa/clip.mjs, assets/, Capability Map
- [S1] DONE `qa/clip.mjs --find-source="<query>"` prints eight candidates with duration and whether English captions exist, human or auto, and writes nothing. `.cache/clips/<id>.json` holds the untracked index; `.cache/` is ignored.
- [S2] DONE captions are human before auto, pulled as VTT, and each cue keeps only the words it added — auto-captions scroll, so the previous cue's tail is matched against this cue's head and stripped. `--finds=` refuses a phrase the captions do not contain, and `--list` marks a line whose caption has a gap.
- [S3] DONE the cut is video: `--download-sections` pulls only the window, ffmpeg re-encodes to 426x240 h264 + 64k aac, faded at both ends, and the shipped length is read back from the mp4's own `mvhd`. `--min=15` grows the window by whole caption lines and never crosses a pause over 2.5 s, so a coherent 22 s exchange beats a truncated 15 s one.
- [S4] DONE prints the figure, one `data-t` per line, and updates `data/clips.json`. Nothing identifying is printed: no credit line, no source URL on the page.
- [S5] DONE `--link-only` ships no file and prints a link that opens the source at the start time.
- [S6] DONE the player takes `<video class="vz-video">` where it required `<audio>`, sets `playsinline`, lights `.vz-script` lines as well as `.vz-lyrics`, and scrolls only a `.is-window` list. `qa/clip.test.mjs` proves it in jsdom (12 assertions); `qa/clip-preview.html` shows the three transcript forms.
- [S7] DONE the Capability Map carries the `#clip` specimen: one figure per show and per inclusion type — Breaking Bad in `lines`, the kids exchange in `dialog` with `data-sp` turns, It's Always Sunny in `none` — beside the prose that fixes the three modes and that `none` needs something to answer.

- [S8] TO DO one clip per lesson per track (kids 33, business 39, adult 41 after B4), each `Reference:` line in the roadmap naming the show, the exchange and the point it proves — kids Avatar, business Breaking Bad, adult It's Always Sunny, with a cross-track clip only where it is the best example of its concept.
- [S9] DONE selection is a search, not a memory: `data/pools.json` lists a show's long captioned uploads, `data/clip-patterns.json` holds one query per concept slug (61 written), and `--pool=<show> --concept=<slug>` prints candidates with line numbers, timestamps and context. Measured: the Always Sunny montage indexes 2,570 lines of garbled auto-caption (montage audio, `[Music]` cues) and is unusable; the Breaking Bad compilation and its three scene uploads index 603 lines of clean continuous dialogue. Bracketed sound cues are dropped and the cache carries a parser version, so a stale index rebuilds instead of being trusted.
- [S10] DONE the roadmap entry carries `Clip: <show>/<slug> · <mode> · "<line>" · <purpose> · <follow-up>`, and `qa/roadmap.mjs` refuses five-parts-missing, a mode outside lines|dialog|none, a purpose outside illustrate|read aloud|decode|listen, a `none` clip that only illustrates, a slug absent from `data/clips.json`, and a quoted line absent from that clip's transcript. Proven on all four failure modes plus one pass.
- [S11] DONE the studio shows are unreachable through YouTube from this machine (Avatar and Adventure Time answer "not available"; Brave's cookie store cannot be decrypted and no other browser session can be borrowed). They are not needed: the owner's own MKV in `~/Videos` carries English `subrip` tracks, `ffmpeg -map 0:9 -c:s srt` extracts them, and `--subs` + `--file` cut from the file itself — 1,132 lines of clean dialogue, five clips cut in about five seconds each.
- [S13] DONE the adult pool is human captions, not montages: the two official Always Sunny scene uploads (107 and 123 lines, `human:en`) plus the Pepe Silvia scene. The 63-minute montage is out — its auto-captions were garbled beyond use. Human captions before auto is now the pool's stated rule.

- [S12] TO DO `--allow="Name,Name"` so a captioned proper noun that auto-captions mangle does not defeat `--finds`, and `--fill` to transcribe a bleeped word at cut time.

## [B8] - the kids clips, chosen against the rules instead of by ear — "you can use my browser cookies… either pick a different compilation or use shorter clips" and "I'd like you to find a better clip for lesson 2 as well" — kids/roadmap.md, assets/clips/kids/
- [S6] the pronoun grid is one form short in three places, because 16 words is the cap and the paradigm needs more: kids 9 has no pronoun `his`/`hers`, adult 22 has no `hers`, business has no `its`. Either the cap admits a closed-class exception for a lesson whose concepts are all `pronoun/`/`possessive/` (the whole paradigm in one lesson, which is how it is learned), or a second two-word lesson takes them. Decide before the tracks are regenerated.
- [S1] lesson 1 keeps `as-an-airbender`? NO — it was cut as `none`, which contradicts the rule now at the top of `qa/clip.mjs`. Re-cut lesson 1 from source 16:51 ("Is... Is that even possible?", 2.9 s, 1.72 words a second — the same word started twice, and *possible* with three vowels that do not sound Portuguese) in `lines` mode, and delete the `none` cut
- [S2] lesson 2 re-cut from source 33:25–33:30 ("What's your name?" / "Tagah." / "My name is Tagah.", 5.4 s, 1.49 words a second, *name* twice — the silent e doing its work while the words are visible). Replaces `perfect-timing`
- [S3] lesson 4 re-cut from source 20:39–20:46 ("And I'm bored." / "Master Toph, there's a bird on your head." / "And? It looks like it has a message.", 6.9 s, 2.77 words a second, zero unfamiliar nouns). Replaces `theres-our-ballast`, which measured 3.43 words a second with four nouns outside the course
- [S4] lesson 3 keeps `im-getting-old` (2.56 words a second, two contractions — approved)
- [S5] every one of the 34 kids lessons gets its `Clip:` line, cut from the MKV's own subtitle track, never above the pace or vocabulary ramp stated in `qa/clip.mjs`

