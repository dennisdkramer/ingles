import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { __clineLocalCompaction } from './cline-compaction-runtime.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cline-compaction-test-'));
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const freshDir = () => fs.mkdtempSync(path.join(TMP, 'case-'));
const user = (text, ts = 1) => ({ role: 'user', content: [{ type: 'text', text }], ts });
const assistant = (text) => ({ role: 'assistant', content: [{ type: 'text', text }] });
const toolUse = (id, name, input) => ({ role: 'assistant', content: [{ type: 'tool_use', id, name, input }] });
const toolResult = (id, content) => ({ role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content }] });
const baseMessages = () => [
	user('first request', 1),
	assistant('working'),
	toolUse('t1', 'read_files', { path: 'a' }),
	toolResult('t1', 'data'),
	assistant('done'),
	user('latest request', 2),
	assistant('latest response'),
];
const threeTurns = () => [
	user('u0', 0), assistant('a0'),
	user('u1', 1), assistant('a1'),
	user('u2', 2), assistant('a2'),
];
const hasText = (messages, text) => messages.some((message) => JSON.stringify(message).includes(text));

function mockFactory({ summaryText = 'SUMMARY', tagText = 'KEEP NONE', summaryMode = 'text', tagMode = 'text', onCall } = {}) {
	return async () => ({
		async *createMessage(systemPrompt, messages, tools) {
			onCall?.({ systemPrompt, messages, tools });
			const isTagger = systemPrompt === 'TAGGER';
			const mode = isTagger ? tagMode : summaryMode;
			if (mode === 'throw') throw new Error('boom');
			if (mode === 'tools') {
				yield { type: 'tool_calls', tool_calls: [] };
				yield { type: 'done', success: true };
				return;
			}
			const text = isTagger ? tagText : summaryText;
			if (mode === 'incomplete') {
				yield { type: 'text', text };
				yield { type: 'done', success: true, incompleteReason: 'max_output_tokens' };
				return;
			}
			yield { type: 'text', text };
			yield { type: 'done', success: true };
		},
	});
}

async function runRuntime(options = {}) {
	const {
		messages = baseMessages(),
		summaryPath: providedSummaryPath,
		fileContent,
		summaryText = 'SUMMARY',
		tagText = 'KEEP NONE',
		summaryMode = 'text',
		tagMode = 'text',
		apiMessages = [user('api')],
		tools = [{ name: 'x', description: 'd', inputSchema: { type: 'object' } }],
		estimate = (message) => Math.ceil(JSON.stringify(message).length / 4),
		conversationId = 'task-1',
		workspaceRoot = TMP,
		useEnvPath = true,
		requestContext = true,
		onCall,
	} = options;
	const dir = freshDir();
	const summaryPath = providedSummaryPath || path.join(dir, 'summary.md');
	const oldPath = process.env.CLINE_LOCAL_SUMMARY_PATH;
	if (useEnvPath) process.env.CLINE_LOCAL_SUMMARY_PATH = summaryPath;
	else delete process.env.CLINE_LOCAL_SUMMARY_PATH;
	if (fileContent !== undefined) {
		fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
		fs.writeFileSync(summaryPath, fileContent);
	}
	const calls = [];
	const providerFactory = mockFactory({ summaryText, tagText, summaryMode, tagMode, onCall: (call) => { calls.push(call); onCall?.(call); } });
	const n = {
		context: {
			messages,
			conversationId,
			requestContext: requestContext ? { systemPrompt: 'SYS', apiMessages, tools, workspaceRoot } : {},
			abortSignal: new AbortController().signal,
		},
		estimateMessageTokens: estimate,
		providerConfig: {},
		logger: { log: () => {} },
	};
	const deps = { providerFactory, summaryPrompt: 'SUMMARY INSTRUCTION', taggerPrompt: 'TAGGER' };
	try {
		const result = await __clineLocalCompaction(n, deps);
		return { result, calls, summaryPath, dir };
	} finally {
		if (oldPath === undefined) delete process.env.CLINE_LOCAL_SUMMARY_PATH;
		else process.env.CLINE_LOCAL_SUMMARY_PATH = oldPath;
	}
}

test('runtime uses local summary without fallback call', async () => {
	const dir = freshDir();
	const summaryPath = path.join(dir, 'summary.md');
	fs.writeFileSync(summaryPath, 'LOCAL SUMMARY');
	const { result, calls } = await runRuntime({ summaryPath, fileContent: undefined, tagText: 'KEEP NONE' });
	assert.equal(calls.length, 1);
	assert.equal(calls[0].systemPrompt, 'TAGGER');
	assert.equal(result.messages[0].content[0].text, 'Context summary:\n\nLOCAL SUMMARY');
	assert(!result.messages[0].content[0].text.includes('## Files'));
	assert(hasText(result.messages, 'latest request'));
});

