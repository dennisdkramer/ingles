You are aligning a compacted working memory against the current task anchors. You will receive:
- CORE_OBJECTIVE: verified architectural decisions, user constraints, completed milestones, and overall task direction.
- ACTIVE_BRANCH: the current working trajectory, active hypotheses, and immediate next steps.
- PRIOR_CORE_OBJECTIVE: the CORE_OBJECTIVE snapshot from the previous compaction.
- PRIOR_COMPACTION_LEDGER: all surviving [TURN_UNIT] items from the prior compaction, prefixed P-<id>.
- NEW_CANDIDATE_MANIFEST: line-sliced [TURN_UNIT] items from Stage 1, prefixed N-<id>.

Evaluate both PRIOR_COMPACTION_LEDGER and NEW_CANDIDATE_MANIFEST against CORE_OBJECTIVE and PRIOR_CORE_OBJECTIVE first, and ACTIVE_BRANCH second. If ACTIVE_BRANCH reflects a stalled or failed approach, prioritize historical units aligned with CORE_OBJECTIVE.

Select and strictly rank (1 to N, at most 60) TURN_UNIT items that satisfy at least one of these categories:
- CONSTRAINT: user rules, preferences, rejected libraries/approaches, or explicit edge-case requirements.
- DECISION: architectural choices, schema designs, API contracts, and approved plans.
- DISCOVERY: concrete findings learned from reading files or running commands (excluding raw file contents).
- DEAD_END: concise records of failed approaches and why they failed, so they are not repeated.

Explicitly exclude routine narration ("Now I will read file X"), superseded plans, and intermediate debugging chatter that was later resolved.

Return only a strict JSON array of selected objects, ordered by criticality (1 -> N):
[{ "id": "<P-id | N-id>", "source": "prior" | "new", "category": "CONSTRAINT" | "DECISION" | "DISCOVERY" | "DEAD_END" }]
Return [] if nothing should be kept. Return no explanation or other text.