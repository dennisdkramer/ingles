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
const MIN_USER_MSG_CHARS = 15;
const MAX_TURN_CHARS = 1500;
const HEAD_LINES = 2;
const TAIL_LINES = 2;
const MID_LINE_CHAR_LIMIT = 120;
const MAX_SELECTED_ITEMS = 60;
const MAX_LEDGER_TOKENS = 85000;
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

async function runCompaction(n, deps) {
	const msgs = n.context.messages;
	if (!Array.isArray(msgs) || msgs.length < 2) return;
	const estimate = n.estimateMessageTokens;
	const rc = n.context.requestContext || {};
	const workspaceRoot = typeof rc.workspaceRoot === "string" ? rc.workspaceRoot.replace(/[\\/]+$/, "") : "";
	const taskId = typeof n.context.conversationId === "string" && n.context.conversationId.trim() ? n.context.conversationId.trim() : "unknown-task";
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
	const priorCoreObjective = typeof state[PRIOR_CORE_OBJECTIVE_KEY] === "string" ? state[PRIOR_CORE_OBJECTIVE_KEY].trim() : "";
	let activeBranch = typeof state[ACTIVE_BRANCH_KEY] === "string" ? state[ACTIVE_BRANCH_KEY].trim() : "";
	const priorLedger = normalizeLedger(state[PRIOR_LEDGER_KEY], estimate);
	if (!coreObjective && !activeBranch) {
		let legacy = "";
		for (const candidate of legacySummaryCandidates) {
			legacy = await readTextFile(fs, candidate);
			if (legacy) break;
		}
		let fallback = legacy ? legacy.replace(/^Context summary:\s*/i, "").trim() : "";
		if (!fallback) fallback = await fallbackSummary(n, deps, rc);
		if (!fallback) throw compactionFailed();
		activeBranch = fallback;
	}

	const source = historyAfterLastCompaction(msgs);
	if (source.length === 0) throw compactionFailed();
	const stage1 = collectNewCandidates(source, estimate);
	const newUnits = stage1.units;
	const persistentState = extractPersistentState(state);
	const fileOps = computeFileOps(msgs);
	const activePromptTokens = estimateTokens(estimate, stage1.activeUserPrompt);
	const ledgerBudget = Math.max(0, Math.min(MAX_LEDGER_TOKENS, POST_COMPACTION_TARGET_TOKENS - activePromptTokens));

	let updatedLedger = [];
	if (priorLedger.length > 0 || newUnits.length > 0) {
		const provider = resolveProvider(n);
		const entries = buildAlignmentEntries(priorLedger, newUnits);
		const request = alignmentRequest(coreObjective, activeBranch, priorCoreObjective, entries);
		const alignment = await callModel(
			deps.providerFactory,
			provider,
			deps.taggerPrompt,
			[{ role: "user", content: [{ type: "text", text: request }] }],
			[],
			n.context.abortSignal,
		);
		if (!alignment || alignment.failed || alignment.usedTools || alignment.incompleteReason) throw compactionFailed();
		let ranked = parseAlignment(alignment.text, entries);
		if (!ranked) ranked = fallbackAlignment(priorLedger, newUnits);
		updatedLedger = assembleLedger(ranked, priorLedger, newUnits, estimate, ledgerBudget);
	}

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

async function fallbackSummary(n, deps, rc) {
	if (typeof rc.systemPrompt !== "string" || !Array.isArray(rc.apiMessages)) return "";
	const provider = resolveProvider(n);
	const messages = rc.apiMessages.concat([{ role: "user", content: [{ type: "text", text: deps.summaryPrompt }] }]);
	const tools = Array.isArray(rc.tools)
		? rc.tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }))
		: [];
	try {
		const result = await callModel(deps.providerFactory, provider, rc.systemPrompt, messages, tools, n.context.abortSignal);
		if (!result || result.failed || result.usedTools || result.incompleteReason || !result.text.trim()) return "";
		return result.text.trim().replace(/^Context summary:\s*/i, "").trim();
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

const READ_ONLY_TOOL_NAMES = new Set(["read_file", "search_files", "list_files", "list_code_definition_names"]);
const MUTATING_FILE_TOOL_NAMES = new Set(["write_to_file", "replace_in_file"]);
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

function commandText(input) {
	const command = input?.command ?? input?.cmd ?? "";
	return String(command).replace(/\s+/g, " ").trim();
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
	if (name === "execute_command") {
		const command = commandText(input);
		if (isReadOnlyShellCommand(command)) return null;
		return `[RAN_COMMAND: ${command || "?"} -> EXIT ${exitCodeFor(toolResults.get(part.id))}]`;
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
	return [...head, ...middle, ...tail].join("\n");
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
	const reasoningStub = stubReasoningText(reasoningText);
	const lines = [];
	if (userText.length > 0) lines.push(`user: ${userText}`);
	if (reasoningStub.length > 0) lines.push(`reasoning: ${reasoningStub}`);
	if (assistantText.length > 0) lines.push(`assistant: ${assistantText}`);
	for (const stub of stubs) lines.push(`assistant: ${stub}`);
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

function buildAlignmentEntries(priorLedger, newUnits) {
	const entries = [];
	for (let index = 0; index < priorLedger.length; index++) {
		entries.push({ key: `P-${String(index + 1).padStart(4, "0")}`, source: "prior", unit: priorLedger[index] });
	}
	for (let index = 0; index < newUnits.length; index++) {
		const unit = newUnits[index];
		const key = typeof unit.id === "string" && unit.id.startsWith("N-") ? unit.id : `N-${String(index + 1).padStart(4, "0")}`;
		entries.push({ key, source: "new", unit });
	}
	return entries;
}

function alignmentRequest(coreObjective, activeBranch, priorCoreObjective, entries) {
	const formatUnit = (entry) => `[TURN_UNIT: ${entry.key}]\n${entry.unit.text}`;
	const priorText = entries.filter((entry) => entry.source === "prior").map(formatUnit).join("\n\n") || "(none)";
	const newText = entries.filter((entry) => entry.source === "new").map(formatUnit).join("\n\n") || "(none)";
	return `CORE_OBJECTIVE:\n${coreObjective || "(none)"}\n\nACTIVE_BRANCH:\n${activeBranch || "(none)"}\n\nPRIOR_CORE_OBJECTIVE:\n${priorCoreObjective || "(none)"}\n\nPRIOR_COMPACTION_LEDGER:\n${priorText}\n\nNEW_CANDIDATE_MANIFEST:\n${newText}`;
}

function parseAlignment(text, entries) {
	let raw = String(text || "").trim();
	raw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!Array.isArray(parsed)) return null;
	const byKey = new Map(entries.map((entry) => [`${entry.source}:${entry.key}`, entry]));
	const selected = [];
	const seen = new Set();
	for (const item of parsed) {
		if (!item || typeof item !== "object") return null;
		const source = item.source;
		if (source !== "prior" && source !== "new") return null;
		const id = typeof item.id === "string" ? item.id.trim() : "";
		if (!id) return null;
		const category = typeof item.category === "string" ? item.category.trim().toUpperCase() : "";
		if (!ALIGNMENT_CATEGORIES.has(category)) return null;
		const entry = byKey.get(`${source}:${id}`);
		if (!entry) return null;
		const key = `${source}:${id}`;
		if (seen.has(key)) return null;
		seen.add(key);
		selected.push({ unit: entry.unit, source, category, key: entry.key });
		if (selected.length >= MAX_SELECTED_ITEMS) break;
	}
	return selected;
}

function fallbackAlignment(priorLedger, newUnits) {
	const ranked = [];
	for (const unit of priorLedger) ranked.push({ unit, source: "prior", category: "DECISION" });
	for (let index = newUnits.length - 1; index >= 0; index--) ranked.push({ unit: newUnits[index], source: "new", category: "DECISION" });
	return ranked;
}

function rehydrateUnitText(unit) {
	if (!Array.isArray(unit.parts)) return unit.text;
	const lines = [];
	if (unit.userText.length > 0) lines.push(`user: ${unit.userText}`);
	for (const part of unit.parts) {
		if (part.kind === "reasoning") lines.push(`reasoning: ${part.text}`);
		else if (part.kind === "text") lines.push(`assistant: ${part.text}`);
		else if (part.kind === "stub") lines.push(`assistant: ${part.text}`);
	}
	return lines.join("\n");
}

function assembleLedger(ranked, priorLedger, newUnits, estimate, budget = MAX_LEDGER_TOKENS) {
	if (budget <= 0) return [];
	const chosen = [];
	let total = 0;
	for (const entry of ranked) {
		const rehydratedText = entry.source === "prior" ? entry.unit.text : rehydrateUnitText(entry.unit);
		const tokens = estimateTokens(estimate, rehydratedText);
		if (total + tokens > budget) break;
		chosen.push({ ...entry, rehydratedText, tokens });
		total += tokens;
	}
	const priorIndex = new Map(priorLedger.map((unit, index) => [unit, index]));
	const newIndex = new Map(newUnits.map((unit, index) => [unit, index]));
	const priorChosen = chosen
		.filter((entry) => entry.source === "prior")
		.sort((a, b) => (priorIndex.get(a.unit) ?? 0) - (priorIndex.get(b.unit) ?? 0));
	const newChosen = chosen
		.filter((entry) => entry.source === "new")
		.sort((a, b) => (newIndex.get(a.unit) ?? 0) - (newIndex.get(b.unit) ?? 0));
	return [...priorChosen, ...newChosen].map((entry) => ({
		id: entry.unit.id,
		text: entry.rehydratedText,
		tokens: entry.tokens,
		category: entry.category,
	}));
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

async function persistLedger(workspaceRoot, statePath, ledger, fs, path, n) {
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
		const result = cp.spawnSync(process.env.CLINE_NODE || "node", [helperPath, "--ledger", statePath], {
			input: JSON.stringify(ledger),
			encoding: "utf8",
			timeout: STATE_HOOK_TIMEOUT_MS,
			windowsHide: true,
		});
		if (result.error) logWarn(n, "Ledger persistence failed", result.error);
		else if (result.status !== 0) logWarn(n, "Ledger persistence exited non-zero", new Error(String(result.stderr || "").slice(0, 500)));
	} catch (error) {
		logWarn(n, "Ledger persistence failed", error);
	}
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