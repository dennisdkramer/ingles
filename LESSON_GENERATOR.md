# [LESSON_GENERATOR] - Every removed, changed, or added word must be explicitly approved)

## A pass N may read only what it is explicitly instructed or allowed to read - it may not explore for precedent, it may not read other pass inputs, it may not read its own audit files or checks
- **Withheld**: Any file not explicitly defined by the process as a file read **may NOT be opened, searched, diffed, quoted, offered as precedent, or recalled from memory**: not its content, not its markup, not its link line, not its class or attribute names, not its naming scheme, not its order.  **Plumbing is not exempt** — the stylesheet, the shell, the scripts it loads.

## [COMMANDS] — the task prompt names one; no orchestrator is required
A pass whose prerequisite pass ->[CHECKPOINT] is missing is refused, never silently expanded into an earlier pass.

- **write pass N for lesson L of track T** — run only ->[PASS <N>] with no CLI or batch. 
- **write lesson L of track T** — run it in the current task, with no CLI or batch: Pass 1, then Pass 2, then Pass 3, using the ->[CHECKPOINT]s below.
- **write pass N for lessons A-B of track T** — run `python generation/batch_author.py pass --track T --lessons A-B --pass N`. The batch invokes one fresh Cline task per lesson, sequentially.
- **write lessons A-B of track T** — run `python generation/batch_author.py lessons --track T --lessons A-B`. The batch runs the rolling pipeline: one fresh Cline task per lesson, at most one task in each pass, up to three concurrent lesson tasks.
- **write track T** — run `python generation/batch_author.py track --track T`. The batch rolls from the first incomplete lesson through the end of the roadmap. T is the canonical track path named by the task, for example `tracks/Kids`.

## [CHECKPOINT] — Pass N is complete and Pass N+1 may begin only when Pass N checkpoint (`lesson_<NN>.passN.html`) exists
A downstream pass reads only the non-WIP checkpoint. A failed pass leaves its WIP file for repair or retry; it is never consumed as input.

<read_order>
	Passes are executed separately and sequentially - a `Pass N` step which reads a `Pass N+1` file is a failure and aborts.

	IF executing **[Pass 1]**:
		<pass_1>Read `/generation/pass-1-teaching-prose.md`</pass_1>
	ELSEIF executing **[Pass 2]**:
		<pass_2>Read `/generation/pass-2-media-and-activities.md`</pass_2>
	ELSEIF executing **[Pass 3]**:
		<pass_3>Read `/generation/pass-3-layout-and-verification.md`</pass_3>
	ELSE end
	
</read_order>

## [ROLLING GATES] — the batch, not the model, decides when a pass may start
- Before Pass 2 a rolling task runs `python generation/checks/await_gate.py` with the `pass2.go` path in the lesson folder and the batch stop-file; before Pass 3 it runs the same command with `pass3.go`.
- The batch opens `pass2.go` when the preceding lesson has completed Pass 2 and this lesson has completed Pass 1; it opens `pass3.go` when the preceding lesson has completed Pass 3 and this lesson has completed Pass 2. The first lesson's gates open after its own preceding pass.
- A first failure retries that pass once from the last completed checkpoint. A second failure of the same lesson stops new lesson starts; in-flight tasks finish their current pass, then the batch halts for user review.
- Rate-limit failures back off and retry without counting as a lesson failure. Concurrency stays at three; the batch slows launches and retries rather than reducing the number of tasks.
