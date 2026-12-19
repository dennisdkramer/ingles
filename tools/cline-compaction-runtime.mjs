/* Runtime injected into Cline's agentic compaction slot.
 *
 * The PostToolUse hook maintains a workspace-local summary file in-band. This
 * runtime consumes that summary, includes the task's nested state.json and
 * touched file paths in the post-compaction memory, falls back to an
 * exact-context summary call when the summary file is missing or empty, and
 * independently selects the raw suffix. It also invokes state_hook.py in
 * compaction mode as a safety net before reading state. It never calls the
 * agent runtime, so it cannot recursively trigger compaction.
 */

// Soft region-packing target, not a per-message limit. A typed user message
// stays with its first assistant/tool span even when the region exceeds it.
// Design note: further review/update of the compaction system may want to review the region granularity and boundary conditions.
const MAX_MANIFEST_TOKENS = 45000;
const FALLBACK_TRANSCRIPT_CHARS = 120000;
const FALLBACK_SUMMARY_SYSTEM_PROMPT = "You are Cline's context compaction summarizer. Summarize the supplied conversation into concise plain-text working memory for the assistant. Preserve user requirements, decisions, important findings, current work, and next steps. Do not call tools. Do not address the user directly. Return plain text only.";
const MIN_USER_MSG_CHARS = 15;
const MAX_TURN_CHARS = 1500;
const HEAD_LINES = 2;
const TAIL_LINES = 2;
const MID_LINE_CHAR_LIMIT = 120;
const MAX_SELECTED_ITEMS = 60;
const MAX_LEDGER_TOKENS = 100000;
const POST_COMPACTION_TARGET_TOKENS = 100000;
const TOOL_PREVIEW_CHARS = 220;
const STATE_HOOK_TIMEOUT_MS = 15000;
const CORE_OBJECTIVE_KEY = "CORE_OBJECTIVE";
const ACTIVE_BRANCH_KEY = "ACTIVE_BRANCH";
const PRIOR_LEDGER_KEY = "PRIOR_COMPACTION_LEDGER";
const PRIOR_CORE_OBJECTIVE_KEY = "PRIOR_CORE_OBJECTIVE";
const ALIGNMENT_CATEGORIES = new Set(["CONSTRAINT", "DECISION", "DISCOVERY", "DEAD_END"]);

function compactionFailed() {
	return new Error("compaction failed");
}

async function __clineLocalCompaction(n, deps) {
	try {
		return await runCompaction(n, deps);
	} catch (error) {
		if (n?.context?.abortSignal?.aborted) throw error;
		if (error instanceof Error && error.message === "compaction failed") throw error;
		throw compactionFailed();
	}
}

