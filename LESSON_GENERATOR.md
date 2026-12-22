# [LESSON_GENERATOR] — VS Code entry and pre-run KV resolution

This file runs only in the initial VS Code task. It resolves the request's initial KV values and hands the work to the CLI coordinator. It is not read by CLI pass tasks. Non-track/novel requests follow `NOVEL_LESSON.md`; this file covers the normal track pipeline.

## [ENTRY]

1. **Determine the request.** Identify the canonical track path, lesson number(s), and pass or lesson scope. Use the `taskID` supplied by the hook context as the run identity. The KV file is `.cline-summaries/<taskId>/kv.json`; the CLI coordinator receives it as `--kv-id <taskId>`.

2. **Determine the pre-run source files.** Read only the track files needed to resolve the requested scope's initial KV values. For a track request these are the track's resolution inputs—such as `tracks/<track>/voice.md` for `VOICE` and `tracks/<track>/track_ledger.json` for lesson vocabulary—not unrelated files, lessons, or repository searches. Source instructions mark a key to resolve and persist with a `set_kv_value(KEY, ...)` directive.

3. **Resolve and persist incrementally.** For each marked key, resolve the model-dependent value from the allowed source files and the user prompt, then store that value with the shared helper:

   ```text
   python tools/kv_set.py --kv-id <taskId> --key <KEY> --value-file <path-to-json-value>
   ```

   Write the JSON value to a temporary file under `.cache/` for the helper, one key at a time. The helper creates the task's `kv.json` on first use and saves it after every key. For a parent object such as `VOICE`, store the complete resolved object; its child values are real keys addressable as `VOICE.<CHILD>`. Child keys are stored independently only if they are separately marked.

   Do not emit `<set_state>` and do not call MCP resolver tools in this VS Code task. The resolver is available to the CLI pass tasks once the coordinator sets `CLINE_KV_FILE`.

4. **Feed the CLI coordinator.** After the marked values are written, invoke `generation/batch_author.py` with the request's scope and `--kv-id <taskId>`:

   - **write pass N for lesson L of track T** — `python generation/batch_author.py pass --track T --lessons L --pass N --kv-id <taskId>`
   - **write pass N for lessons A-B of track T** — `python generation/batch_author.py pass --track T --lessons A-B --pass N --kv-id <taskId>`
   - **write lesson L of track T** — `python generation/batch_author.py lessons --track T --lessons L --kv-id <taskId>`
   - **write lessons A-B of track T** — `python generation/batch_author.py lessons --track T --lessons A-B --kv-id <taskId>`
   - **write the next lesson for track T** — `python generation/batch_author.py track --track T --kv-id <taskId>`

   The coordinator owns execution from here: it renders the active pass file from current KV when each pass is about to begin, launches one fresh CLI task for that pass, advances on its checkpoint, and retries or stops on failure. Do not execute passes in this VS Code task.
