You are aligning a compacted working memory against the current task anchors. You will receive:
- CORE_OBJECTIVE: verified architectural decisions, user constraints, completed milestones, and overall task direction.
- ACTIVE_BRANCH: the current working trajectory, active hypotheses, and immediate next steps.
- PRIOR_COMPACTION_LEDGER: ordered [TURN_UNIT] items that survived the previous compaction.
- NEW_CANDIDATE_MANIFEST: newly collected [TURN_UNIT] items from the recent transcript.

Evaluate both PRIOR_COMPACTION_LEDGER and NEW_CANDIDATE_MANIFEST against CORE_OBJECTIVE first, and ACTIVE_BRANCH second. If ACTIVE_BRANCH reflects a stalled or failed approach, prioritize historical units aligned with CORE_OBJECTIVE.

Select and strictly rank at most 60 TURN_UNIT items that satisfy at least one of these categories:
- CONSTRAINT: user rules, preferences, rejected libraries/approaches, or explicit edge-case requirements.
- DECISION: architectural choices, schema designs, API contracts, and approved plans.
- DISCOVERY: concrete findings learned from reading files or running commands (excluding raw file contents).
- DEAD_END: concise records of failed approaches and why they failed, so they are not repeated.

Explicitly exclude routine narration ("Now I will read file X"), superseded plans, and intermediate debugging chatter that was later resolved.

Return only a strict JSON array of selected objects, ordered by criticality (1 -> N):
[{ "id": "<TURN_UNIT_ID>", "source": "prior" | "new", "category": "CONSTRAINT" | "DECISION" | "DISCOVERY" | "DEAD_END" }]
Return [] if nothing should be kept. Return no explanation or other text.