/* Runtime injected into Cline's agentic compaction slot.
 *
 * The PostToolUse hook maintains a workspace-local summary file in-band. This
 * runtime consumes that summary, falls back to an exact-context summary call
 * when the file is missing or empty, and independently selects the raw suffix.
 * It never calls the agent runtime, so it cannot recursively trigger compaction.
 */

// Soft region-packing target, not a per-message limit. A typed user message
// stays with its first assistant/tool span even when the region exceeds it.
// Design note: further review/update of the compaction system may want to review the region granularity and boundary conditions.
const REGION_TOKEN_TARGET = 4000;
const CANDIDATE_WINDOW_TOKENS = 100000;
const SUFFIX_MAX_TOKENS = 100000;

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
	const workspaceRoot = typeof rc.workspaceRoot === "string" ? rc.workspaceRoot : "";
	const taskId = typeof n.context.conversationId === "string" && n.context.conversationId.trim() ? n.context.conversationId.trim() : "unknown-task";
	const safeTaskId = taskId.replace(/[^A-Za-z0-9._-]/g, "_");
	const summaryPath = process.env.CLINE_LOCAL_SUMMARY_PATH || (workspaceRoot ? workspaceRoot.replace(/[\\/]+$/, "") + "/.cline-summaries/" + safeTaskId + ".md" : ".cline-summaries/" + safeTaskId + ".md");
	const fs = await import("node:fs/promises");
	let summary = "";
	try {
		summary = (await fs.readFile(summaryPath, "utf8")).trim();
	} catch {}
	if (summary) summary = summary.replace(/^Context summary:\s*/i, "").trim();
	if (!summary) {
		summary = await fallbackSummary(n, deps, rc);
		if (!summary) throw compactionFailed();
	}

	const source = msgs.filter((m) => m?.metadata?.kind !== "compaction_summary");
	if (source.length === 0) throw compactionFailed();
	const regions = buildRegions(source, estimate);
	if (regions.length === 0) throw compactionFailed();
	const protectedIndex = findProtectedRegion(source, regions);
	const candidateStart = findWindowStart(regions, protectedIndex, CANDIDATE_WINDOW_TOKENS);
	const candidate = regions.slice(candidateStart);

	const provider = resolveProvider(n);
	const request = taggerRequest(summary, candidate);
	const tag = await callModel(
		deps.providerFactory,
		provider,
		deps.taggerPrompt,
		[{ role: "user", content: [{ type: "text", text: request }] }],
		[],
		n.context.abortSignal,
	);
	if (!tag || tag.failed || tag.usedTools || tag.incompleteReason) throw compactionFailed();
	const selected = parseTags(tag.text, candidate);
	if (!selected) throw compactionFailed();
	const protectedRegion = protectedIndex >= 0 ? regions[protectedIndex] : null;
	const capped = capSuffixRegions(selected, protectedRegion);
	capped.sort((a, b) => a.start - b.start);
	const suffix = [];
	for (const region of capped) suffix.push(...region.messages);

	const fileOps = computeFileOps(msgs);
	const tokensBefore = msgs.reduce((sum, message) => sum + (Number(estimate(message)) || 0), 0);
	const userRunSpan = msgs.reduce((count, message) => count + (isTypedUser(message) ? 1 : 0), 0);
	const summaryMessage = {
		role: "user",
		content: [{ type: "text", text: `Context summary:\n\n${summary}` }],
		metadata: {
			kind: "compaction_summary",
			displayRole: "system",
			userRunSpan,
			summary,
			details: fileOps,
			tokensBefore,
			generatedAt: Date.now(),
		},
	};
	return {
		messages: [summaryMessage, ...suffix],
		budget: {
			policyIntent: "agentic_summary",
			actionCount: capped.length,
			warningCount: 0,
			liveTailHandling: "included_verbatim",
		},
	};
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

