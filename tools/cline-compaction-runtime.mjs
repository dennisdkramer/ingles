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
const TAIL_TURN_COUNT = 4;
const MAX_RAW_WALK_TOKENS = 450000;
const MAX_MANIFEST_TOKENS = 40000;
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
	const { preTail, tailMessages } = splitVerbatimTail(source, estimate);
	const newUnits = collectNewCandidates(preTail, estimate, priorLedger);
	const persistentState = extractPersistentState(state);
	const fileOps = computeFileOps(msgs);
	const tailTokens = tailMessages.reduce((sum, message) => sum + estimateTokens(estimate, message), 0);
	const ledgerBudget = Math.max(0, Math.min(MAX_LEDGER_TOKENS, POST_COMPACTION_TARGET_TOKENS - tailTokens));

	let updatedLedger = [];
	if (priorLedger.length > 0 || newUnits.length > 0) {
		const provider = resolveProvider(n);
		const request = alignmentRequest(coreObjective, activeBranch, priorLedger, newUnits);
		const alignment = await callModel(
			deps.providerFactory,
			provider,
			deps.taggerPrompt,
			[{ role: "user", content: [{ type: "text", text: request }] }],
			[],
			n.context.abortSignal,
		);
		if (!alignment || alignment.failed || alignment.usedTools || alignment.incompleteReason) throw compactionFailed();
		const ranked = parseAlignment(alignment.text, priorLedger, newUnits);
		if (!ranked) throw compactionFailed();
		updatedLedger = assembleLedger(ranked, priorLedger, newUnits, ledgerBudget);
	}

	await persistLedger(workspaceRoot, statePath, updatedLedger, fs, path, n);
	const memoryText = buildCompactionMemory(coreObjective, activeBranch, updatedLedger, persistentState, fileOps);
	const tokensBefore = msgs.reduce((sum, message) => sum + (Number(estimate(message)) || 0), 0);
	const userRunSpan = msgs.reduce((count, message) => count + (isRealUserPrompt(message) ? 1 : 0), 0);
	const summaryMessage = {
		role: "user",
		content: [{ type: "text", text: `Context summary:\n\n${memoryText}` }],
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
		messages: [summaryMessage, ...tailMessages],
		budget: {
			policyIntent: "agentic_summary",
			actionCount: updatedLedger.length,
			warningCount: 0,
			liveTailHandling: "included_verbatim",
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
	const reserved = new Set([CORE_OBJECTIVE_KEY, ACTIVE_BRANCH_KEY, PRIOR_LEDGER_KEY]);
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
	text += `\n\n## PRIOR_COMPACTION_LEDGER\n\n${ledgerText}`;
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

function isRealUserPrompt(message) {
	if (!message || message.role !== "user") return false;
	if (message.metadata?.kind === "compaction_summary") return false;
	return Boolean(realUserText(message).trim());
}

function isToolResultOnly(message) {
	if (!message || message.role !== "user") return false;
	const content = message.content;
	return Array.isArray(content) && content.length > 0 && content.every((part) => part?.type === "tool_result");
}

function isTrivialAck(text) {
	const value = text.trim();
	return value.length < MIN_USER_MSG_CHARS && /^(?:yes|yeah|yep|ok|okay|continue|proceed|go ahead|sure|do it|fine|alright|got it|sounds good)[\s.!]*$/i.test(value);
}

function extractAssistantText(message) {
	const parts = [];
	const add = (value) => {
		if (typeof value !== "string") return;
		const stripped = stripToolXml(value);
		if (stripped) parts.push(stripped);
	};
	if (typeof message.reasoning_content === "string") add(message.reasoning_content);
	if (typeof message.reasoning === "string") add(message.reasoning);
	const content = message.content;
	if (typeof content === "string") add(content);
	else if (Array.isArray(content)) {
		for (const part of content) {
			if (typeof part === "string") {
				add(part);
				continue;
			}
			if (!part || typeof part !== "object") continue;
			if (part.type === "text") add(part.text);
			else if (part.type === "thinking" || part.type === "reasoning") add(part.thinking ?? part.text ?? part.reasoning);
		}
	}
	return parts;
}

function summarizeToolInput(input) {
	const parts = [];
	const add = (value) => {
		if (typeof value === "string" && value.trim()) parts.push(value.trim());
	};
	for (const key of ["path", "file_path", "target_file", "new_file_path", "old_file_path", "command", "query", "q", "target", "pattern", "url"]) add(input?.[key]);
	if (Array.isArray(input?.files)) for (const file of input.files) if (typeof file?.path === "string") add(file.path);
	if (Array.isArray(input?.file_paths)) for (const value of input.file_paths) add(value);
	if (Array.isArray(input?.paths)) for (const value of input.paths) add(value);
	if (parts.length === 0) {
		try {
			return clipText(JSON.stringify(input ?? {}), TOOL_PREVIEW_CHARS);
		} catch {
			return "?";
		}
	}
	return clipText(parts.join(", "), TOOL_PREVIEW_CHARS);
}

function toolResultStatus(part) {
	const text = contentText(part?.content);
	if (part?.is_error) return "error";
	const exitMatch = /(?:exit\s+(?:code|status)|exitCode)\s*[:=]?\s*(-?\d+)/i.exec(text || "");
	if (exitMatch) return `exit ${exitMatch[1]}`;
	const lines = text ? text.split(/\r?\n/).length : 0;
	return `${lines} lines`;
}

function formatToolStub(name, input, resultPart) {
	return `[TOOL_EXECUTED: ${name}(${summarizeToolInput(input)}) -> ${toolResultStatus(resultPart)}]`;
}
function renderUnitBody(unit) {
	const sections = [];
	if (unit.userTexts?.length) sections.push(unit.userTexts.map((text) => `user: ${text}`).join("\n"));
	if (unit.assistantParts?.length) sections.push(unit.assistantParts.map((text) => `assistant: ${text}`).join("\n"));
	return sections.join("\n");
}

function compressTurnText(text) {
	if (text.length <= MAX_TURN_CHARS) return text;
	const lines = text.split(/\r?\n/);
	if (lines.length <= HEAD_LINES + TAIL_LINES) return clipText(text, MAX_TURN_CHARS);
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

function splitVerbatimTail(source) {
	const userIndexes = [];
	for (let index = 0; index < source.length; index++) {
		if (isRealUserPrompt(source[index])) userIndexes.push(index);
	}
	let tailStart = 0;
	if (userIndexes.length > TAIL_TURN_COUNT) tailStart = userIndexes[userIndexes.length - TAIL_TURN_COUNT];
	return { preTail: source.slice(0, tailStart), tailMessages: source.slice(tailStart) };
}

function buildTurnUnits(messages) {
	const units = [];
	let unit = null;
	const pendingTools = new Map();
	const flush = () => {
		if (!unit) return;
		const body = renderUnitBody(unit);
		if (body.trim()) units.push({ body });
		unit = null;
	};
	for (let index = 0; index < messages.length; index++) {
		const message = messages[index];
		if (!message) continue;
		if (isRealUserPrompt(message)) {
			flush();
			const text = realUserText(message).trim();
			const dropped = isToolResultOnly(messages[index - 1]) && isTrivialAck(text);
			unit = { userTexts: dropped ? [] : [text], assistantParts: [] };
			continue;
		}
		if (!unit) unit = { userTexts: [], assistantParts: [] };
		if (message.role === "assistant") {
			for (const part of extractAssistantText(message)) unit.assistantParts.push(part);
			if (Array.isArray(message.content)) {
				for (const part of message.content) {
					if (part?.type === "tool_use") {
						pendingTools.set(part.id ?? `tool-${index}-${unit.assistantParts.length}`, {
							name: part.name ?? "tool",
							input: part.input ?? {},
						});
					}
				}
			}
		} else if (message.role === "user" && Array.isArray(message.content)) {
			for (const part of message.content) {
				if (part?.type !== "tool_result") continue;
				const info = pendingTools.get(part.tool_use_id) || { name: "tool", input: {} };
				unit.assistantParts.push(formatToolStub(info.name, info.input, part));
				pendingTools.delete(part.tool_use_id);
			}
		}
	}
	flush();
	return units;
}

function makeIdGenerator(priorLedger) {
	let max = 0;
	for (const unit of priorLedger) {
		const match = /^T(\d+)$/.exec(String(unit.id || ""));
		if (match) max = Math.max(max, Number(match[1]));
	}
	return () => `T${String(++max).padStart(4, "0")}`;
}

function collectNewCandidates(preTail, estimate, priorLedger) {
	if (!preTail.length) return [];
	let rawTokens = 0;
	let walkStart = preTail.length;
	for (let index = preTail.length - 1; index >= 0; index--) {
		rawTokens += estimateTokens(estimate, preTail[index]);
		walkStart = index;
		if (rawTokens >= MAX_RAW_WALK_TOKENS) break;
	}
	let alignedStart = walkStart;
	while (alignedStart < preTail.length && !isRealUserPrompt(preTail[alignedStart])) alignedStart++;
	if (alignedStart >= preTail.length) alignedStart = walkStart;
	const units = buildTurnUnits(preTail.slice(alignedStart));
	const kept = [];
	let manifestTokens = 0;
	for (let index = units.length - 1; index >= 0; index--) {
		const text = compressTurnText(units[index].body);
		const tokens = estimateTokens(estimate, text);
		kept.unshift({ text, tokens });
		manifestTokens += tokens;
		if (manifestTokens >= MAX_MANIFEST_TOKENS) break;
	}
	const nextId = makeIdGenerator(priorLedger);
	return kept.map((unit) => ({ id: nextId(), text: unit.text, tokens: unit.tokens }));
}

function alignmentRequest(coreObjective, activeBranch, priorLedger, newUnits) {
	const formatUnit = (unit, source) => `[TURN_UNIT: ${unit.id}] (source: ${source})\n${unit.text}`;
	const priorText = priorLedger.length ? priorLedger.map((unit) => formatUnit(unit, "prior")).join("\n\n") : "(none)";
	const newText = newUnits.length ? newUnits.map((unit) => formatUnit(unit, "new")).join("\n\n") : "(none)";
	return `CORE_OBJECTIVE:\n${coreObjective || "(none)"}\n\nACTIVE_BRANCH:\n${activeBranch || "(none)"}\n\nPRIOR_COMPACTION_LEDGER:\n${priorText}\n\nNEW_CANDIDATE_MANIFEST:\n${newText}`;
}

function parseAlignment(text, priorLedger, newUnits) {
	let raw = String(text || "").trim();
	raw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!Array.isArray(parsed)) return null;
	const priorById = new Map(priorLedger.map((unit) => [unit.id, unit]));
	const newById = new Map(newUnits.map((unit) => [unit.id, unit]));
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
		const unit = source === "prior" ? priorById.get(id) : newById.get(id);
		if (!unit) return null;
		const key = `${source}:${id}`;
		if (seen.has(key)) return null;
		seen.add(key);
		selected.push({ unit, source, category });
		if (selected.length >= MAX_SELECTED_ITEMS) break;
	}
	return selected;
}

function assembleLedger(ranked, priorLedger, newUnits, budget = MAX_LEDGER_TOKENS) {
	if (budget <= 0) return [];
	const chosen = [];
	let total = 0;
	for (const entry of ranked) {
		chosen.push(entry);
		total += Number(entry.unit.tokens) || 0;
		if (total >= budget) break;
	}
	const priorIndex = new Map(priorLedger.map((unit, index) => [unit.id, index]));
	const newIndex = new Map(newUnits.map((unit, index) => [unit.id, index]));
	const priorChosen = chosen
		.filter((entry) => entry.source === "prior")
		.sort((a, b) => (priorIndex.get(a.unit.id) ?? 0) - (priorIndex.get(b.unit.id) ?? 0));
	const newChosen = chosen
		.filter((entry) => entry.source === "new")
		.sort((a, b) => (newIndex.get(a.unit.id) ?? 0) - (newIndex.get(b.unit.id) ?? 0));
	return [...priorChosen, ...newChosen].map(({ unit, category }) => ({
		id: unit.id,
		text: unit.text,
		tokens: unit.tokens,
		category,
	}));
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