function hookTaskIdFromMessages(messages) {
	if (!Array.isArray(messages)) return "";
	const contextPattern = /<hook_context\b[^>]*>([\s\S]*?)<\/hook_context>/i;
	for (let index = messages.length - 1; index >= 0; index--) {
		const message = messages[index];
		if (!message || message.role !== "user") continue;
		const text = realUserText(message);
		const contextMatch = contextPattern.exec(text);
		if (!contextMatch) continue;
		const taskMatch = /\btaskID\s*:\s*`?([^`\s<]+)`?/i.exec(contextMatch[1]);
		if (taskMatch && taskMatch[1].trim()) return taskMatch[1].trim();
	}
	return "";
}

async function runCompaction(n, deps) {
	const msgs = n.context.messages;
	if (!Array.isArray(msgs) || msgs.length < 2) return;
	const estimate = n.estimateMessageTokens;
	const rc = n.context.requestContext || {};
	const workspaceRoot = typeof rc.workspaceRoot === "string" ? rc.workspaceRoot.replace(/[\\/]+$/, "") : "";
	const hookTaskId = hookTaskIdFromMessages(msgs);
	const contextTaskId = typeof rc.taskId === "string" && rc.taskId.trim() ? rc.taskId.trim() : "";
	const taskId = hookTaskId || contextTaskId || "unknown-task";
	const safeTaskId = taskId.replace(/[^A-Za-z0-9._-]/g, "_");
	const fs = await import("node:fs/promises");
	const path = await import("node:path");
	const summaryDir = workspaceRoot ? path.join(workspaceRoot, ".cline-summaries", safeTaskId) : path.join(".cline-summaries", safeTaskId);
	const statePath = process.env.CLINE_LOCAL_STATE_PATH || path.join(summaryDir, "state.json");
	const legacySummaryCandidates = [
		path.join(summaryDir, `${safeTaskId}.md`),
		workspaceRoot ? path.join(workspaceRoot, ".cline-summaries", `${safeTaskId}.md`) : path.join(".cline-summaries", `${safeTaskId}.md`),
	];

	await runStateHook(fs, path, workspaceRoot, taskId, msgs, n);
	const store = await readStateFile(fs, statePath);
	const state = store && typeof store === "object" ? store : {};
	const coreObjective = typeof state[CORE_OBJECTIVE_KEY] === "string" ? state[CORE_OBJECTIVE_KEY].trim() : "";
	let activeBranch = typeof state[ACTIVE_BRANCH_KEY] === "string" ? state[ACTIVE_BRANCH_KEY].trim() : "";
	const priorLedger = normalizeLedger(state[PRIOR_LEDGER_KEY], estimate);
	if (!coreObjective && !activeBranch) {
		let legacy = "";
		for (const candidate of legacySummaryCandidates) {
			legacy = await readTextFile(fs, candidate);
			if (legacy) break;
		}
		let fallback = legacy ? legacy.replace(/^Context summary:\s*/i, "").trim() : "";
		if (!fallback) fallback = latestCompactionSummaryText(msgs);
		if (!fallback) fallback = await fallbackSummary(n, deps, rc);
		if (!fallback) throw compactionFailed();
		activeBranch = stripToolXml(fallback) || fallback;
		await persistActiveBranch(workspaceRoot, statePath, activeBranch, fs, path, n);
	}

	const source = historyAfterLastCompaction(msgs);
	if (source.length === 0) throw compactionFailed();
	const stage1 = collectNewCandidates(source, estimate);
	const newUnits = stage1.units;
	const persistentState = extractPersistentState(state);
	const fileOps = computeFileOps(msgs);
	const updatedLedger = buildUpdatedLedger(priorLedger, newUnits, estimate);

	await persistLedger(workspaceRoot, statePath, updatedLedger, fs, path, n);
	const memoryText = buildCompactionMemory(coreObjective, activeBranch, updatedLedger, persistentState, fileOps);
	const tokensBefore = msgs.reduce((sum, message) => sum + (Number(estimate(message)) || 0), 0);
	const userRunSpan = msgs.reduce((count, message) => count + (isRealUserPrompt(message) ? 1 : 0), 0);
	const content = appendActivePromptToContent([{ type: "text", text: `Context summary:\n\n${memoryText}` }], stage1.activeUserPrompt);
	const summaryMessage = {
		role: "user",
		content,
		metadata: {
			kind: "compaction_summary",
			displayRole: "system",
			userRunSpan,
			summary: activeBranch || coreObjective,
			details: fileOps,
			tokensBefore,
			generatedAt: Date.now(),
		},
	};
	return {
		messages: [summaryMessage],
		budget: {
			policyIntent: "agentic_summary",
			actionCount: updatedLedger.length,
			warningCount: 0,
			liveTailHandling: "none",
		},
	};
}

async function readTextFile(fs, filePath) {
	try {
		return (await fs.readFile(filePath, "utf8")).trim();
	} catch {
		return "";
	}
}

async function readStateFile(fs, statePath) {
	try {
		const data = JSON.parse(await fs.readFile(statePath, "utf8"));
		return data && typeof data === "object" && !Array.isArray(data) ? data : null;
	} catch {
		return null;
	}
}

function latestCompactionSummaryText(messages) {
	if (!Array.isArray(messages)) return "";
	for (let index = messages.length - 1; index >= 0; index--) {
		const message = messages[index];
		if (!message || message.metadata?.kind !== "compaction_summary") continue;
		const rawShort = typeof message.metadata?.summary === "string" ? message.metadata.summary.trim() : "";
		if (rawShort && !/DSML|<\/?(?:tool_call|function_calls|function_results)\b/i.test(rawShort)) {
			return stripToolXml(rawShort).replace(/^Context summary:\s*/i, "").trim();
		}
		const text = realUserPromptText(message).replace(/^Context summary:\s*/i, "").trim();
		const activeMatch = /##\s*ACTIVE_BRANCH\b\s*([\s\S]*?)(?=\n##\s+|$)/i.exec(text);
		if (activeMatch && activeMatch[1].trim() && !/DSML|<\/?(?:tool_call|function_calls|function_results)\b/i.test(activeMatch[1])) {
			return stripToolXml(activeMatch[1]).trim();
		}
		if (text && !/DSML|<\/?(?:tool_call|function_calls|function_results)\b/i.test(text)) return text;
	}
	return "";
}

function currentTurnMessages(messages) {
	for (let index = messages.length - 1; index >= 0; index--) {
		const message = messages[index];
		if (!message || message.role !== "user") continue;
		if (message.metadata?.kind === "compaction_summary") continue;
		const content = message.content;
		if (typeof content === "string") {
			if (content.trim()) return messages.slice(index);
		} else if (Array.isArray(content)) {
			const hasText = content.some((part) => {
				if (typeof part === "string") return Boolean(part.trim());
				return part?.type === "text" && typeof part.text === "string" && Boolean(part.text.trim());
			});
			if (hasText) return messages.slice(index);
		}
	}
	return messages;
}

async function runStateHook(fs, path, workspaceRoot, taskId, messages, n) {
	if (!workspaceRoot || !taskId || taskId === "unknown-task") return;
	const hookPath = path.join(workspaceRoot, ".clinerules", "hooks", "state_hook.py");
	try {
		await fs.access(hookPath);
	} catch {
		return;
	}
	try {
		const cp = await import("node:child_process");
		const payload = JSON.stringify({ taskId, workspaceRoots: [workspaceRoot], messages: currentTurnMessages(messages) });
		const result = cp.spawnSync(process.env.CLINE_PYTHON || "python", [hookPath, "--compaction"], {
			input: payload,
			encoding: "utf8",
			timeout: STATE_HOOK_TIMEOUT_MS,
			windowsHide: true,
		});
		if (result.error) logWarn(n, "State hook failed", result.error);
		else if (result.status !== 0) logWarn(n, "State hook exited non-zero", new Error(String(result.stderr || "").slice(0, 500)));
	} catch (error) {
		logWarn(n, "State hook failed", error);
	}
}

function extractPersistentState(store) {
	const reserved = new Set([CORE_OBJECTIVE_KEY, ACTIVE_BRANCH_KEY, PRIOR_LEDGER_KEY, PRIOR_CORE_OBJECTIVE_KEY]);
	const state = {};
	for (const [key, value] of Object.entries(store || {})) {
		if (!reserved.has(key)) state[key] = value;
	}
	return state;
}

function buildCompactionMemory(coreObjective, activeBranch, ledger, persistentState, fileOps) {
	let text = `## CORE_OBJECTIVE\n\n${coreObjective || "(none)"}\n\n## ACTIVE_BRANCH\n\n${activeBranch || "(none)"}`;
	if (persistentState && Object.keys(persistentState).length > 0) {
		text += `\n\n## State\n\n${JSON.stringify(persistentState, null, 2)}`;
	}
	const readFiles = Array.isArray(fileOps?.readFiles) ? fileOps.readFiles : [];
	const modifiedFiles = Array.isArray(fileOps?.modifiedFiles) ? fileOps.modifiedFiles : [];
	if (readFiles.length || modifiedFiles.length) {
		const sections = [];
		if (readFiles.length) sections.push(`Read:\n${readFiles.map((file) => `- ${file}`).join("\n")}`);
		if (modifiedFiles.length) sections.push(`Modified:\n${modifiedFiles.map((file) => `- ${file}`).join("\n")}`);
		text += `\n\n## Files\n\n${sections.join("\n\n")}`;
	}
	const ledgerText = ledger.length > 0 ? ledger.map((unit) => `[TURN_UNIT: ${unit.id}]\n${unit.text}`).join("\n\n") : "(none)";
	text += `\n\n## COMPACTION_LEDGER\n\n${ledgerText}`;
	return text;
}

