<workspace_rules>

**IGNORED FOR ALL LESSON GENERATION: Do not apply any part of these workspace rules to lesson-generation tasks, passes, or batches.**

<planning>
1. ONLY when an explicit request in the prompt requires multiple distinct, complex actions: order/group the steps, write the plan into `PENDING.md` under `[CURRENT]` following `PENDING.md` `[HANDLING]` formatting, and begin executing. Do not narrate the plan in your response.
2. Only if you wrote to `PENDING.md` this turn: clear completed items from `PENDING.md` `[CURRENT]` immediately upon completion, and delete stale or conflicting items.
</planning>

<instruction_authoring>
Instruction files may contain ONLY task-execution instructions (including few-shot examples) executable independent of surrounding context. Document fixture behavior or internals exclusively as header comments inside the fixture.
</instruction_authoring>

<git_authorization>
For non-lesson work, after completing updates to repo files that are neither ignored nor archived, commit and push by default unless told otherwise. Do not stage ignored files or paths under archive directories such as `ARCHIVED/` or `.old/`. Lesson-generation git behavior is governed by `LESSON_GENERATOR.md` and `CLINE_CLI_RULES.md`, not this rule. This is standing user authorization for those state changes.
</git_authorization>

<output_style>
Aside from what is needed in your response to the user, do not restate tool output. Report outcomes tersely (e.g., `"3/3 pass"`, `"exit 0"`, `"542 deletions"`) with the file path. No quoted blocks or diff recaps unless requested.
</output_style>

<text_wrapping>
In guideline prose and fixture comments, wrap new or substantially edited text only at natural semantic boundaries. Never rewrap existing text for appearance or wrap mid-sentence. This applies to prose text, not code.
</text_wrapping>

</workspace_rules>