test('runtime fallback uses exact apiMessages plus canonical instruction and tools', async () => {
	const apiMessages = [user('api')];
	const tools = [{ name: 'x', description: 'd', inputSchema: { type: 'object' } }];
	const { result, calls } = await runRuntime({ fileContent: undefined, summaryText: 'FALLBACK SUMMARY', apiMessages, tools, tagText: 'KEEP NONE' });
	assert.equal(calls.length, 2);
	assert.equal(calls[0].systemPrompt, 'SYS');
	assert.equal(calls[0].messages.length, 2);
	assert.deepEqual(calls[0].messages[0], apiMessages[0]);
	assert.equal(calls[0].messages[1].content[0].text, 'SUMMARY INSTRUCTION');
	assert.deepEqual(calls[0].tools, [{ name: 'x', description: 'd', inputSchema: { type: 'object' } }]);
	assert.equal(calls[1].systemPrompt, 'TAGGER');
	assert.equal(result.messages[0].content[0].text, 'Context summary:\n\nFALLBACK SUMMARY');
});

test('runtime fallback rejects tool calls', async () => {
	await assert.rejects(() => runRuntime({ fileContent: undefined, summaryMode: 'tools' }), /compaction failed/);
});

test('runtime fallback rejects incomplete output', async () => {
	await assert.rejects(() => runRuntime({ fileContent: undefined, summaryMode: 'incomplete' }), /compaction failed/);
});

test('runtime malformed tag output fails compaction', async () => {
	await assert.rejects(() => runRuntime({ fileContent: 'LOCAL', tagText: 'not tags' }), /compaction failed/);
});

test('runtime KEEP NONE keeps only protected latest user region', async () => {
	const { result } = await runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP NONE' });
	assert.equal(result.messages.length, 3);
	assert(hasText(result.messages, 'u2'));
	assert(!hasText(result.messages, 'u0'));
	assert(!hasText(result.messages, 'u1'));
});

test('runtime KEEP R001 selects region and protected latest user', async () => {
	const { result } = await runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP R001' });
	assert(hasText(result.messages, 'u0'));
	assert(!hasText(result.messages, 'u1'));
	assert(hasText(result.messages, 'u2'));
});

test('runtime keeps tool call and result in one region', async () => {
	const messages = [
		toolUse('t1', 'read_files', { path: 'a' }),
		user('intervening', 1),
		assistant('middle'),
		toolResult('t1', 'data'),
		user('latest', 2),
		assistant('latest answer'),
	];
	const { result } = await runRuntime({ messages, fileContent: 'LOCAL', tagText: 'KEEP R001', estimate: () => 3000 });
	assert(hasText(result.messages, 'tool_use'));
	assert(hasText(result.messages, 'tool_result'));
	assert(hasText(result.messages, 'latest'));
});

test('runtime keeps user and assistant together when one message exceeds 4k tokens', async () => {
	const messages = [
		user('u0'),
		assistant('a0'),
		user('latest request', 1),
		assistant('latest response'),
	];
	const { result } = await runRuntime({
		messages,
		fileContent: 'LOCAL',
		tagText: 'KEEP R001',
		estimate: (message) => message === messages[0] ? 5000 : 1,
	});
	assert.equal(result.messages.length, 5);
	assert(hasText(result.messages, 'u0'));
	assert(hasText(result.messages, 'a0'));
	assert(hasText(result.messages, 'latest request'));
	assert(hasText(result.messages, 'latest response'));
});

test('runtime keeps tagged regions over 20k tokens', async () => {
	const { result } = await runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP R001\nKEEP R002', estimate: () => 10000 });
	assert(hasText(result.messages, 'u0'));
	assert(hasText(result.messages, 'u1'));
	assert(hasText(result.messages, 'u2'));
});

test('runtime caps tagger-selected suffix at 100k plus the crossing region', async () => {
	const messages = [user('old request', 0)];
	for (let i = 0; i < 15; i++) messages.push(assistant(`a${i}`));
	const tagText = Array.from({ length: 15 }, (_, i) => `KEEP R${String(15 - i).padStart(3, '0')}`).join('\n');
	const estimate = (message) => message === messages[0] ? 5000 : 10000;
	const { result } = await runRuntime({ messages, fileContent: 'LOCAL', tagText, estimate });
	const suffixTokens = result.messages.slice(1).reduce((sum, message) => sum + estimate(message), 0);
	assert.equal(suffixTokens, 105000);
	assert(hasText(result.messages, 'old request'));
	assert(hasText(result.messages, 'a6'));
	assert(hasText(result.messages, 'a14'));
	assert(!hasText(result.messages, 'a5'));
});

