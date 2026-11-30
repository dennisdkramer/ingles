# [HANDLING]
Author ([Bn]=(Batch), [Sn]=(Step)) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---

# [CURRENT]

## [B3] - Edit mode's save no longer mangles the page "go back to fix edit mode, dont spend too much effort on it, stop and confer if you run into problems" — a save now keeps every line it did not touch (`engine2.js:336`, `0eac9af8`); the truncated attribute of `740024c2` was the stale watcher (PID 6032, started 11-29 21:23, before `stow` at 15:08 and the refuse-guard at 15:59) and it is restarted, so the next save lands through the current `qa/watch-saves.mjs`. Open item: none of this is proven until a save is taken through the respawned watcher.

