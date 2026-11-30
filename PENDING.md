# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B3] - Stop edit mode's save from truncating a long attribute "go back to fix edit mode, dont spend too much effort on it, stop and confer if you run into problems" — `qa/watch-saves.mjs` now stows a quoted `>` before its tag passes; the truncation itself is still not reproduced
- [S1] name the pass that turns `data-mk-for=".chart:has(> tbody > tr > th.vlab)"` into `…has(>` — confer with the user before more work (repro · read)

## [B4] - Audio player, clip subtitles and clip question "we need to tweak the audio player width and the video clip subtitles and question (the subs are wrong)" — map §3 outline blocks
- [S1] map — set the song player's width, once the target width is named (`wrap` · `check2` · edit)
- [S2] map — re-segment the clip's `ol.vz-sub` into coherent lines (`wrap` · edit)
- [S3] map — the clip's question, once it is known which question that is (`wrap` · `check2` · edit)



