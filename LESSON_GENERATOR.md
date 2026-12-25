# [LESSON_GENERATOR]

1. Read `taskID` from the hook context.

2. Resolve the keys in the following files according to `->[PERSISTENCE_RULE]`, in this order:
   - `tracks/<track>/voice.md`
   - `generation/pedagogy.md`
   - `generation/pronunciation-display.md`

   Do not read other files or search.

3. Run exactly one matching command with `--kv-id <taskID>`:

   - **single pass, single lesson** — `python generation/batch_author.py pass --track tracks/<track> --lessons L --pass N --kv-id <taskID>`
   - **single pass, lesson range** — `python generation/batch_author.py pass --track tracks/<track> --lessons A-B --pass N --kv-id <taskID>`
   - **all passes, single lesson** — `python generation/batch_author.py lessons --track tracks/<track> --lessons L --kv-id <taskID>`
   - **all passes, lesson range** — `python generation/batch_author.py lessons --track tracks/<track> --lessons A-B --kv-id <taskID>`
   - **next roadmap lesson** — `python generation/batch_author.py track --track tracks/<track> --kv-id <taskID>`

   Do not run passes in this task.
