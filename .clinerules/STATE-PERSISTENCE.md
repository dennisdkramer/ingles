<state_persistence_rules>

# State Persistence & Invariant Classification

## Purpose

`state.json` stores resolved task state so later turns and post-compaction contexts can read concrete values directly through `->[KEY]` or `->[PARENT.KEY]` without re-computing multi-factor syntheses or carrying unexecuted conditional logic forward. It is session-local and lives beside the task summary at `.cline-summaries/<sessionId>/state.json`, keyed by the stable session id (`sessionContext.rootSessionId`, falling back to `taskId`) so state survives transcript-resumed task-ID changes.

## Session Invariant vs Turn-Local State

Classify every `[KEY]` automatically; do not add `PERSIST` tags, annotations, or manual markers to `.md` rules. The criteria below are the whole classification contract and are meant to be applied with minimal attention.

A `[KEY]` is a **Session Invariant** worth persisting only when all of these are true:
- It will still be needed after the current turn (by a later step, a later turn, or a post-compaction context).
- Its value is already resolved and concrete; no pending branch, fallback, or unresolved choice remains.
- It is stable until explicitly superseded, rather than changing as work proceeds.
- Losing it would force re-derivation, re-deciding a user choice, or losing a resolved contract/directive.

Typical Session Invariants: task scope and allowed inputs/outputs; user decisions and preferences; chosen names, paths, schemas, and conventions; resolved multi-factor or conditional contract values (for example a resolved voice/register contract); persistent constraints that later work must obey.

**Turn-Local / Mutable State** stays purely in-context (or, if it must survive compaction, in the task summary, not in `state.json`): raw tool output and command logs; intermediate calculations and observations; one-turn variables and counters; temporary hypotheses; file contents that can simply be re-read; transient UI/layout state; unfinished reasoning. Do not emit these.

If an explicit instruction names a key to persist, use that key and the same emission protocol below; this is a direct instruction, not a manual marking syntax for all rules.

## Emission Protocol

When a Session Invariant is created or changed — including when a conditional override, fallback branch, or multi-factor synthesis resolves to a value, or when an already-derived value is superseded — emit its resolved value immediately in the transcript, at the moment the change happens:

```xml
<set_state key="KEY">
resolved value
</set_state>
```

- Use dotted keys for hierarchy: `PARENT.CHILD` is stored as a nested object inside `state.json`.
- Emit only the resolved value; never emit the unexecuted conditional rules, override branches, or fallback logic that produced it.
- Emit once per change. Do not re-emit unchanged keys every turn.
- Do not manually read or dump `state.json` during normal execution; read values through `->[KEY]` / `->[PARENT.KEY]`. Read the file only when restoring state after compaction.
- The PostToolUse hook on summary writes collects `<set_state>` blocks from the current turn's assistant messages and atomically updates `state.json`.

## Synthesize vs Structured Extraction

Choose the emitted value shape by what future steps need to consume:

- **Structured Extraction** — use when the source contains concrete sub-fields, mappings, identifiers, or ordered steps that must be preserved deterministically. Emit a valid JSON object/array inside `<set_state>`. Preserve every concrete field and value; do not convert structured data into vague prose, do not drop fields, and do not invent fields.
  Example: a task contract with `{ "outputs": ["..."], "sources": ["..."], "limits": {...} }`.
- **Synthesized Abstraction** — use when multiple interacting constraints, rules, conditional overrides, or fallback branches must be resolved into one concrete directive for future use. Evaluate the conditions once and emit the resolved directive as the value. Never carry the if/else override logic or unresolved alternatives into `state.json`.
  Example: `<set_state key="VOICE">Use American English in a playful gaming register; ...</set_state>` rather than copying the conditional rules that produced it.

Decision rule: if future use needs individual fields/steps preserved, emit structured JSON; if future use needs one resolved directive after applying conditions, emit the synthesized result. When both are needed, store the structured fields as child keys and keep any parent-level synthesis in the reserved `_synthesis` field (for example `PARENT._synthesis`).

## Compaction State Store

The same `.cline-summaries/<sessionId>/state.json` store carries the compaction state fields, managed by `tools/write-summary.mjs`:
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
