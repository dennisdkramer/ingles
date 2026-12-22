# KV Persistence

## [PERSISTENCE_RULE]

Use this rule for every `set_kv_value(KEY, ...)` directive in any instruction file.

1. Resolve the value for `KEY` from its source instructions and current task context. Latest value wins. A pointer `->[KEY2]` in the value field uses the latest value of `KEY2`; if it cannot be resolved, stop and report the key and reason. Never persist pointer text as a value.
2. Write one valid UTF-8 JSON patch file in the task/run folder that contains `kv.json`: `.cline-summaries/<taskID>/` in VS Code (use the hook-context `taskID`), or the folder containing `CLINE_KV_FILE` / the rendered task instruction file in CLI. The patch is a top-level JSON object mapping each key being set to its resolved JSON value. Multiple keys may share one patch. Chunk the file write when needed.
3. Invoke the setter with the patch file path as its value:
   - VS Code: `python tools/kv_set.py --kv-id <taskID> <value-file>`
   - CLI: call the `set_kv_value` MCP tool with the key and the patch file path as its value.
   The setter merges the patch's top-level keys into `kv.json` (matching keys overwritten, new keys appended) and deletes the patch file after a successful merge; leave it on failure.
4. Do not use `<set_state>` for KV values. Do not call MCP resolver tools in VS Code tasks.

Pointers inside `set_kv_value(...)` and `get_kv_values(...)` calls are not pre-rendered; resolve them at call time.
