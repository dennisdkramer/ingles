# [HANDLING]
Author ([Bn]=(Batch (eg. "Generate lesson NN")), [Sn]=(Step (eg. Pass 1))) two lines below [CURRENT], format as follows:
`## [Bn] - <the overarching thing getting done> <The user words that guide this task compressed to 1 sentence> <artifact produced>`
	`- [Sn] - <label "Pending"/"In Progress"/"Done"> <One short sentence describing what the step will do>`
A batch and its steps must be removed from this file when all of the batch steps are completed. Any batch or step which is stale must be deleted.
---
	
# [CURRENT]

## [B17] - Rethink Pass-3 layout as model-authored, not optimizer-authored "Elaborate the layout contract before any build: the model must make context-specific topology choices, avoid repetitive layouts, and satisfy hard geometry; bad layouts, oversimplistic repeated half-width rows, and copying a good row are the three deadly sins." `generation/pass-3-layout-and-verification.md` `generation/layout-optimizer/`
	- [S1] - In Progress - Elaborate the design elements: semantic layout decisions, topology vocabulary, variety/anti-repetition rules, hard geometry invariants, and what Pass 2 must supply versus what Pass 3 decides. No implementation until the contract is fully specified.
	- [S2] - Pending - Decide the final architecture and write the model-facing Pass-3 instructions/examples that produce hand-authored-looking, independently justified layouts.
	- [S3] - Pending - Only after the contract is approved, implement the chosen approach and validate the full final page, not individual elements.

## [B18] - Model-authored layout contract "The model must make context-specific layout choices, avoid repetitive layouts, and satisfy hard geometry; bad layouts, oversimplistic repeated half-width rows, and copying a good row are the three deadly sins." `generation/pass-3-layout-and-verification.md`
	- [S1] - Pending - Preserve the following design direction verbatim:

A model can produce good layouts, but not from a prompt that says “arrange this page.” It needs a **decision procedure**, a **pattern vocabulary**, and a **separate editorial review**. Otherwise it defaults to uniform grids—the second deadly sin—or repeats a successful arrangement—the third.

## The key distinction: semantic arrangement, not column count

“Two cells” is not a layout choice. The meaningful choice is the relationship between the content:

- prerequisite explanation before the object;
- co-read explanation beside the object;
- worked example after the object;
- independent practice separated from the teaching;
- comparison side-by-side;
- a wide object with support stacked on one side.

The model should choose the relationship first, then derive the row/cell structure and widths. If it starts with “how many cells?”, it will produce mechanical layouts.

## How to prevent the three sins

### 1. Bad layout

Prevent it with hard validation, not taste:

- every atom appears exactly once;
- every atom is in a valid cell;
- row capacity is respected;
- fixed media keeps its width;
- no cell goes below its declared minimum;
- no horizontal overflow or clipping;
- section and quiz order is preserved;
- Quiz B’s reveal behavior survives;
- the final rendered geometry is checked at 1200px content width.

A layout that fails these is invalid, no matter how attractive it is.

### 2. Oversimplistic layout

The model needs a vocabulary of arrangements and criteria for choosing among them. It should not be allowed to default to “two half-width cells” or “four cells per row.”

For each teaching unit, it should identify:

- the primary object or idea;
- what must be read before it;
- what must be read after it;
- what must be read alongside it;
- what is independent practice.

Then it chooses the arrangement that serves those relationships. A chart with two paragraphs is not automatically “chart plus two cells”; it might be:

| Relationship | Appropriate arrangement |
|---|---|
| Both paragraphs explain how to read the chart | Side-by-side above the chart if short; stacked above if long |
| One defines the chart, the other interprets its result | One before, one after |
| One is a caption, the other is analysis | Caption inline with the chart; analysis beside or after |
| The chart is wide | Full-width chart with paragraphs stacked or split before/after |
| The chart is narrow | Chart beside stacked paragraphs, on the side that best supports reading order |

The model should be able to state the reason in one sentence. If it cannot, the choice is arbitrary.

### 3. Self-copying

This requires a **page-level editorial review**, separate from local composition.

Each local unit first gets the arrangement that is best for it in isolation. Then the model reviews the whole page for:

- repeated row signatures;
- repeated media positions;
- repeated block shapes;
- repeated section rhythms;
- accidental symmetry or monotony.

If a pattern repeats, the model must justify it from the content. “It worked earlier” is not a justification. But variation must not be forced either: if the same arrangement is independently best for two parallel units, repeating it is correct.

A useful mechanism is a **pattern signature**—for example, `wide-chart + two-stacked-right` or `prose + fixed-media-left`. The review compares signatures and asks whether the repetition is semantically earned. This is a review aid, not a quota.

## What the model-facing contract needs

The Pass-3 instructions should require:

1. **Local semantic decisions first.** No page-level template selection.
2. **An explicit arrangement vocabulary.** Inline flow, stack, side-by-side, lead-and-support, before/after, split support, asymmetric rows, full-width breaks, grouped sequences.
3. **Width modes with meaning.** Fixed, content-with-minimum, flexible-with-bounds, fill, and prose measure. Width is chosen from content needs, not column count.
4. **A one-sentence rationale per unit.** This makes arbitrary choices visible.
5. **A page-level anti-repetition review.** Local choices are revisited only when repetition is not justified.
6. **Hard geometry validation.** Invalid layouts are rejected, not scored.
7. **A full-page visual review.** The final rendered page is judged for rhythm, clarity, and whether it looks authored rather than generated.

## Is rewriting the optimizer worth it?

A deterministic optimizer that encodes all of this would need to understand teaching roles, semantic relationships, and design judgment. At that point it is no longer a conventional layout optimizer; it is an editorial system. I don’t think rebuilding that as a standalone algorithmic search is the best use of effort.

The more promising architecture is **model-authored layout plus deterministic validation**, with the model doing the semantic and editorial work and the validator enforcing the non-negotiables. That still requires careful instructions, worked examples, and iteration—but it addresses the actual failure mode rather than tuning a search that does not understand the content.

Before any build, the artifacts should be:

- the model-facing layout contract;
- the arrangement vocabulary with use cases;
- the width vocabulary;
- worked examples using real lesson units, including the chart-with-two-paragraphs case;
- the page-level anti-repetition review procedure;
- the hard validator specification.

No implementation yet.

## [B16] - Review system rules and hook "Review the system rules and PostToolUse hook for answer-emission and tool-only-turn behavior, including disabling ask_question in that layer." `generation/cline-rules-vscode.md` `CLINE_CLI_RULES.md` `.clinerules/hooks/` `tools/patch-cline-prompt.mjs`
	- [S1] - Pending - Review the system rules and hook for answer-emission, terminal-tool, and recency-reinforcement behavior, including disabling ask_question in the rules/hook layer and determining whether tool-schema disablement is also required.
	- [S2] - Pending - Test a minimal response-body/no-tool-only-turn contract and the revised hook independently, then combine only the changes that improve adherence without suppressing substantive answers.
	- [S3] - Pending - Apply only the approved rule/hook changes and verify them in fresh tasks before committing.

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
	