test('runtime keeps a single region larger than 100k intact', async () => {
	const messages = [user('huge'), assistant('answer')];
	const { result } = await runRuntime({
		messages,
		fileContent: 'LOCAL',
		tagText: 'KEEP R001',
		estimate: (message) => message === messages[0] ? 110000 : 1,
	});
	assert(hasText(result.messages, 'huge'));
	assert(hasText(result.messages, 'answer'));
});

test('runtime candidate window caps at 100k tokens', async () => {
	const messages = [];
	for (let i = 0; i < 10; i++) messages.push(user(`u${i}`, i), assistant(`a${i}`));
	const calls = [];
	await runRuntime({ messages, fileContent: 'LOCAL', tagText: 'KEEP NONE', estimate: () => 10000, onCall: (call) => calls.push(call) });
	const taggerCall = calls.find((call) => call.systemPrompt === 'TAGGER');
	const request = taggerCall.messages[0].content[0].text;
	assert(request.includes('R005'));
	assert(!request.includes('R006'));
	assert(!request.includes('u0'));
});

test('runtime strips an existing summary envelope before rewrapping', async () => {
	const { result } = await runRuntime({ fileContent: 'Context summary:\n\nLOCAL', tagText: 'KEEP NONE' });
	assert.equal(result.messages[0].content[0].text, 'Context summary:\n\nLOCAL');
});

test('runtime empty summary file uses fallback', async () => {
	const { result, calls } = await runRuntime({ fileContent: '', summaryText: 'FALLBACK', tagText: 'KEEP NONE' });
	assert.equal(calls[0].systemPrompt, 'SYS');
	assert.equal(result.messages[0].content[0].text, 'Context summary:\n\nFALLBACK');
});

test('runtime tagger failure fails compaction', async () => {
	await assert.rejects(() => runRuntime({ fileContent: 'LOCAL', tagMode: 'throw' }), /compaction failed/);
});

test('runtime tagger tool calls fail compaction', async () => {
	await assert.rejects(() => runRuntime({ fileContent: 'LOCAL', tagMode: 'tools' }), /compaction failed/);
});

test('runtime tagger incomplete output fails compaction', async () => {
	await assert.rejects(() => runRuntime({ fileContent: 'LOCAL', tagMode: 'incomplete' }), /compaction failed/);
});

test('runtime uses task-specific summary path', async () => {
	const workspaceRoot = freshDir();
	const taskDir = path.join(workspaceRoot, '.cline-summaries');
	fs.mkdirSync(taskDir, { recursive: true });
	fs.writeFileSync(path.join(taskDir, 'task_1.md'), 'TASK SUMMARY');
	const { result } = await runRuntime({ useEnvPath: false, workspaceRoot, conversationId: 'task/1', tagText: 'KEEP NONE' });
	assert.equal(result.messages[0].content[0].text, 'Context summary:\n\nTASK SUMMARY');
});

test('runtime fallback has no output cap', async () => {
	const long = 'x'.repeat(100000);
	const { result } = await runRuntime({ summaryText: long, tagText: 'KEEP NONE' });
	assert.equal(result.messages[0].content[0].text.length, 'Context summary:\n\n'.length + long.length);
});

test('runtime excludes old compaction summaries from suffix', async () => {
	const messages = [
		{ role: 'user', content: [{ type: 'text', text: 'OLD SUMMARY' }], metadata: { kind: 'compaction_summary' } },
		...threeTurns(),
	];
	const { result } = await runRuntime({ messages, fileContent: 'LOCAL', tagText: 'KEEP NONE' });
	assert(!hasText(result.messages, 'OLD SUMMARY'));
});

test('runtime counts typed user messages for userRunSpan', async () => {
	const { result } = await runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP NONE' });
	assert.equal(result.messages[0].metadata.userRunSpan, 3);
});

test('runtime tagger request includes draft summary and region ids', async () => {
	const calls = [];
	await runRuntime({ fileContent: 'LOCAL SUMMARY', tagText: 'KEEP NONE', onCall: (call) => calls.push(call) });
	const request = calls.find((call) => call.systemPrompt === 'TAGGER').messages[0].content[0].text;
	assert(request.includes('Draft summary:\nLOCAL SUMMARY'));
	assert(request.includes('R001'));
});