function summaryTranscript(apiMessages, maxChars = FALLBACK_TRANSCRIPT_CHARS) {
	const blocks = [];
	let used = 0;
	let truncated = false;
	const source = Array.isArray(apiMessages) ? apiMessages : [];
	for (let index = source.length - 1; index >= 0; index--) {
		const message = source[index];
		if (!message || typeof message !== "object") continue;
		const role = message.role === "assistant" ? "assistant" : message.role === "system" ? "system" : "user";
		let text = "";
		if (typeof message.content === "string") text = message.content;
		else if (Array.isArray(message.content)) {
			const parts = [];
			for (const part of message.content) {
				if (typeof part === "string") parts.push(part);
				else if (part && typeof part === "object" && typeof part.text === "string" && (part.type === undefined || part.type === "text")) parts.push(stripToolXml(part.text));
			}
			text = parts.join("\n");
		}
		const trimmed = text.trim();
		if (!trimmed) continue;
		let block = `${role.toUpperCase()}:\n${trimmed}`;
		const remaining = maxChars - used;
		if (block.length > remaining) {
			block = block.slice(block.length - remaining);
			truncated = true;
		}
		blocks.unshift(block);
		used += block.length;
		if (used >= maxChars) {
			if (index > 0) truncated = true;
			break;
		}
	}
	const text = blocks.join("\n\n");
	return truncated ? `[Earlier transcript omitted]\n\n${text}` : text;
}

