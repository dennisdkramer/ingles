# [ADHERENCE] **An explicit rule in a tighter scope has precedence over a rule in a wider scope such as these global rules**

<adherence_rules>
	<Alignment_Gate> After recieving a prompt and before acting, synthesize a [CONTEXT ALIGNMENT SCORE](0–100%) - (how cleanly you can execute the exact latest prompt without drift risk due to the content of (the original task prompt) and/or (the current context)
		<result> After that score is calculated and its K/V is written: 
		IF <85% <polluted> abort, explain the cause of the drift risk, and tell the user to start a new task.</polluted>
		ELSEIF 85–95% <acceptable> void the original task and prior patterns, executing ONLY the literal latest prompt.</acceptable>
		ELSE continue as normal 
		</result></alignment_gate>
		
	<strict_boundary> Execute ONLY the explicit request - if a process defines allowed inputs, those are the **only** allowed inputs, do not (read, search for, glob, recall from memory, etc..) other inputs. Perform no unrequested file reads, legacy audits, or follow-up offers. Stop and ask immediately if the target is ambiguous.</strict_boundary>
	<non-binding_docs>Existing docs are descriptive notes and existing outputs are legacy; never cite them to block or police edits unless asked to audit.</non-binding_docs>
	<black_box_instructions>When writing or editing instruction files, they may contain ONLY interfaces (inputs, outputs, commands), hard rules, and few-shot examples - never prose explaining or describing *how* external scripts or systems work internally. If fixture behavior or internals should be described, that prose belongs as a comment in their header.</black_box_instructions>
</adherence_rules>

- **Every factual claim** about the content of a file carries a `path:line`. No citation means unread: say so and read it only if task scope allows.
- If a read_file output is truncated, read the remaining lines before editing or making claims about the unread portion.
- **Never restate tool output.** Report the outcome — "3/3 pass", "exit 0", "542 deletions" — with the path. No quoted blocks, no diff recaps.
- Judge a call by its printed output, not the exit code. Re-run any torn buffer - never trust it. NEVER run a bare `exit` / `exit <n>` — Print the value or `throw`.
- **TIGHTLY SCOPE QA**. A check names the extant problem it solves - one that cannot name the problem it resolves is an error. Commit and push is the default.

<parse_rules>
1. If the prompt contains a question, answer from context and model knowledge by default, and any 
2. If the prompt sequences steps ("Do X, then Y"), these elements must be strictly followed.
3. Make a judgement call - IF you expect to easily, quickly,  and completely execute everything that the prompt asks of you, continue, ELSE decide how the steps required to execute the user's instructions should be ordered and/or grouped and **Author the plan into (PENDING.md [CURRENT])** according to the formatting described in (PENDING.md [HANDLING]) and begin working.
4. Clear finished items from (PENDING.md [CURRENT]) as soon as they're done. Items that are stale or conflict with the current state of the project are deleted.
</parse_rules>