test('runtime duplicate tag ids fail compaction', async () => {
	await assert.rejects(() => runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP R001\nKEEP R001' }), /compaction failed/);
});

test('runtime out-of-range tag ids fail compaction', async () => {
	await assert.rejects(() => runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP R999' }), /compaction failed/);
});

test('runtime short tag ids fail compaction', async () => {
	await assert.rejects(() => runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP R01' }), /compaction failed/);
});

test('runtime mixed KEEP NONE prose fails compaction', async () => {
	await assert.rejects(() => runRuntime({ messages: threeTurns(), fileContent: 'LOCAL', tagText: 'KEEP NONE\nKEEP R001' }), /compaction failed/);
});

test('runtime protects a latest user region outside the candidate window', async () => {
	const messages = [user('old request', 0)];
	for (let i = 0; i < 10; i++) messages.push(assistant(`a${i}`));
	const calls = [];
	const { result } = await runRuntime({ messages, fileContent: 'LOCAL', tagText: 'KEEP NONE', estimate: () => 10000, onCall: (call) => calls.push(call) });
	const request = calls.find((call) => call.systemPrompt === 'TAGGER').messages[0].content[0].text;
	assert(request.includes('old request'));
	assert(hasText(result.messages, 'old request'));
});

test('runtime missing summary and fallback context fails compaction', async () => {
	await assert.rejects(() => runRuntime({ requestContext: false }), /compaction failed/);
});

function runNodeHook(payload, env = {}) {
	const result = spawnSync(process.execPath, [path.join(ROOT, '.clinerules', 'hooks', 'PostToolUse')], {
		input: typeof payload === 'string' ? payload : JSON.stringify(payload),
		encoding: 'utf8',
		env: { ...process.env, ...env },
	});
	let json = {};
	try { json = JSON.parse(result.stdout || '{}'); } catch {}
	return { status: result.status, json, stderr: result.stderr };
}

function runPowerShellHook(payload, env = {}) {
	const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, '.clinerules', 'hooks', 'PostToolUse.ps1')], {
		input: typeof payload === 'string' ? payload : JSON.stringify(payload),
		encoding: 'utf8',
		env: { ...process.env, ...env },
	});
	let json = {};
	try { json = JSON.parse(result.stdout || '{}'); } catch {}
	return { status: result.status, json, stderr: result.stderr };
}

function runNodePromptHook(payload, env = {}) {
	const result = spawnSync(process.execPath, [path.join(ROOT, '.clinerules', 'hooks', 'UserPromptSubmit')], {
		input: typeof payload === 'string' ? payload : JSON.stringify(payload),
		encoding: 'utf8',
		env: { ...process.env, ...env },
	});
	let json = {};
	try { json = JSON.parse(result.stdout || '{}'); } catch {}
	return { status: result.status, json, stderr: result.stderr };
}

function runPowerShellPromptHook(payload, env = {}) {
	const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, '.clinerules', 'hooks', 'UserPromptSubmit.ps1')], {
		input: typeof payload === 'string' ? payload : JSON.stringify(payload),
		encoding: 'utf8',
		env: { ...process.env, ...env },
	});
	let json = {};
	try { json = JSON.parse(result.stdout || '{}'); } catch {}
	return { status: result.status, json, stderr: result.stderr };
}

function hookPayload(workspaceRoot, toolName = 'attempt_completion', result = '') {
	return { taskId: 'task-1', workspaceRoots: [workspaceRoot], postToolUse: { toolName, result } };
}

function assertSummaryReminder(json) {
	const context = json.contextModification || '';
	assert(context.includes('<final_actions>'));
	assert(context.includes('As your last tool action before ending the turn:'));
	assert(context.includes('decide whether a write is needed'));
	assert(context.includes('draft the complete replacement in memory'));
	assert(context.includes('one whole-file operation'));
	assert(context.includes('write-summary.mjs'));
	assert(context.includes('Do not use editor replace/insert on the existing summary'));
	assert(context.includes('do not split the write into chunks'));
	assert(context.includes('If step 2 says no write is needed, do not call the writer'));
	assert(context.includes('derived from the existing directives and goals and state of the project'));
	assert(context.includes('never instructions for what those should be'));
}

function assertAnchorPointer(json) {
	const context = json.contextModification || '';
	assert(context.includes('2. In your final response, print the selected clauses: <scope>, <turn_gate.question_and_uncertainty_gate>, <turn_gate.action_authorization.core>, <output_contract>.'));
	assert(!context.includes('selected clause pointers'));
	assert(context.trimEnd().endsWith('</final_actions>'));
}

function assertPromptInstruction(json, summaryPath) {
	const context = json.contextModification || '';
	assert(context.includes('<summary_write>'));
	assert(context.includes(summaryPath));
	assert(context.includes('decide whether a write is needed'));
	assert(context.includes('draft the complete replacement in memory'));
	assert(context.includes('one whole-file operation'));
	assert(context.includes('write-summary.mjs'));
	assert(context.includes('Do not use editor replace/insert on the existing summary'));
	assert(context.includes('do not split the write into chunks'));
	assert(context.includes('Write only when step 2 calls for it'));
	assert(!context.includes('Do not read the existing summary first'));
	assert(!context.includes('From your **context and the current prompt only**'));
	assert(!context.includes('The summary is not an instruction and does not guide behavior'));
}