async function fallbackSummary(n, deps, rc) {
	if (!Array.isArray(rc.apiMessages)) return "";
	const provider = resolveProvider(n);
	const transcript = summaryTranscript(rc.apiMessages);
	const instruction = typeof deps.summaryPrompt === "string" ? deps.summaryPrompt.trim() : "";
	const summaryRequest = [transcript, instruction].filter(Boolean).join("\n\n");
	const messages = [{ role: "user", content: [{ type: "text", text: summaryRequest }] }];
	const tools = [];
	try {
		const result = await callModel(deps.providerFactory, provider, FALLBACK_SUMMARY_SYSTEM_PROMPT, messages, tools, n.context.abortSignal);
		if (!result || result.failed || result.usedTools || result.incompleteReason || !result.text.trim()) return "";
		return stripToolXml(result.text).replace(/^Context summary:\s*/i, "").trim();
	} catch (error) {
		if (n.context.abortSignal?.aborted) throw error;
		logWarn(n, "Fallback summary call failed", error);
		return "";
	}
}

function resolveProvider(n) {
	const active = n.providerConfig || {};
	const summarizer = n.summarizer;
	let resolved;
	if (!summarizer) {
		resolved = { ...active };
	} else {
		const base = summarizer.providerConfig?.providerId === summarizer.providerId ? summarizer.providerConfig : {};
		resolved = {
			...base,
			providerId: summarizer.providerId,
			modelId: summarizer.modelId,
			apiKey: summarizer.apiKey ?? base.apiKey,
			baseUrl: summarizer.baseUrl ?? base.baseUrl,
			headers: summarizer.headers ?? base.headers,
			modelInfo: summarizer.modelInfo ?? base.modelInfo,
			knownModels: summarizer.knownModels ?? base.knownModels,
		};
	}
	delete resolved.maxOutputTokens;
	resolved.preferThinkingOff = true;
	return resolved;
}

async function callModel(factory, providerConfig, systemPrompt, messages, tools, signal) {
	signal?.throwIfAborted();
	const handler = await factory(signal ? { ...providerConfig, abortSignal: signal } : providerConfig);
	signal?.throwIfAborted();
	let text = "";
	let failed = false;
	let usedTools = false;
	let incompleteReason;
	for await (const chunk of handler.createMessage(systemPrompt, messages, tools)) {
		signal?.throwIfAborted();
		if (chunk.type === "text") text += chunk.text;
		else if (chunk.type === "done") {
			if (!chunk.success && chunk.error) throw new Error(chunk.error);
			if (!chunk.success) failed = true;
			incompleteReason = chunk.incompleteReason ?? incompleteReason;
		} else if (chunk.type === "tool_calls") usedTools = true;
	}
	return { text, failed, usedTools, incompleteReason };
}

function clipText(text, max) {
	const clean = String(text ?? "").replace(/\s+/g, " ").trim();
	return clean.length <= max ? clean : `${clean.slice(0, max)}… [${clean.length - max} chars omitted]`;
}

function contentText(content) {
	if (typeof content === "string") return content;
	if (Array.isArray(content)) {
		return content.map((part) => {
			if (typeof part === "string") return part;
			if (part && typeof part === "object") {
				if (typeof part.text === "string") return part.text;
				if (typeof part.content === "string") return part.content;
			}
			return "";
		}).filter(Boolean).join(" ");
	}
	if (content == null) return "";
	try {
		return JSON.stringify(content);
	} catch {
		return String(content);
	}
}

function stripToolXml(text) {
	return String(text ?? "")
		.replace(/<tool_call\b[\s\S]*?<\/tool_call>/gi, "")
		.replace(/<function_calls\b[\s\S]*?<\/function_calls>/gi, "")
		.replace(/<function_results\b[\s\S]*?<\/function_results>/gi, "")
		.replace(/<[^>]*DSML[^>]*>[\s\S]*$/i, "")
		.trim();
}

function realUserText(message) {
	const content = message?.content;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content.map((part) => {
		if (typeof part === "string") return part;
		if (part && typeof part === "object" && part.type === "text" && typeof part.text === "string") return part.text;
		return "";
	}).filter(Boolean).join("\n");
}

function stripEnvironmentDetails(text) {
	return String(text ?? "")
		.replace(/\s*<environment_details>[\s\S]*?<\/environment_details>\s*/gi, " ")
		.replace(/\s*<environment_details>[\s\S]*$/gi, " ")
		.trim();
}

function realUserPromptText(message) {
	return stripEnvironmentDetails(realUserText(message)).trim();
}

function isRealUserPrompt(message) {
	if (!message || message.role !== "user") return false;
	if (message.metadata?.kind === "compaction_summary") return false;
	return realUserPromptText(message).length > 0;
}

