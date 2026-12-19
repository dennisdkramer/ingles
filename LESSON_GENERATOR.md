# [LESSON_GENERATOR] - Every removed, changed, or added word must be explicitly approved)

## Parse the request
<!-- REVIEW INVARIANT KEY: LESSON — resolved track, lesson number, start pass, and canonical paths; stable task scope referenced by every pass. -->
For each lesson requested by the user strictly follow the behavior tree below before proceeding:

1. <if_specified>If (its number is specified but not its track) OR (its track is specified but not its number) or (its track is specified but does not exist)</if_specified>
   <then>Abort immediately, ask the user to state the track</then>

2. <elseif_order>If the track folder exists but the requested lesson is not (`tracks/<track>/track_ledger.json` `"current_lesson"`+1)</if_present>
   <then>      
      <if_ahead>If the requested lesson is 2 or more above `"current_lesson"`</if_ahead><then>Do not alter `"current_lesson"`. Infer or assume additional known vocabulary in addition to what exists in the ledger with a rough judgement call: "Would this student - learning this lesson's content - plausibly have learned the word previously?" (eg. A student being introduced to pronouns knows nothing, a student studying conditionals knows many common verbs, etc..)</then>
      <elseif_extant>If the requested lesson file or any of its WIP checkpoints exist </elseif_extant><then>Archive them, clear any contents from its `lesson` field in the ledger, do not alter `"current_lesson"`. Write the requested lesson.</then>
   </then>
   
3. <elseif_order>If `tracks/<track>/` exists and the lesson number is (`tracks/<track>/track_ledger.json` `"current_lesson"`+1)</elseif_order>
   <then>Continue, generate that lesson starting with the requested Pass.</then>

<!-- REVIEW INVARIANT KEY: LESSON.TITLE / LESSON.SLUG — title authored once from the prompt and slug (its first word) referenced by every Pass 0-3 filename. -->
<!-- REVIEW INVARIANT KEY: VOICE — synthesized voice tokens for lesson 00; same resolved voice contract candidate as language-rules.md. -->
4. <elseif_lesson_00>If no track name and no lesson number accompany the request (eg. Generate an advanced Klingon lesson on the topic of advanced ship hull materials for a Latin speaker)</elseif_lesson_00>
   <then>Void all reads of and instructions based on the lesson roadmap and its contents, the ledger and its vocabulary. The lesson number becomes `00`, and the lesson stem is `lesson_00_<slug>`, where `<slug>` is the first word of the title (author a title that describes the lesson subject in as few words as possible). Write into `tracks/Track Templates/lessons/`; the Pass 0 baseline is `tracks/Track Templates/lessons/lesson_00_<slug>.pass0.txt`. The student's known_vocabulary is inferred only from the prompt. Read `tracks/Track Templates/voice.md` and synthesize its tokens - they are the track voice for this lesson and any other `voice.md` file and their contents are void. </then>

## A pass N may read only what it is explicitly instructed or allowed to read - it may not explore for precedent, it may not read other pass inputs, it may not read its own audit files or checks
- **Withheld**: Any file not explicitly defined by the process as a file read **may NOT be opened, searched, diffed, quoted, offered as precedent, or recalled from memory**: not its content, not its markup, not its link line, not its class or attribute names, not its naming scheme, not its order.  **Plumbing is not exempt** — the stylesheet, the shell, the scripts it loads.

## [COMMANDS] — the task prompt names one; no orchestrator is required
A pass whose prerequisite pass ->[CHECKPOINT] is missing is refused, never silently expanded into an earlier pass.

- **write pass N for lesson L of track T** — run only ->[PASS <N>] with no CLI or batch. N may be 0.
- **write lesson L of track T** — run it in the current task, with no CLI or batch: Pass 0, then Pass 1, then Pass 2, then Pass 3, using the ->[CHECKPOINT]s below.
- **write pass N for lessons A-B of track T** — run `python generation/batch_author.py pass --track T --lessons A-B --pass N`. N may be 0. The batch invokes one fresh Cline task per lesson, sequentially.
- **write lessons A-B of track T** — run `python generation/batch_author.py lessons --track T --lessons A-B`. The batch runs the rolling pipeline: each lesson uses a Pass 0–1 task followed by a Pass 2–3 task, with at most one task in each pass and up to three concurrent tasks.
- **write the next lesson for track T** — run `python generation/batch_author.py track --track T`. The batch rolls from the first incomplete lesson through the end of the roadmap using the same two-task grouping. T is the canonical track path named by the task, for example `tracks/Kids`.

## [CHECKPOINT] — Pass N is complete and Pass N+1 may begin only when Pass N checkpoint exists
The Pass 0 checkpoint is `lesson_<NN>.pass0.txt`; Passes 1–3 use `lesson_<NN>.passN.html`. A downstream pass reads only the non-WIP checkpoint. A failed pass leaves its WIP file for repair or retry; it is never consumed as input.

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

## [GIT] — final lesson version control
`generation/checks/finalize_pass3.py` commits and pushes the completed final `lesson_<NN>.html` by default when Pass 3 completes. `--no-commit` is the explicit opt-out. Pass 0/1/2/WIP artifacts are ignored and must not be committed.

## [ROLLING GATES] — the batch, not the model, decides when a pass may start
- A rolling lesson uses two tasks: Passes 0–1, then Passes 2–3. Before Pass 2 a rolling task runs `python generation/checks/await_gate.py` with the `pass2.go` path in the lesson folder and the batch stop-file; before Pass 3 it runs the same command with `pass3.go`.
- The batch opens `pass2.go` when the preceding lesson has completed Pass 2 and this lesson has completed Pass 1; it opens `pass3.go` when the preceding lesson has completed Pass 3 and this lesson has completed Pass 2. The first lesson's gates open after its own preceding pass.
- A first failure retries that pass or pass group once from the last completed checkpoint. A second failure of the same lesson stops new lesson starts; in-flight tasks finish their current pass, then the batch halts for user review.
- Rate-limit failures back off and retry without counting as a lesson failure. Concurrency stays at three; the batch slows launches and retries rather than reducing the number of tasks.
