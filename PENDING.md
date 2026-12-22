# [HANDLING]
Author ([Bn]=(Batch (eg. "Generate lesson NN")), [Sn]=(Step (eg. Pass 1))) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
	`- [Sn] - <label "Pending"/"In Progress"/"Done"> <One short sentence describing what the step will do>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---
	
# [CURRENT]

## [B16] - Review system rules and hook "Review the system rules and PostToolUse hook for answer-emission and tool-only-turn behavior, including disabling ask_question in that layer." `generation/cline-rules-vscode.md` `CLINE_CLI_RULES.md` `.clinerules/hooks/` `tools/patch-cline-prompt.mjs`
	- [S1] - Pending - Review the system rules and hook for answer-emission, terminal-tool, and recency-reinforcement behavior, including disabling ask_question in the rules/hook layer and determining whether tool-schema disablement is also required.
	- [S2] - Pending - Test a minimal response-body/no-tool-only-turn contract and the revised hook independently, then combine only the changes that improve adherence without suppressing substantive answers.
	- [S3] - Pending - Apply only the approved rule/hook changes and verify them in fresh tasks before committing.

## PARKED [B19] - Finish CLI lesson-generation KV integration "Wire the trimmed CLI-only lesson pipeline to the new KV resolver after the resolver core is built." `LESSON_GENERATOR.md` `generation/` `.clinerules/`
	- [S1] - Pending - Replace `LESSON_GENERATOR.md`'s lesson flow with pre-run KV resolution instructions (author `kv.json` beside `.cline-summaries/<taskId>/state.json`, do not emit `<set_state>`, and pass the task ID to `batch_author.py`).
	- [S2] - Pending - Trim CLI lesson-generation rules/system prompt for the CLI-only pipeline and remove the rolling-batch process.
	- [S3] - Pending - Update pass instructions to retrieve values with `get_kv_values` or resolved files with `load_resolved_doc` instead of reading `voice.md` and other source files directly.
	- [S4] - Pending - Define persist-tag syntax and automatic persist-tag handling for the KV system.
	- [S5] - Pending - Add the lesson-generation marker/hook-bypass path and settle summary-anchor behavior for lesson tasks.
	- [S6] - Pending - Design the compact low-attention `KNOWN_VOCABULARY` snapshot and carry KV state across compaction.
	- [S7] - Pending - Decide whether KV updates need merge, locking, or atomic-write semantics, and add fresh resolver/KV regression tests.

## PARKED [B13] - Wire data-hear audio later "Leave data-hear in the authoring contract as though audio works, keep it dark blue and bold, and wire the spans to the engine later." `engines/` `style.css`
	- [S1] - Pending - Wire the existing spans to the speech engine; until then they stay inert, with no checks and no Pass-3 handling.

## PARKED [B5] - Finish check/verification cleanup "Reduce overlapping automatic checks and stale verification guidance while keeping only failures the pipeline actually needs to catch." `generation/checks/` `tests/` `tools/`
	- [S1] - Pending - Map the remaining JS, Python, and browser checks to the Pass-1/Pass-2/Pass-3 checks and delete or relocate checks that are redundant, stale, or aimed at unfinished games.
	- [S2] - Pending - Unvalidated tools CSV: tools/apply-content.mjs (backend/publish path not exercised), tools/install-saves.ps1 (installer untested; header still names qa path), tools/parts-of-speech.mjs (standalone likely useful; known auxiliary ambiguity), tools/preview-server.cmd (unknown), tools/preview-server.mjs (current paths likely valid; browser session untested), tools/roadmap-coverage.mjs (unwired; current-format compatibility unknown), tools/save-to-repo.mjs (untested after move; watcher and imports likely useful), tools/shuffle-activities.mjs (still targets deleted root directories; currently broken), tests/game-engine-check.mjs (six baseline failures; game engine remains unfinished), tests/game-shot.mjs (unexercised game-specific visual helper), tests/layout-editor-check.mjs (unexercised since relocation; likely useful), tests/live-page-check.mjs (wrapper; scenarios not rerun after migration), tests/screenshot-page.mjs (generic visual utility; output unverified), generation/media/audio.mjs (acquisition/timing not exercised end-to-end), generation/media/clip.mjs (markup fixed; fresh acquisition untested), generation/rewrite-2026-12-04/measure.mjs (legacy row selectors; useful only after rework).
	- [S3] - Pending - Keep only regression fixtures tied to surviving contracts; put scratch prototypes and generated result files in an ignored temp/ directory unless the owner explicitly retains them for review.

## PARKED [B2] - Remove reduced-motion behavior "Remove reduced-motion behavior and its branches across JS/CSS/HTML." `engines/engine1.js` `engines/lesson-games.js` `index.html` `style.css`
	- [S1] - Pending - Remove the `prefers-reduced-motion` media query in `engines/lesson-games.js` and all `.reduced` branches, keeping the full-motion state transitions.
	- [S2] - Pending - Remove the duplicate motion bootstrap and `?motion=0`/`?motion=1` escape hatch from `engines/engine1.js` and `index.html`, and stop adding the `.motion` class.
	- [S3] - Pending - Unwrap every `prefers-reduced-motion` block in `style.css` so the full-motion declarations are unconditional, and remove `html:not(.motion)` / `html.motion` gates.
	- [S4] - Pending - Verify no `prefers-reduced-motion` or `reduceMotion` references remain, then run syntax, landing, page, and game checks with motion forced on.
	