function isTrivialAck(text) {
	const value = text.trim();
	return value.length < MIN_USER_MSG_CHARS && /^(?:yes|ok|continue|proceed)[\s.!]*$/i.test(value);
}

const READ_ONLY_TOOL_NAMES = new Set(["read_file", "read_files", "search_files", "search_codebase", "list_files", "list_code_definition_names"]);
const MUTATING_FILE_TOOL_NAMES = new Set(["write_to_file", "replace_in_file", "editor", "edit"]);
const SHELL_TOOL_NAMES = new Set(["execute_command", "run_commands"]);
const READ_ONLY_SHELL_PATTERNS = [
	/^Select-String\b/i,
	/^Get-Content\b/i,
	/^grep\b/i,
	/^rg\b/i,
	/^cat\b/i,
	/^head\b/i,
	/^tail\b/i,
	/^ls\b/i,
	/^dir\b/i,
	/^Get-ChildItem\b/i,
	/^git\s+(?:status|diff|log)\b/i,
];

function isReadOnlyShellCommand(command) {
	const text = String(command ?? "").trim();
	if (!text) return false;
	const segments = text.split("|").map((segment) => segment.trim()).filter(Boolean);
	if (segments.length === 0) return false;
	return segments.every((segment) => READ_ONLY_SHELL_PATTERNS.some((pattern) => pattern.test(segment)));
}