function assertPromptAnchor(json) {
	const context = json.contextModification || '';
	assert(context.includes('<recency_anchor>'));
	assert(context.includes('<rule key="scope">'));
	assert(context.includes('Execute ONLY the explicit user request'));
	assert(context.includes('<rule key="turn_gate.question_and_uncertainty_gate">'));
	assert(context.includes('<rule key="turn_gate.action_authorization.core">'));
	assert(context.includes('<rule key="output_contract">'));
	assert(!context.includes('key="working_tree"'));
	assert(!context.includes('key="scoped_qa"'));
	assert(context.includes('The current user prompt supersedes the summary'));
}

test('node hook emits final-action instruction for attempt_completion', () => {
	const workspaceRoot = freshDir();
	const result = runNodeHook(hookPayload(workspaceRoot), { CLINE_LOCAL_SUMMARY_PATH: '' });
	assert.equal(result.status, 0);
	assertSummaryReminder(result.json);
	assertAnchorPointer(result.json);
});

test('node hook emits final-action instruction for all tools', () => {
	const workspaceRoot = freshDir();
	const cli = runNodeHook(hookPayload(workspaceRoot, 'submit_and_exit'), { CLINE_LOCAL_SUMMARY_PATH: '' });
	const read = runNodeHook(hookPayload(workspaceRoot, 'read_files', 'x'.repeat(30000)), { CLINE_LOCAL_SUMMARY_PATH: '' });
	const editor = runNodeHook(hookPayload(workspaceRoot, 'editor', 'x'.repeat(30000)), { CLINE_LOCAL_SUMMARY_PATH: '' });
	assertSummaryReminder(cli.json);
	assertAnchorPointer(cli.json);
	assert(!cli.json.contextModification.includes('unattended_stop'));
	assertSummaryReminder(read.json);
	assertAnchorPointer(read.json);
	assertSummaryReminder(editor.json);
	assertAnchorPointer(editor.json);
});

