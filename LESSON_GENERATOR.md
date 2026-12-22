# [LESSON_GENERATOR]

1. Read `taskID` from the hook context.

2. Resolve the keys in the following files according to `->[PERSISTENCE_RULE]`, in this order. Resolve `tracks/<track>/voice.md` first because the other files use its resolved values:
   - `tracks/<track>/voice.md`
   - `generation/language-rules.md`
   - `generation/pronunciation-rules.md` — resolve only the JSON child matching `[TARGET_LANGUAGE] - [NATIVE_LANGUAGE]` from the resolved `VOICE` as `PRONUNCIATION_RULES`; if no child matches, resolve nothing from this file. This file is only a system for displaying pronunciation, not rules about how to teach pronunciation.

   Do not read other files or search.

3. Run exactly one matching command with `--kv-id <taskID>`:

   - **single pass, single lesson** — `python generation/batch_author.py pass --track tracks/<track> --lessons L --pass N --kv-id <taskID>`
   - **single pass, lesson range** — `python generation/batch_author.py pass --track tracks/<track> --lessons A-B --pass N --kv-id <taskID>`
   - **all passes, single lesson** — `python generation/batch_author.py lessons --track tracks/<track> --lessons L --kv-id <taskID>`
   - **all passes, lesson range** — `python generation/batch_author.py lessons --track tracks/<track> --lessons A-B --kv-id <taskID>`
   - **next roadmap lesson** — `python generation/batch_author.py track --track tracks/<track> --kv-id <taskID>`

   Do not run passes in this task.
