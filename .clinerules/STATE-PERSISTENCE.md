<state_persistence_rules>

# State Persistence

## Purpose

`state.json` stores resolved task state so later turns and post-compaction contexts can read concrete values directly through `->[KEY]` or `->[PARENT.KEY]` without re-computing multi-factor syntheses or carrying unexecuted conditional logic forward. It is task-local and lives beside the task summary at `.cline-summaries/<taskId>/state.json`, keyed by the Cline `taskId`.

## Declared State Keys

Persistence is declaration-driven: only keys explicitly named by an active instruction are persisted. Do not infer, auto-classify, or emit other keys from prose, rules, or placeholder tokens; when no instruction names a key, nothing is persisted.

A declaration names the state key directly or uses the `[PERSIST]` marker below.

## Persist Marker

`[PERSIST]` is a reserved directive, not a state key; never persist `PERSIST`.

When `[PERSIST]` is directly followed by another `[KEY]` — including through `->[PERSIST][KEY]` — resolve that `[KEY]`'s value and emit it as `<set_state key="KEY">…</set_state>` when the key is instantiated or updated. The emitted state key is the token following `[PERSIST]`, with spaces normalized to underscores when the source token uses spaces (for example, `[KNOWN VOCABULARY]` → `KNOWN_VOCABULARY`). `->[PERSIST][VOICE]` emits `VOICE`; `->[PERSIST][DIFFICULTY.CEFR_LEVEL]` emits `DIFFICULTY.CEFR_LEVEL`.

Place `->[PERSIST][KEY]` only where the key is instantiated or updated, not at every reference to it. Emit once when the value is first resolved or changes; do not re-emit unchanged values every turn.

## Emission Protocol

When a declared key is created or changed — including when a conditional override, fallback branch, or multi-factor synthesis resolves to a value, or when an already-derived value is superseded — emit its resolved value:

```xml
<set_state key="KEY">
resolved value
</set_state>
```

- Use dotted keys for hierarchy: `PARENT.CHILD` is stored as a nested object inside `state.json`.
- Emit only the resolved value; never emit the unexecuted conditional rules, override branches, or fallback logic that produced it.
- Emit once per change. Do not re-emit unchanged keys every turn.
- Emit in an assistant text block, not inside internal reasoning.
- Do not manually read or dump `state.json` during normal execution; read values through `->[KEY]` / `->[PARENT.KEY]`. Read the file only when restoring state after compaction.
- Emit before the summary write when possible (for example, in the assistant message accompanying the tool call where the value is resolved). Emissions in the final response are collected on the next prompt submit.
- The PostToolUse hook on summary writes and the prompt-submit hook collect `<set_state>` blocks from assistant text blocks and atomically update `state.json`.

## Synthesize vs Structured Extraction

Choose the emitted value shape by what future steps need to consume:

- **Structured Extraction** — use when the source contains concrete sub-fields, mappings, identifiers, or ordered steps that must be preserved deterministically. Emit a valid JSON object/array inside `<set_state>`. Preserve every concrete field and value; do not convert structured data into vague prose, do not drop fields, and do not invent fields.
  Example: a task contract with `{ "outputs": ["..."], "sources": ["..."], "limits": {...} }`.
- **Synthesized Abstraction** — use when multiple interacting constraints, rules, conditional overrides, or fallback branches must be resolved into one concrete directive for future use. Evaluate the conditions once and emit the resolved directive as the value. Never carry the if/else override logic or unresolved alternatives into `state.json`.
  Example: `<set_state key="VOICE">Use American English in a playful gaming register; ...</set_state>` rather than copying the conditional rules that produced it.
- **Flat lists** — use a flat JSON array for long lists of homogeneous single items (for example, a vocabulary list) alongside nested objects; keep nested objects for structured records.

Decision rule: if future use needs individual fields/steps preserved, emit structured JSON; if future use needs one resolved directive after applying conditions, emit the synthesized result. When both are needed, store the structured fields as child keys and keep any parent-level synthesis in the reserved `_synthesis` field (for example `PARENT._synthesis`).

## Compaction State Store

The same `.cline-summaries/<taskId>/state.json` store carries the compaction state fields, managed by `tools/write-summary.mjs`:
- `CORE_OBJECTIVE` — high-inertia verified architectural decisions, user constraints and directives (including non-conflicting side instructions until superseded), completed milestones, and overall direction; never overwritten by failed experiments or temporary detours.
- `ACTIVE_BRANCH` — volatile current trajectory, active hypotheses, and immediate next steps.
- `PRIOR_COMPACTION_LEDGER` — ordered array of surviving `TURN_UNIT` objects from the previous compaction cycle.
- `PRIOR_CORE_OBJECTIVE` — snapshot of `CORE_OBJECTIVE` at the previous compaction cycle, used to anchor historical ledger items.

Per-turn summary writes must emit `<core_objective>...</core_objective>` and `<active_branch>...</active_branch>`; `UNCHANGED` in `<core_objective>` retains the existing value, and `PRIOR_COMPACTION_LEDGER` and `PRIOR_CORE_OBJECTIVE` stay untouched during normal turns. Compaction updates `PRIOR_COMPACTION_LEDGER` and sets `PRIOR_CORE_OBJECTIVE` to the current `CORE_OBJECTIVE` through `tools/write-summary.mjs --ledger`.

## Nested Keys and Parent Invalidation

- Dotted keys (`PARENT.CHILD`) create/traverse nested JSON objects. Missing intermediate objects are created. If a parent held a scalar/synthesized string and a child is written, the scalar is replaced by an object and the change is reported as a warning; the stale parent summary never remains available to contradict the child.
- If a parent object contains the reserved `_synthesis` field and any child key is updated, `_synthesis` is cleared and a warning is emitted. A stale parent synthesis must never silently contradict an updated child.
- Later emissions for the same key overwrite only that key; sibling keys remain intact.

</state_persistence_rules>
