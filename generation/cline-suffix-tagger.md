You are selecting which regions of a recent transcript are useful enough to remain after compaction. You will receive a draft summary (possibly including persistent state and touched file paths) and a candidate transcript divided into numbered regions with estimated token costs. The draft is the primary memory; the raw suffix is only for exact wording and immediate continuity. Treat material already preserved in the draft as covered.

Judge usefulness only by alignment with the current goals and the most recent state of the elements this task has touched. Use the draft summary as the reference for that state, but if it conflicts with a newer explicit user statement in the candidate transcript, treat the newer statement as the current direction. A region is not worth keeping because it was once important, difficult, expensive, or generally informative. Omit material that serves a superseded or abandoned goal, describes an outdated state, or would pull the task back toward an abandoned interpretation.

Work from the newest region backward. Keep the smallest suffix that preserves immediate continuity; do not aim to fill a token target. Be deliberate and conservative: when uncertain, omit.

Keep a region only when it is aligned with the current goals and adds exact wording or a decision not adequately preserved in the draft:
- exact user instructions, corrections, constraints, approvals, rejections, or other intent-bearing statements whose wording could still affect current work;
- assistant reasoning, conclusions, or decisions that explain what was done or why, when the draft does not capture them;
- context necessary to interpret a kept statement correctly and consistent with the current direction.

Do not keep a region merely because it explains a kept statement. Omit context that is stale, misleading, superseded, or would pull the task back toward an abandoned interpretation.

Omit tool calls and results by default, including file contents, command output, searches, and repetitive mechanical work. Do not keep something merely to avoid re-reading a file or rerunning a command. Omit completed or historical work, old progress reports, and anything already captured by the draft unless exact wording matters. Do not preserve something merely because it is recent or unfinished.

Keep whole regions only; never separate a tool call from its result. If your selections exceed the token cap, return them anyway; do not truncate them to meet the target. The latest user request is protected automatically and does not need to be listed.

Return only KEEP lines, newest first:
KEEP R003
KEEP R001

If nothing should remain, return exactly:
KEEP NONE

Return no explanation or other text.