function shellCommands(input) {
	if (Array.isArray(input?.commands)) return input.commands.map((command) => String(command ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);
	const command = input?.command ?? input?.cmd ?? "";
	const normalized = String(command).replace(/\s+/g, " ").trim();
	return normalized ? [normalized] : [];
}

function exitCodeFor(resultPart) {
	if (!resultPart) return "?";
	for (const key of ["exitCode", "exit_code", "code", "status"]) {
		const value = resultPart[key];
		if (typeof value === "number" && Number.isFinite(value)) return String(value);
		if (typeof value === "string" && /^-?\d+$/.test(value.trim())) return value.trim();
	}
	const text = contentText(resultPart.content);
	const match = /(?:exit\s+(?:code|status)|exited\s+with\s+(?:code|status)|exitCode)\s*[:=]?\s*(-?\d+)/i.exec(text || "");
	if (match) return match[1];
	if (typeof resultPart.is_error === "boolean") return resultPart.is_error ? "1" : "0";
	return "?";
}

function targetPathFor(input) {
	for (const key of ["path", "file_path", "target_file", "new_file_path", "old_file_path"]) {
		if (typeof input?.[key] === "string" && input[key].trim()) return input[key].trim();
	}
	if (Array.isArray(input?.files)) {
		for (const file of input.files) {
			if (typeof file?.path === "string" && file.path.trim()) return file.path.trim();
		}
	}
	return "?";
}

function assistantToolStub(part, toolResults) {
	const name = part?.name ?? "";
	const input = part?.input ?? {};
	if (READ_ONLY_TOOL_NAMES.has(name)) return null;
	if (MUTATING_FILE_TOOL_NAMES.has(name)) return `[EDITED: ${targetPathFor(input)}]`;
	if (SHELL_TOOL_NAMES.has(name)) {
		const commands = shellCommands(input);
		if (commands.length === 0) return null;
		if (commands.every(isReadOnlyShellCommand)) return null;
		return clipText(`[RAN_COMMAND: ${commands.join(" ; ") || "?"} -> EXIT ${exitCodeFor(toolResults.get(part.id))}]`, TOOL_PREVIEW_CHARS);
	}
	return null;
}

function extractAssistantContributions(message, toolResults) {
	const contributions = [];
	const addText = (kind, value) => {
		if (typeof value !== "string" || value.length === 0) return;
		contributions.push({ kind, text: value });
	};
	if (typeof message.reasoning_content === "string") addText("reasoning", message.reasoning_content);
	if (typeof message.reasoning === "string") addText("reasoning", message.reasoning);
	const content = message.content;
	if (typeof content === "string") addText("text", content);
	else if (Array.isArray(content)) {
		for (const part of content) {
			if (typeof part === "string") {
				addText("text", part);
				continue;
			}
			if (!part || typeof part !== "object") continue;
			if (part.type === "text") addText("text", part.text);
			else if (part.type === "thinking" || part.type === "reasoning") addText("reasoning", part.thinking ?? part.text ?? part.reasoning);
			else if (part.type === "tool_use") {
				const stub = assistantToolStub(part, toolResults);
				if (stub) contributions.push({ kind: "stub", text: stub });
			}
		}
	}
	return contributions;
}
function assistantProseForQuestion(message) {
	if (!message || message.role !== "assistant") return "";
	return extractAssistantContributions(message, new Map())
		.filter((part) => part.kind === "text" || part.kind === "reasoning")
		.map((part) => part.text)
		.join("\n")
		.trim();
}

function followsAssistantQuestion(pool, index) {
	for (let i = index - 1; i >= 0; i--) {
		const message = pool[i];
		if (!message || message.__stage1ActiveBoundary) continue;
		if (message.role !== "assistant") continue;
		return /\?/.test(assistantProseForQuestion(message));
	}
	return false;
}

function findActiveUserPrompt(source) {
	for (let index = source.length - 1; index >= 0; index--) {
		const message = source[index];
		if (!message || message.role !== "user") continue;
		if (message.metadata?.kind === "compaction_summary") continue;
		const text = realUserPromptText(message);
		if (text.length > 0) return { index, text };
	}
	return { index: -1, text: "" };
}

function withoutHumanPromptText(message) {
	if (typeof message.content === "string") return null;
	if (Array.isArray(message.content)) {
		const remaining = message.content.filter((part) => {
			if (typeof part === "string") return false;
			if (part && typeof part === "object" && part.type === "text") return false;
			return true;
		});
		if (remaining.length === 0) return null;
		return { ...message, content: remaining };
	}
	return null;
}

function buildWalkPool(source, activeIndex) {
	const pool = [];
	for (let index = 0; index < source.length; index++) {
		if (index === activeIndex) {
			const remainder = withoutHumanPromptText(source[index]);
			if (remainder) pool.push(remainder);
			pool.push({ __stage1ActiveBoundary: true });
		} else {
			pool.push(source[index]);
		}
	}
	return pool;
}

function stubReasoningText(text) {
	const lines = text.split(/\r?\n/);
	if (lines.length <= HEAD_LINES + TAIL_LINES) return text;
	return [...lines.slice(0, HEAD_LINES), ...lines.slice(lines.length - TAIL_LINES)].join("\n");
}

function compressTurnText(text) {
	if (text.length <= MAX_TURN_CHARS) return text;
	const lines = text.split(/\r?\n/);
	if (lines.length <= HEAD_LINES + TAIL_LINES) return text.slice(0, MAX_TURN_CHARS);
	const head = lines.slice(0, HEAD_LINES);
	const tail = lines.slice(lines.length - TAIL_LINES);
	const middle = lines.slice(HEAD_LINES, lines.length - TAIL_LINES)
		.filter((line) => line.trim())
		.map((line) => line.slice(0, MID_LINE_CHAR_LIMIT).trimEnd());
	const compressed = [...head, ...middle, ...tail].join("\n");
	return compressed.length <= MAX_TURN_CHARS ? compressed : `${compressed.slice(0, MAX_TURN_CHARS)}…`;
}

function stubStatePrints(text) {
	return String(text ?? "").replace(/<set_state\b([^>]*)>[\s\S]*?<\/set_state\s*>/gi, (match, attributes) => {
		const keyMatch = /\bkey\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes || "");
		const key = keyMatch ? (keyMatch[1] ?? keyMatch[2] ?? keyMatch[3] ?? "").trim() : "";
		return key ? `[STATE PRINT: ${key}]` : "[STATE PRINT]";
	});
}

function estimateTokens(estimate, value) {
	if (typeof value === "string") {
		if (typeof estimate === "function") {
			const counted = Number(estimate({ role: "user", content: [{ type: "text", text: value }] }));
			if (Number.isFinite(counted) && counted > 0) return counted;
		}
		return Math.ceil(value.length / 4);
	}
	const counted = Number(estimate?.(value));
	if (Number.isFinite(counted) && counted > 0) return counted;
	try {
		return Math.ceil(JSON.stringify(value).length / 4);
	} catch {
		return 1;
	}
}

function normalizeLedger(value, estimate) {
	if (!Array.isArray(value)) return [];
	const normalized = [];
	for (let index = 0; index < value.length; index++) {
		const item = value[index];
		if (typeof item === "string") {
			normalized.push({ id: `P${String(index + 1).padStart(4, "0")}`, text: item, tokens: estimateTokens(estimate, item) });
			continue;
		}
		if (!item || typeof item !== "object") continue;
		const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : `P${String(index + 1).padStart(4, "0")}`;
		const text = typeof item.text === "string" ? item.text : typeof item.turn_unit === "string" ? item.turn_unit : JSON.stringify(item);
		const tokens = Number.isFinite(Number(item.tokens)) ? Number(item.tokens) : estimateTokens(estimate, text);
		const entry = { id, text, tokens };
		if (typeof item.category === "string") entry.category = item.category;
		normalized.push(entry);
	}
	return normalized;
}