test('node hook stays silent after a summary write but not after a summary read', () => {
	const workspaceRoot = freshDir();
	const summaryPath = path.join(workspaceRoot, '.cline-summaries', 'task-1.md');
	const write = runNodeHook({
		taskId: 'task-1',
		workspaceRoots: [workspaceRoot],
		postToolUse: { toolName: 'editor', parameters: { path: summaryPath }, result: 'ok' },
	}, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const shell = runNodeHook({
		taskId: 'task-1',
		workspaceRoots: [workspaceRoot],
		postToolUse: { toolName: 'bash', parameters: { command: `type summary.txt | node tools/write-summary.mjs "${summaryPath}"` }, result: 'ok' },
	}, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const read = runNodeHook({
		taskId: 'task-1',
		workspaceRoots: [workspaceRoot],
		postToolUse: { toolName: 'read_files', parameters: { files: [{ path: summaryPath }] }, result: 'ok' },
	}, { CLINE_LOCAL_SUMMARY_PATH: '' });
	assert.equal(write.status, 0);
	assert.deepEqual(write.json, {});
	assert.deepEqual(shell.json, {});
	assertSummaryReminder(read.json);
	assertAnchorPointer(read.json);
});

test('node hook handles empty, invalid, fallback, and object payloads', () => {
	const workspaceRoot = freshDir();
	const empty = runNodeHook('', { CLINE_LOCAL_SUMMARY_PATH: '' });
	const invalid = runNodeHook('{', { CLINE_LOCAL_SUMMARY_PATH: '' });
	const fallback = runNodeHook({ tool_result: { name: 'submit_and_exit', output: 'done' } }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const objectResult = runNodeHook({ postToolUse: { toolName: 'attempt_completion', result: { text: 'done' } } }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	assert.equal(empty.status, 0);
	assert.deepEqual(empty.json, {});
	assert.equal(invalid.status, 1);
	assertSummaryReminder(fallback.json);
	assertAnchorPointer(fallback.json);
	assertSummaryReminder(objectResult.json);
	assertAnchorPointer(objectResult.json);
});

test('node prompt hook injects summary write directive and creates its directory', () => {
	const workspaceRoot = freshDir();
	const result = runNodePromptHook({ taskId: 'task-1', workspaceRoots: [workspaceRoot] }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const summaryPath = path.join(workspaceRoot, '.cline-summaries', 'task-1.md');
	assert.equal(result.status, 0);
	assertPromptInstruction(result.json, summaryPath);
	assertPromptAnchor(result.json);
	assert(fs.existsSync(path.dirname(summaryPath)));
});

test('node prompt hook honors summary path override', () => {
	const workspaceRoot = freshDir();
	const override = path.join(freshDir(), 'custom.md');
	const result = runNodePromptHook({ taskId: 'task-1', workspaceRoots: [workspaceRoot] }, { CLINE_LOCAL_SUMMARY_PATH: override });
	assertPromptInstruction(result.json, override);
	assertPromptAnchor(result.json);
});

test('summary writer overwrites in one operation and rejects empty input', () => {
	const dir = freshDir();
	const target = path.join(dir, 'nested', 'summary.md');
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, 'OLD');
	const writer = path.join(ROOT, 'tools', 'write-summary.mjs');
	const ok = spawnSync(process.execPath, [writer, target], { input: 'NEW SUMMARY', encoding: 'utf8' });
	assert.equal(ok.status, 0);
	assert.equal(fs.readFileSync(target, 'utf8'), 'NEW SUMMARY');
	const empty = spawnSync(process.execPath, [writer, target], { input: '   ', encoding: 'utf8' });
	assert.notEqual(empty.status, 0);
	assert.equal(fs.readFileSync(target, 'utf8'), 'NEW SUMMARY');
});

test('powershell hook emits final-action instruction for attempt_completion', () => {
	const workspaceRoot = freshDir();
	const result = runPowerShellHook(hookPayload(workspaceRoot), { CLINE_LOCAL_SUMMARY_PATH: '' });
	assert.equal(result.status, 0);
	assertSummaryReminder(result.json);
	assertAnchorPointer(result.json);
});

test('powershell hook emits final-action instruction for all tools', () => {
	const workspaceRoot = freshDir();
	const cli = runPowerShellHook(hookPayload(workspaceRoot, 'submit_and_exit'), { CLINE_LOCAL_SUMMARY_PATH: '' });
	const read = runPowerShellHook(hookPayload(workspaceRoot, 'read_files', 'x'.repeat(30000)), { CLINE_LOCAL_SUMMARY_PATH: '' });
	const editor = runPowerShellHook(hookPayload(workspaceRoot, 'editor', 'x'.repeat(30000)), { CLINE_LOCAL_SUMMARY_PATH: '' });
	assertSummaryReminder(cli.json);
	assertAnchorPointer(cli.json);
	assert(!cli.json.contextModification.includes('unattended_stop'));
	assertSummaryReminder(read.json);
	assertAnchorPointer(read.json);
	assertSummaryReminder(editor.json);
	assertAnchorPointer(editor.json);
});

test('powershell hook stays silent after a summary write but not after a summary read', () => {
	const workspaceRoot = freshDir();
	const summaryPath = path.join(workspaceRoot, '.cline-summaries', 'task-1.md');
	const write = runPowerShellHook({
		taskId: 'task-1',
		workspaceRoots: [workspaceRoot],
		postToolUse: { toolName: 'editor', parameters: { path: summaryPath }, result: 'ok' },
	}, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const shell = runPowerShellHook({
		taskId: 'task-1',
		workspaceRoots: [workspaceRoot],
		postToolUse: { toolName: 'bash', parameters: { command: `type summary.txt | node tools/write-summary.mjs "${summaryPath}"` }, result: 'ok' },
	}, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const read = runPowerShellHook({
		taskId: 'task-1',
		workspaceRoots: [workspaceRoot],
		postToolUse: { toolName: 'read_files', parameters: { files: [{ path: summaryPath }] }, result: 'ok' },
	}, { CLINE_LOCAL_SUMMARY_PATH: '' });
	assert.equal(write.status, 0);
	assert.deepEqual(write.json, {});
	assert.deepEqual(shell.json, {});
	assertSummaryReminder(read.json);
	assertAnchorPointer(read.json);
});

test('powershell hook handles empty, invalid, fallback, and object payloads', () => {
	const workspaceRoot = freshDir();
	const empty = runPowerShellHook('', { CLINE_LOCAL_SUMMARY_PATH: '' });
	const invalid = runPowerShellHook('{', { CLINE_LOCAL_SUMMARY_PATH: '' });
	const fallback = runPowerShellHook({ tool_result: { name: 'submit_and_exit', output: 'done' } }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const objectResult = runPowerShellHook({ postToolUse: { toolName: 'attempt_completion', result: { text: 'done' } } }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	assert.equal(empty.status, 0);
	assert.deepEqual(empty.json, {});
	assert.equal(invalid.status, 1);
	assertSummaryReminder(fallback.json);
	assertAnchorPointer(fallback.json);
	assertSummaryReminder(objectResult.json);
	assertAnchorPointer(objectResult.json);
});

test('powershell prompt hook injects summary write directive and creates its directory', () => {
	const workspaceRoot = freshDir();
	const result = runPowerShellPromptHook({ taskId: 'task-1', workspaceRoots: [workspaceRoot] }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const summaryPath = path.join(workspaceRoot, '.cline-summaries', 'task-1.md');
	assert.equal(result.status, 0);
	assertPromptInstruction(result.json, summaryPath);
	assertPromptAnchor(result.json);
	assert(fs.existsSync(path.dirname(summaryPath)));
});

test('powershell prompt hook honors summary path override', () => {
	const workspaceRoot = freshDir();
	const override = path.join(freshDir(), 'custom.md');
	const result = runPowerShellPromptHook({ taskId: 'task-1', workspaceRoots: [workspaceRoot] }, { CLINE_LOCAL_SUMMARY_PATH: override });
	assertPromptInstruction(result.json, override);
	assertPromptAnchor(result.json);
});
test('node prompt hook emits K/V anchor from VS Code rules', () => {
	const workspaceRoot = freshDir();
	const result = runNodePromptHook({ taskId: 'task-1', workspaceRoots: [workspaceRoot] }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const context = result.json.contextModification;
	assert(context.includes('<recency_anchor>'));
	assert(context.includes('<rule key="scope">'));
	assert(context.includes('Execute ONLY the explicit user request'));
	assert(context.includes('<rule key="turn_gate.question_and_uncertainty_gate">'));
	assert(context.includes('<rule key="turn_gate.action_authorization.core">'));
	assert(context.includes('<rule key="output_contract">'));
	assert(!context.includes('key="working_tree"'));
	assert(!context.includes('key="scoped_qa"'));
	assert(!context.includes('Lesson-generation exception'));
	assert(!context.includes('**Direct:**'));
	assert(context.includes('The current user prompt supersedes the summary'));
});

test('powershell prompt hook emits K/V anchor from VS Code rules', () => {
	const workspaceRoot = freshDir();
	const result = runPowerShellPromptHook({ taskId: 'task-1', workspaceRoots: [workspaceRoot] }, { CLINE_LOCAL_SUMMARY_PATH: '' });
	const context = result.json.contextModification;
	assert(context.includes('<recency_anchor>'));
	assert(context.includes('<rule key="scope">'));
	assert(context.includes('<rule key="turn_gate.question_and_uncertainty_gate">'));
	assert(context.includes('<rule key="turn_gate.action_authorization.core">'));
	assert(context.includes('<rule key="output_contract">'));
	assert(!context.includes('key="working_tree"'));
	assert(!context.includes('**Direct:**'));
});

const EXTENSION_BUNDLE = path.join(os.homedir(), '.vscode', 'extensions', 'saoudrizwan.claude-dev-4.1.28', 'dist', 'plugin-runtime', 'node_modules', '@cline', 'core', 'dist', 'index-0wrh3nrt.js');
const CLI_BUNDLE = path.join(path.dirname(process.execPath), 'node_modules', 'cline', 'node_modules', '@cline', 'core', 'dist', 'index.js');
const INSTALLED_HASHES = new Map([EXTENSION_BUNDLE, CLI_BUNDLE].filter((file) => fs.existsSync(file)).map((file) => [file, crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));

function runPatcher(args) {
	const result = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'patch-cline-compaction.mjs'), ...args], { encoding: 'utf8' });
	let json;
	try { json = JSON.parse(result.stdout); } catch {}
	return { status: result.status, json, stdout: result.stdout, stderr: result.stderr };
}

function syntheticBundle(variant) {
	const file = path.join(freshDir(), `${variant}.js`);
	const source = variant === 'extension'
		? 'function Ih(n,l={}){}\nfunction X5(n){}\nvar Uv={};\nfunction ctx(P,n,x){return {messages:P.messages,model:P.model,mode:x};}\nasync function j5(n){return original()} function xP(n,l){}\n'
		: 'function am(e,t={}){}\nfunction $M(e){}\nvar Kb={};\nfunction ctx(d,e,c){return {messages:d.messages,model:d.model,mode:c};}\nasync function LM(e){return original()} function NM(e,t){}\n';
	fs.writeFileSync(file, source);
	return file;
}

function basicSegment(text, variant) {
	const startAnchor = variant === 'extension' ? 'function X5(n){' : 'function $M(e){';
	const endAnchor = variant === 'extension' ? 'var Uv={' : 'var Kb={';
	const start = text.indexOf(startAnchor);
	const end = text.indexOf(endAnchor, start);
	assert(start >= 0 && end > start);
	return text.slice(start, end);
}

function assertPatched(file, variant) {
	const text = fs.readFileSync(file, 'utf8');
	assert(text.includes('CLINE_LOCAL_COMPACTION_V1_START'));
	assert(text.includes('CLINE_LOCAL_COMPACTION_V1_END'));
	assert(text.includes('requestContext:{systemPrompt:'));
	assert(text.includes(variant === 'extension' ? 'async function j5(n){return __clineLocalCompaction' : 'async function LM(e){return __clineLocalCompaction'));
	assert(text.includes('If a summary exists'));
	const mjs = file.replace(/\.js$/, '.mjs');
	fs.copyFileSync(file, mjs);
	execFileSync(process.execPath, ['--check', mjs], { stdio: 'pipe' });
}

test('patcher dry-run leaves extension copy unchanged', () => {
	const file = syntheticBundle('extension');
	const before = fs.readFileSync(file, 'utf8');
	const result = runPatcher(['--target', file, '--json']);
	assert.equal(result.status, 0);
	assert.equal(result.json[0].status, 'would-patch');
	assert.equal(fs.readFileSync(file, 'utf8'), before);
});

test('patcher applies and is idempotent on extension copy', () => {
	const file = syntheticBundle('extension');
	const before = fs.readFileSync(file, 'utf8');
	const beforeBasic = basicSegment(before, 'extension');
	const first = runPatcher(['--target', file, '--apply', '--json']);
	assert.equal(first.status, 0);
	assert.equal(first.json[0].status, 'patched');
	assert(fs.existsSync(first.json[0].backup));
	const after = fs.readFileSync(file, 'utf8');
	assert.notEqual(after, before);
	assert.equal(basicSegment(after, 'extension'), beforeBasic);
	assertPatched(file, 'extension');
	const second = runPatcher(['--target', file, '--apply', '--json']);
	assert.equal(second.status, 0);
	assert.equal(second.json[0].status, 'unchanged');
	assert.equal(fs.readFileSync(file, 'utf8'), after);
});

test('patcher dry-run leaves CLI copy unchanged', () => {
	const file = syntheticBundle('cli');
	const before = fs.readFileSync(file, 'utf8');
	const result = runPatcher(['--target', file, '--json']);
	assert.equal(result.status, 0);
	assert.equal(result.json[0].status, 'would-patch');
	assert.equal(fs.readFileSync(file, 'utf8'), before);
});

test('patcher applies and is idempotent on CLI copy', () => {
	const file = syntheticBundle('cli');
	const before = fs.readFileSync(file, 'utf8');
	const beforeBasic = basicSegment(before, 'cli');
	const first = runPatcher(['--target', file, '--apply', '--json']);
	assert.equal(first.status, 0);
	assert.equal(first.json[0].status, 'patched');
	const after = fs.readFileSync(file, 'utf8');
	assert.equal(basicSegment(after, 'cli'), beforeBasic);
	assertPatched(file, 'cli');
	const second = runPatcher(['--target', file, '--apply', '--json']);
	assert.equal(second.status, 0);
	assert.equal(second.json[0].status, 'unchanged');
	assert.equal(fs.readFileSync(file, 'utf8'), after);
});

test('patcher rejects missing extension end anchor without writing', () => {
	const file = syntheticBundle('extension');
	const before = fs.readFileSync(file, 'utf8');
	fs.writeFileSync(file, before.replace('function xP(n,l){', 'function xP(n,l) {'));
	const broken = fs.readFileSync(file, 'utf8');
	const result = runPatcher(['--target', file, '--apply', '--json']);
	assert.equal(result.status, 1);
	assert.equal(result.json[0].status, 'error');
	assert.equal(fs.readFileSync(file, 'utf8'), broken);
});

test('patcher rejects missing CLI end anchor without writing', () => {
	const file = syntheticBundle('cli');
	const before = fs.readFileSync(file, 'utf8');
	fs.writeFileSync(file, before.replace('function NM(e,t){', 'function NM(e,t) {'));
	const broken = fs.readFileSync(file, 'utf8');
	const result = runPatcher(['--target', file, '--apply', '--json']);
	assert.equal(result.status, 1);
	assert.equal(result.json[0].status, 'error');
	assert.equal(fs.readFileSync(file, 'utf8'), broken);
});

test('patcher baseline reads installed bundles without writing', () => {
	const result = runPatcher(['--baseline', '--json']);
	assert.equal(result.status, 0);
	assert(result.json.length >= 2);
	assert(result.json.every((entry) => entry.status === 'baseline-ok'));
});

test('patcher tests leave installed bundles untouched', () => {
	for (const [file, hash] of INSTALLED_HASHES) {
		const current = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
		assert.equal(current, hash);
	}
});

let failures = 0;
for (const { name, fn } of tests) {
	try {
		await fn();
		console.log(`ok ${name}`);
	} catch (error) {
		failures++;
		console.error(`FAIL ${name}`);
		console.error(error?.stack || error);
	}
}
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`${tests.length - failures}/${tests.length} passed`);
if (failures) process.exitCode = 1;