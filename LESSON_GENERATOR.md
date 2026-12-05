# [LESSON_GENERATOR] DO NOT MODIFY WITHOUT USER SIGN-OFF (Every removed, changed, or added word must be explicitly approved)
- Any statement of a fact, rule or class must be **always true** and verifiable, or it is not written.
- No guideline prose serves as a linguistic example or reference and must not influence the linguistic style or level of lesson content.

## [PROCESS] —
1. **[Pass 1]** - Read `/generation/pass-1-teaching-prose.md`
2. **[Pass 2]** - Read `/generation/pass-2-media-and-activities.md`
3. **[Pass 3]** - Read `/generation/pass-3-layout-and-verification.md`
4. Commit the verified lesson file before moving on to the next lesson in the task if applicable. Do not push unless the user asks.

## A pass may read only the inputs named by its own contract and the current task; it may not explore for precedent.
- **Withhold** - nothing that is not explicitly defined by the process may be opened, searched, diffed, quoted, offered as precedent, or recalled from memory: not its content, not its markup, not its link line, not its class or attribute names, not its naming scheme, not its order.  **Plumbing is not exempt** — the stylesheet a page links, the shell it was copied from, the scripts it loads, how a control is written, how an answer is keyed, what the file is called: each is answered by an input the list below allows, or it is a question for the owner. Do not list a folder, glob a pattern, search the tree, read a file to see what it contains, or run git commands not instructed by this process.

## [COMMANDS] — the task prompt names one; no orchestrator is required
- **write pass N for lesson L of track T** — run it in the current task, with no CLI or batch. Read the matching `/generation/pass-1-teaching-prose.md`, `/generation/pass-2-media-and-activities.md`, or `/generation/pass-3-layout-and-verification.md` and do only that pass. A pass whose prerequisite checkpoint is missing is refused, never silently expanded into an earlier pass.
- **write lesson L of track T** — run it in the current task, with no CLI or batch: Pass 1, then Pass 2, then Pass 3, using the checkpoints below.
- **write pass N for lessons A-B of track T** — run `python generation/batch_author.py pass --track T --lessons A-B --pass N`. The batch invokes one fresh Cline task per lesson, sequentially.
- **write lessons A-B of track T** — run `python generation/batch_author.py lessons --track T --lessons A-B`. The batch runs the rolling pipeline: one fresh Cline task per lesson, at most one task in each pass, up to three concurrent lesson tasks.
- **write track T** — run `python generation/batch_author.py track --track T`. The batch rolls from the first incomplete lesson through the end of the roadmap. T is the canonical track path named by the task, for example `tracks/Kids`.

Every lesson gets its own Cline context; lessons never share a task. A task may run all three passes for its lesson, but it reads each pass file only when it reaches that pass.

## [CHECKPOINTS] — a pass is complete only when its final checkpoint exists
- **Pass 1** writes `lesson_<NN>.pass1.wip.html` and a temporary UTF-8 `lesson_<NN>.pass1.words.json`, then `python generation/checks/complete_pass1.py T NN --words-file T/lessons/lesson_<NN>.pass1.words.json` validates the fragment, appends the taught vocabulary to the ledger, renames it to `lesson_<NN>.pass1.html`, and deletes the temporary words file.
- **Pass 2** writes `lesson_<NN>.pass2.wip.html` and a temporary UTF-8 `lesson_<NN>.pass2.words.json`, then `python generation/checks/complete_pass2.py T NN --words-file T/lessons/lesson_<NN>.pass2.words.json` runs `generation/checks/pass2_audit.py`. Only a passing audit appends the vocabulary, renames the file to `lesson_<NN>.pass2.html`, and deletes the temporary words file.
- **Pass 3** writes `lesson_<NN>_wip.html`, then `python generation/checks/verify_pass3.py T NN` runs `generation/checks/lesson-page-check.mjs verify --no-shot`. Only a passing verify renames it to `lesson_<NN>.html`, rebuilds `lessons.json`/`tracks.json`, and commits the page and indexes. A failure leaves the WIP file and commits nothing.
- A downstream pass reads only the non-WIP checkpoint. A failed pass leaves its WIP file for repair or retry; it is never consumed as input.

## [ROLLING GATES] — the batch, not the model, decides when a pass may start
- Before Pass 2 a rolling task runs `python generation/checks/await_gate.py` with the `pass2.go` path in the lesson folder and the batch stop-file; before Pass 3 it runs the same command with `pass3.go`.
- The batch opens `pass2.go` when the preceding lesson has completed Pass 2 and this lesson has completed Pass 1; it opens `pass3.go` when the preceding lesson has completed Pass 3 and this lesson has completed Pass 2. The first lesson's gates open after its own preceding pass.
- A first failure retries that pass once from the last completed checkpoint. A second failure of the same lesson stops new lesson starts; in-flight tasks finish their current pass, then the batch halts for user review.
- Rate-limit failures back off and retry without counting as a lesson failure. Concurrency stays at three; the batch slows launches and retries rather than reducing the number of tasks.

## [PRECEDENCE] - Each input has precedence in the element of the task that it guides (the task track's `roadmap.md` has precedence over the taught concepts of the lesson, the task track's `register.md` has precedence over the linguistic style, `generation/language-rules.md` has precedence over the language use and difficulty of the prose
- The explicit instructions in the user prompt for this task carry precedence over the other guidelines here - including over inputs: if a prompt instructs a lesson topic, voice, or even language, that supercedes all inputs and instructions with which it conflicts or overlaps.
- The wording, linguistic style, and examples of the prompt are illustrative and carry no precedence over generation guidelines.