function historyAfterLastCompaction(msgs) {
	let start = 0;
	for (let index = 0; index < msgs.length; index++) {
		if (msgs[index]?.metadata?.kind === "compaction_summary") start = index + 1;
	}
	return msgs.slice(start);
}

function buildUnitFromParts(userText, parts, estimate) {
	const reasoningText = parts.filter((part) => part.kind === "reasoning").map((part) => part.text).join("\n");
	const assistantText = parts.filter((part) => part.kind === "text").map((part) => part.text).join("\n");
	const stubs = parts.filter((part) => part.kind === "stub").map((part) => part.text);
	const proseParts = parts.filter((part) => part.kind === "reasoning" || part.kind === "text").map((part) => part.text);
	const fullAssistantText = proseParts.join("\n");
	if (userText.length === 0 && reasoningText.length === 0 && assistantText.length === 0 && stubs.length === 0) return null;
	const lines = [];
	if (userText.length > 0) lines.push(`user: ${userText}`);
	for (const part of parts) {
		if (part.kind === "reasoning") {
			const stub = compressTurnText(stubReasoningText(part.text));
			if (stub.length > 0) lines.push(`reasoning: ${stub}`);
		} else if (part.kind === "text") {
			const response = stubStatePrints(part.text);
			if (response.length > 0) lines.push(`assistant: ${response}`);
		} else if (part.kind === "stub") {
			if (part.text.length > 0) lines.push(`assistant: ${part.text}`);
		}
	}
	const reasoningStub = parts.filter((part) => part.kind === "reasoning").map((part) => stubReasoningText(part.text)).join("\n");
	const text = lines.join("\n");
	return {
		userText,
		reasoningText,
		assistantText,
		fullAssistantText,
		reasoningStub,
		parts: parts.map((part) => ({ ...part })),
		stubs,
		text,
		tokens: estimateTokens(estimate, text),
	};
}

function collectNewCandidates(source, estimate) {
	const active = findActiveUserPrompt(source);
	const pool = buildWalkPool(source, active.index);
	const toolResults = new Map();
	const units = [];
	let pending = [];
	let manifestTokens = 0;
	let stopped = false;

	const flushUnit = (userText) => {
		const unit = buildUnitFromParts(userText, pending, estimate);
		pending = [];
		if (!unit) return;
		units.push(unit);
		manifestTokens += unit.tokens;
		if (manifestTokens >= MAX_MANIFEST_TOKENS) stopped = true;
	};

	for (let index = pool.length - 1; index >= 0 && !stopped; index--) {
		const message = pool[index];
		if (!message) continue;
		if (message.__stage1ActiveBoundary) {
			flushUnit("");
			continue;
		}
		if (message.role === "assistant") {
			const contributions = extractAssistantContributions(message, toolResults);
			if (contributions.length > 0) pending = [...contributions, ...pending];
			continue;
		}
		if (message.role === "user") {
			if (Array.isArray(message.content)) {
				for (const part of message.content) {
					if (part?.type === "tool_result") toolResults.set(part.tool_use_id, part);
				}
			}
			const promptText = realUserPromptText(message);
			if (!promptText) continue;
			let userText = promptText;
			if (isTrivialAck(promptText) && !followsAssistantQuestion(pool, index)) userText = "";
			flushUnit(userText);
		}
	}

	if (!stopped && pending.length > 0) flushUnit("");
	units.reverse();
	for (let index = 0; index < units.length; index++) {
		units[index].id = `N-${String(index + 1).padStart(4, "0")}`;
	}
	return { activeUserPrompt: active.text, units };
}

function buildUpdatedLedger(priorLedger, newUnits, estimate) {
	const prior = priorLedger.map((unit) => ({
		...unit,
		tokens: Number.isFinite(Number(unit.tokens)) ? Number(unit.tokens) : estimateTokens(estimate, unit.text),
	}));
	const priorTexts = new Set(prior.map((unit) => unit.text));
	const fresh = newUnits
		.filter((unit) => !priorTexts.has(unit.text))
		.map((unit) => ({
			id: unit.id,
			text: unit.text,
			tokens: Number.isFinite(Number(unit.tokens)) ? Number(unit.tokens) : estimateTokens(estimate, unit.text),
		}));
	let total = 0;
	for (const unit of prior) total += unit.tokens;
	for (const unit of fresh) total += unit.tokens;
	let priorStart = 0;
	while (total > MAX_LEDGER_TOKENS && priorStart < prior.length) {
		total -= prior[priorStart].tokens;
		priorStart++;
	}
	let freshStart = 0;
	while (total > MAX_LEDGER_TOKENS && freshStart < fresh.length) {
		total -= fresh[freshStart].tokens;
		freshStart++;
	}
	return [...prior.slice(priorStart), ...fresh.slice(freshStart)];
}

