# [LESSON_GENERATOR] — VS Code entry and pre-run KV resolution

This file runs only in the initial VS Code task. It is not read by CLI pass tasks. Non-track/novel requests follow `NOVEL_LESSON.md`; this file covers the normal track pipeline.

## [ENTRY]

1. **Identify the run.** Read `taskID` from the hook context. The run KV file is `.cline-summaries/<taskID>/kv.json`. Pass `--kv-id <taskID>` to every helper and coordinator command below.

2. **Parse the request.** Identify the canonical track path `tracks/<track>`, the lesson range `<lessons>` (`L` or `A-B`), and which command form in step 6 matches the request.

3. **Resolve the fixed pre-run sources.** Read only:
   - `tracks/<track>/voice.md` → resolve `VOICE`.
   - `generation/language-rules.md` → resolve every key marked there by `set_kv_value(KEY, ...)`.

   For each `set_kv_value(KEY, ...)` instruction, resolve the value from its source instructions and the user prompt, write a valid JSON patch file containing `{"<KEY>": <resolved JSON value>}` under `.cline-summaries/<taskID>/` (chunk the file write if needed), then run:

   ```text
   python tools/kv_set.py --kv-id <taskID> <value-file>
   ```

   The helper merges the file's top-level keys into `kv.json`: matching keys are overwritten, new keys are appended, and the temp file is deleted after a successful merge. Do not write unresolved pointer text as a value; stop and report an unresolvable key. Do not emit `<set_state>` and do not call MCP resolver tools in this VS Code task.

4. **Extract roadmap KVs.** Run:

   ```text
   python generation/checks/extract_kv.py roadmap --track tracks/<track> --lessons <lessons> --kv-id <taskID>
   ```

5. **Extract vocabulary KV.** Run:

   ```text
   python generation/checks/extract_kv.py vocabulary --track tracks/<track> --lessons <lessons> --kv-id <taskID> --max-values 10
   ```

6. **Start the CLI coordinator.** Run exactly one matching command; do not execute passes in this task:

   - **write pass N for lesson L of track T** — `python generation/batch_author.py pass --track T --lessons L --pass N --kv-id <taskID>`
   - **write pass N for lessons A-B of track T** — `python generation/batch_author.py pass --track T --lessons A-B --pass N --kv-id <taskID>`
   - **write lesson L of track T** — `python generation/batch_author.py lessons --track T --lessons L --kv-id <taskID>`
   - **write lessons A-B of track T** — `python generation/batch_author.py lessons --track T --lessons A-B --kv-id <taskID>`
   - **write the next lesson for track T** — `python generation/batch_author.py track --track T --kv-id <taskID>`

   The coordinator renders the active pass file from current KV before each pass, launches one fresh CLI task per pass, advances on its checkpoint, and retries or stops on failure.
