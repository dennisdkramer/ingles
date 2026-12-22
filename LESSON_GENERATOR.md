# [LESSON_GENERATOR] — VS Code entry and pre-run KV resolution

This file runs only in the initial VS Code task. It is not read by CLI pass tasks. Non-track/novel requests follow `NOVEL_LESSON.md`; this file covers the normal track pipeline.

## [ENTRY]

1. **Identify the run.** Read `taskID` from the hook context. The run KV file is `.cline-summaries/<taskID>/kv.json`. Pass `--kv-id <taskID>` to every helper and coordinator command below.

2. **Parse the request.** Identify the canonical track path `tracks/<track>`, the lesson range `<lessons>` (`L` or `A-B`), and which command form in step 4 matches the request.

3. **Resolve pre-run KV.** Resolve the keys in the following files according to `->[PERSISTENCE_RULE]`:
   - `tracks/<track>/voice.md`
   - `generation/language-rules.md`

   Do not read other files or search.

4. **Start the CLI coordinator.** Run exactly one matching command; do not execute passes in this task:

   - **write pass N for lesson L of track T** — `python generation/batch_author.py pass --track T --lessons L --pass N --kv-id <taskID>`
   - **write pass N for lessons A-B of track T** — `python generation/batch_author.py pass --track T --lessons A-B --pass N --kv-id <taskID>`
   - **write lesson L of track T** — `python generation/batch_author.py lessons --track T --lessons L --kv-id <taskID>`
   - **write lessons A-B of track T** — `python generation/batch_author.py lessons --track T --lessons A-B --kv-id <taskID>`
   - **write the next lesson for track T** — `python generation/batch_author.py track --track T --kv-id <taskID>`

   The coordinator renders the active pass file from current KV before each pass, launches one fresh CLI task per pass, advances on its checkpoint, and retries or stops on failure.