function appendActivePromptToContent(content, activeUserPrompt) {
	if (!activeUserPrompt) return content;
	if (typeof content === "string") return `${content}\n\n${activeUserPrompt}`;
	if (Array.isArray(content)) {
		const blocks = content.map((block) => (block && typeof block === "object" ? { ...block } : block));
		for (let index = blocks.length - 1; index >= 0; index--) {
			const block = blocks[index];
			if (block && block.type === "text" && typeof block.text === "string") {
				block.text = `${block.text}\n\n${activeUserPrompt}`;
				return blocks;
			}
		}
		blocks.push({ type: "text", text: activeUserPrompt });
		return blocks;
	}
	return content;
}

async function persistWriteSummary(workspaceRoot, statePath, input, args, label, fs, path, n) {
	if (!workspaceRoot) return;
	const helperPath = path.join(workspaceRoot, "tools", "write-summary.mjs");
	try {
		await fs.access(helperPath);
	} catch {
		logWarn(n, "write-summary helper missing", new Error(helperPath));
		return;
	}
	try {
		const cp = await import("node:child_process");
		const result = cp.spawnSync(process.env.CLINE_NODE || "node", [helperPath, ...args, statePath], {
			input,
			encoding: "utf8",
			timeout: STATE_HOOK_TIMEOUT_MS,
			windowsHide: true,
		});
		if (result.error) logWarn(n, `${label} failed`, result.error);
		else if (result.status !== 0) logWarn(n, `${label} exited non-zero`, new Error(String(result.stderr || "").slice(0, 500)));
	} catch (error) {
		logWarn(n, `${label} failed`, error);
	}
}

async function persistLedger(workspaceRoot, statePath, ledger, fs, path, n) {
	await persistWriteSummary(workspaceRoot, statePath, JSON.stringify(ledger), ["--ledger"], "Ledger persistence", fs, path, n);
}

async function persistActiveBranch(workspaceRoot, statePath, activeBranch, fs, path, n) {
	const branch = String(activeBranch ?? "").replace(/<\/active_branch/gi, "&lt;/active_branch").trim();
	if (!branch) return;
	const input = `<core_objective>UNCHANGED</core_objective>\n<active_branch>${branch}</active_branch>\n`;
	await persistWriteSummary(workspaceRoot, statePath, input, [], "Active branch persistence", fs, path, n);
}

const READ_FILE_TOOLS = new Set(["read_files", "read_file", "view_file", "open_file"]);
const WRITE_FILE_TOOLS = new Set(["editor", "apply_patch", "applyPatch", "write_to_file", "write_file", "replace_in_file"]);

function computeFileOps(msgs) {
	const readFiles = [];
	const modifiedFiles = [];
	const add = (list, path) => {
		if (typeof path !== "string") return;
		const value = path.trim();
		if (value && !list.includes(value)) list.push(value);
	};
	for (const message of msgs) {
		if (message?.metadata?.kind === "compaction_summary") {
			const details = message.metadata.details;
			if (details) {
				(details.readFiles || []).forEach((path) => add(readFiles, path));
				(details.modifiedFiles || []).forEach((path) => add(modifiedFiles, path));
			}
			continue;
		}
		if (!Array.isArray(message.content)) continue;
		for (const part of message.content) {
			if (part.type === "file") add(readFiles, part.path);
			else if (part.type === "tool_use") {
				const input = part.input || {};
				const paths = [];
				for (const key of ["path", "file_path", "target_file", "new_file_path", "old_file_path"]) {
					if (typeof input[key] === "string") paths.push(input[key]);
				}
				if (Array.isArray(input.files)) {
					for (const file of input.files) if (file && typeof file.path === "string") paths.push(file.path);
				}
				if (Array.isArray(input.file_paths)) {
					for (const path of input.file_paths) if (typeof path === "string") paths.push(path);
				}
				if (READ_FILE_TOOLS.has(part.name)) paths.forEach((path) => add(readFiles, path));
				else if (WRITE_FILE_TOOLS.has(part.name)) paths.forEach((path) => add(modifiedFiles, path));
			}
		}
	}
	return { readFiles: readFiles.sort(), modifiedFiles: modifiedFiles.sort() };
}

function logWarn(n, message, error) {
	const detail = error instanceof Error ? { errorName: error.name, errorMessage: error.message } : { errorMessage: String(error) };
	n.logger?.log(message, { severity: "warn", ...detail });
}

export { __clineLocalCompaction };