function buildRegions(msgs, estimate) {
	const parent = msgs.map((_, index) => index);
	const find = (index) => {
		while (parent[index] !== index) {
			parent[index] = parent[parent[index]];
			index = parent[index];
		}
		return index;
	};
	const union = (a, b) => {
		a = find(a);
		b = find(b);
		if (a !== b) parent[b] = a;
	};
	const owners = new Map();
	msgs.forEach((message, index) => {
		if (!Array.isArray(message.content)) return;
		for (const part of message.content) {
			const id = part.type === "tool_use" ? part.id : part.type === "tool_result" ? part.tool_use_id : null;
			if (!id) continue;
			if (owners.has(id)) union(index, owners.get(id));
			else owners.set(id, index);
		}
	});

	const spansByRoot = new Map();
	msgs.forEach((_, index) => {
		const root = find(index);
		const span = spansByRoot.get(root);
		if (span) {
			span.start = Math.min(span.start, index);
			span.end = Math.max(span.end, index);
		} else {
			spansByRoot.set(root, { start: index, end: index });
		}
	});
	const spans = [...spansByRoot.values()].sort((a, b) => a.start - b.start);
	const atomic = [];
	for (const span of spans) {
		const last = atomic[atomic.length - 1];
		if (last && span.start <= last.end) last.end = Math.max(last.end, span.end);
		else atomic.push({ ...span });
	}

	const regions = [];
	let current = null;
	for (const span of atomic) {
		const spanMessages = msgs.slice(span.start, span.end + 1);
		const tokens = spanMessages.reduce((sum, message) => sum + (Number(estimate(message)) || 0), 0);
		const startsUserTurn = spanMessages.some(isTypedUser);
		const spanIsUserOnly = spanMessages.every(isTypedUser);
		if (current && (startsUserTurn || (current.tokens + tokens > REGION_TOKEN_TARGET && !current.onlyUser))) {
			regions.push(current);
			current = null;
		}
		if (!current) current = { start: span.start, end: span.end, tokens: 0, messages: [], onlyUser: spanIsUserOnly };
		else current.onlyUser = current.onlyUser && spanIsUserOnly;
		current.end = span.end;
		current.tokens += tokens;
		current.messages.push(...spanMessages);
	}
	if (current) regions.push(current);
	return regions;
}

function isTypedUser(message) {
	if (!message || message.role !== "user") return false;
	if (message.metadata?.kind === "compaction_summary") return false;
	if (message.metadata?.userRunSpan === 0) return false;
	if (Array.isArray(message.content) && message.content.length > 0 && message.content.every((part) => part.type === "tool_result")) return false;
	return true;
}

function findProtectedRegion(msgs, regions) {
	let latestUser = -1;
	for (let i = msgs.length - 1; i >= 0; i--) {
		if (isTypedUser(msgs[i])) {
			latestUser = i;
			break;
		}
	}
	if (latestUser < 0) return -1;
	return regions.findIndex((region) => latestUser >= region.start && latestUser <= region.end);
}

function findWindowStart(regions, protectedIndex, target) {
	let total = 0;
	let start = regions.length - 1;
	for (let i = regions.length - 1; i >= 0; i--) {
		const next = total + regions[i].tokens;
		if (total > 0 && next > target) break;
		total = next;
		start = i;
		if (total >= target) break;
	}
	if (protectedIndex >= 0 && protectedIndex < start) start = protectedIndex;
	return start;
}

function capSuffixRegions(selected, protectedRegion) {
	const kept = [];
	let total = 0;
	if (protectedRegion) {
		kept.push(protectedRegion);
		total = protectedRegion.tokens;
	}
	if (total < SUFFIX_MAX_TOKENS) {
		for (const region of selected) {
			if (region === protectedRegion) continue;
			kept.push(region);
			total += region.tokens;
			if (total >= SUFFIX_MAX_TOKENS) break;
		}
	}
	return kept;
}

function taggerRequest(summary, regions) {
	const blocks = regions.map((region, index) => {
		const id = `R${String(index + 1).padStart(3, "0")}`;
		const body = region.messages.map((message) => JSON.stringify({ role: message.role, content: message.content })).join("\n");
		return `${id} (estimated tokens: ${region.tokens})\n${body}`;
	});
	return `Draft summary:\n${summary}\n\nCandidate regions (oldest to newest):\n\n${blocks.join("\n\n")}`;
}

function parseTags(text, candidate) {
	const lines = text.trim().split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
	if (lines.length === 1 && lines[0] === "KEEP NONE") return [];
	if (lines.length === 0) return null;
	const selected = [];
	const seen = new Set();
	for (const line of lines) {
		const match = /^KEEP R(\d{3,})$/.exec(line);
		if (!match) return null;
		const index = Number(match[1]) - 1;
		if (index < 0 || index >= candidate.length || seen.has(index)) return null;
		seen.add(index);
		selected.push(candidate[index]);
	}
	return selected;
}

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
				if (part.name === "read_files") paths.forEach((path) => add(readFiles, path));
				else if (part.name === "editor" || part.name === "apply_patch") paths.forEach((path) => add(modifiedFiles, path));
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