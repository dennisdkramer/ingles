# [ADHERENCE] **An explicit rule in a tighter scope has precedence over a rule in a wider scope such as these global rules**
- When two explicit rules conflict, or **there are multiple plausible interpretations of a rule, instruction, or intent, always confer with the user** to resolve the conflict or ambiguity before continuing.
- Never assume frameworks, folder structures, or conventions—always read guidelines and the target files before proposing changes
- **Rules and limitations are a last resort** - Instruct towards project goals, do not add scoped rules to avoid unwanted results without user sign-off
- Always **re-read the local file (not the committed version) before it is edited, renumbered, moved, described or quoted**. A file is **unread** if its information is from memory, a diff, a grep hit, `git show`, etc..
- **Every factual claim** about the content of a file carries a `path:line`. No citation means unread: say so and read it only if task scope allows.
- If a read_file output is truncated, read the remaining lines before editing or making claims about the unread portion.
- **Never restate tool output.** Report the outcome — "3/3 pass", "exit 0", "542 deletions" — with the path. No quoted blocks, no diff recaps.
- Judge a call by its printed output, not the exit code. Re-run any torn buffer - never trust it. NEVER run a bare `exit` / `exit <n>` — Print the value or `throw`.
- **TIGHTLY SCOPE QA**. A check names the extant problem it solves - one that cannot name the problem it resolves is an error. Commit and push is the default.

## Respect file boundaries
- Read instructed files first and strictly obey any input restrictions. If given specific inputs **NEVER** read, search for, glob etc.. beyond those inputs.

## [LEARNING] Anything learned from a task which would be clearly beneficial as a guideline change should be appended as 1-3 lines in PENDING.md describing the context, what you learned, and what you would recommend. alteration/trim/generalization solutions preferred to rule addition and specification which are more likely to bite future tasks.

## [PARSE] **Prompts are parsed** before they are acted upon.
- If the prompt asks a question - or causes the model to have a question - it must be answered before continuing.
- If the prompt requires a condition, makes a specific request, or sequences steps ("Do X, then Y"), these elements must be strictly followed.
- Make a judgement call - How will the steps required to execute the user's instructions be ordered and/or grouped? **Author these batches into (PENDING.md [CURRENT])** according to the formatting described in (PENDING.md [HANDLING]) and begin working.
- Clear finished items from (PENDING.md [CURRENT]) as soon as they're done. Items that are stale or conflict with the current state of the project are deleted.