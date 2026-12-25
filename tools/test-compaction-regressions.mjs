import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { __clineLocalCompaction } from './cline-compaction-runtime.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cline-compaction-regression-'));
const providerFactory = (responder) => async () => ({
	async *createMessage(systemPrompt, messages, tools) {
		responder({ systemPrompt, messages, tools });
		yield { type: 'text', text: 'Investigate the compaction failure.\n<｜｜DSML｜｜ calls>\n<｜｜DSML｜｜ invoke name="read_files">x</｜｜DSML｜｜ invoke>' };
		yield { type: 'done', success: true };
	},
});

function workspaceWithState(taskId) {
	const root = fs.mkdtempSync(path.join(TMP, 'workspace-'));
	fs.mkdirSync(path.join(root, 'tools'), { recursive: true });
	fs.copyFileSync(path.join(ROOT, 'tools', 'write-summary.mjs'), path.join(root, 'tools', 'write-summary.mjs'));
	const stateDir = path.join(root, '.cline-summaries', taskId);
	fs.mkdirSync(stateDir, { recursive: true });
	const statePath = path.join(stateDir, 'state.json');
	fs.writeFileSync(statePath, JSON.stringify({ CORE_OBJECTIVE: '', ACTIVE_BRANCH: '', PRIOR_COMPACTION_LEDGER: [], PRIOR_CORE_OBJECTIVE: '' }));
	return { root, statePath };
}

let captured;
const taskId = 'conv_regression_task';
const { root, statePath } = workspaceWithState(taskId);
const longText = 'A'.repeat(1800);
const printedValue = 'B'.repeat(3000);
const messages = [
	{ role: 'user', content: [{ type: 'text', text: 'first request' }] },
	{ role: 'assistant', reasoning_content: 'R'.repeat(5000), content: [{ type: 'text', text: `${longText}\n<set_state key="VOICE">${printedValue}</set_state>\nVisible response.` }, { type: 'tool_use', id: 't1', name: 'run_commands', input: { commands: ['x'.repeat(5000)] } }] },
	{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] },
	{ role: 'assistant', content: [{ type: 'text', text: 'latest response' }] },
	{ role: 'user', content: [{ type: 'text', text: 'latest request' }] },
	{ role: 'user', content: [{ type: 'text', text: `<hook_context source="RunStart">\ntaskID: \`${taskId}\`\n</hook_context>` }], metadata: { displayRole: 'system' } },
];
const result = await __clineLocalCompaction({
	context: {
		messages,
		conversationId: '1797387270371_npsn2',
		requestContext: { systemPrompt: '', apiMessages: messages, tools: [], workspaceRoot: root },
		abortSignal: new AbortController().signal,
	},
	estimateMessageTokens: (message) => Math.ceil(JSON.stringify(message).length / 4),
	providerConfig: {},
	logger: { log: () => {} },
}, {
	providerFactory: providerFactory((call) => { captured = call; }),
	summaryPrompt: 'SUMMARIZE',
	taggerPrompt: 'TAG',
});

const summaryText = result.messages[0].content[0].text;
const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
assert(captured.systemPrompt.includes('context compaction summarizer'));
assert.equal(captured.tools.length, 0);
assert.equal(captured.messages.length, 1);
assert(summaryText.includes('Investigate the compaction failure.'));
assert(!summaryText.includes('DSML'));
assert(summaryText.length < 12000, `summary too large: ${summaryText.length}`);
assert.equal(state.ACTIVE_BRANCH, 'Investigate the compaction failure.');
assert(state.PRIOR_COMPACTION_LEDGER.length > 0);
assert(state.PRIOR_COMPACTION_LEDGER.some((unit) => unit.text.includes(longText)));
assert(state.PRIOR_COMPACTION_LEDGER.some((unit) => unit.text.includes('Visible response.')));
assert(state.PRIOR_COMPACTION_LEDGER.some((unit) => unit.text.includes('[STATE PRINT: VOICE]')));
assert(!state.PRIOR_COMPACTION_LEDGER.some((unit) => unit.text.includes(printedValue)));
assert(!state.PRIOR_COMPACTION_LEDGER[0].text.includes('x'.repeat(300)));

const trunc = workspaceWithState('conv_truncated');
let fallbackRequest = '';
const many = [];
for (let i = 0; i < 80; i++) many.push({ role: i % 2 ? 'assistant' : 'user', content: [{ type: 'text', text: `msg${i} ${'z'.repeat(4000)}` }] });
const truncatedMessages = [
	{ role: 'user', content: [{ type: 'text', text: 'go' }] },
	...many,
	{ role: 'user', content: [{ type: 'text', text: '<hook_context source="RunStart">\ntaskID: `conv_truncated`\n</hook_context>' }] },
	{ role: 'assistant', content: [{ type: 'text', text: 'done' }] },
];
await __clineLocalCompaction({
	context: {
		messages: truncatedMessages,
		conversationId: 'wrong-session-id',
		requestContext: { systemPrompt: '', apiMessages: truncatedMessages, tools: [], workspaceRoot: trunc.root },
		abortSignal: new AbortController().signal,
	},
	estimateMessageTokens: (message) => Math.ceil(JSON.stringify(message).length / 4),
	providerConfig: {},
	logger: { log: () => {} },
}, {
	providerFactory: providerFactory((call) => { fallbackRequest = call.messages[0].content[0].text; }),
	summaryPrompt: 'SUMMARIZE',
	taggerPrompt: 'TAG',
});
assert(fallbackRequest.includes('[Earlier transcript omitted]'));
assert(fallbackRequest.length < 122000, `fallback request too large: ${fallbackRequest.length}`);

const normal = workspaceWithState('conv_normal');
fs.writeFileSync(normal.statePath, JSON.stringify({
	CORE_OBJECTIVE: 'NORMAL CORE',
	ACTIVE_BRANCH: 'NORMAL ACTIVE BRANCH',
	PRIOR_COMPACTION_LEDGER: [],
	PRIOR_CORE_OBJECTIVE: '',
}));
const normalMessages = [
	{ role: 'user', content: [{ type: 'text', text: 'normal request' }] },
	{ role: 'assistant', content: [{ type: 'text', text: 'normal response' }] },
	{ role: 'user', content: [{ type: 'text', text: '<hook_context source="RunStart">\ntaskID: `conv_normal`\n</hook_context>' }] },
];
let normalProviderCalls = 0;
const normalResult = await __clineLocalCompaction({
	context: {
		messages: normalMessages,
		conversationId: 'session-id-must-not-be-used',
		requestContext: { systemPrompt: '', apiMessages: normalMessages, tools: [], workspaceRoot: normal.root },
		abortSignal: new AbortController().signal,
	},
	estimateMessageTokens: (message) => Math.ceil(JSON.stringify(message).length / 4),
	providerConfig: {},
	logger: { log: () => {} },
}, {
	providerFactory: async () => {
		normalProviderCalls += 1;
		throw new Error('normal summary path must not call the fallback summarizer');
	},
	summaryPrompt: 'SUMMARIZE',
	taggerPrompt: 'TAG',
});
const normalSummary = normalResult.messages[0].content[0].text;
assert.equal(normalProviderCalls, 0);
assert(normalSummary.includes('NORMAL CORE'));
assert(normalSummary.includes('NORMAL ACTIVE BRANCH'));
assert(!normalSummary.includes('Investigate the compaction failure.'));

// Max-tokens recovery: a truncated turn must fall through to the gentle nudge path, not compaction.
const { execFileSync } = await import('node:child_process');
const fixture = path.join(TMP, 'max-tokens-fixture.mjs');
const guardAnchor = 'isRecoverableMaxTokensTurn(e){return e.finishReason!=="max-tokens"||this.maxTokensRecoveryAttempted||!this.config.prepareTurn||e.message.content.some(r=>r.type==="tool-call")?!1:!this.hasModelToolActivity(e.message)}';
fs.writeFileSync(fixture, [
	'async function c6(l){}',
	'function mM(l,p){}',
	'function I6(l){}',
	'var HI={};',
	'function Oh(l,p={}){}',
	'var q={messages:P.messages,model:P.model,mode:x};',
	`var g='${guardAnchor}';`,
	'',
].join('\n'));
const patchScript = path.join(ROOT, 'tools', 'patch-cline-compaction.mjs');
const patchedRun = JSON.parse(execFileSync(process.execPath, [patchScript, '--target', fixture, '--apply', '--json'], { encoding: 'utf8' }));
assert.equal(patchedRun[0].status, 'patched');
const patchedText = fs.readFileSync(fixture, 'utf8');
assert(patchedText.includes('isRecoverableMaxTokensTurn(e){return!1/*CLINE_GENTLE_MAX_TOKENS*/}'));
assert(!patchedText.includes(guardAnchor));
const relisted = JSON.parse(execFileSync(process.execPath, [patchScript, '--target', fixture, '--json'], { encoding: 'utf8' }));
assert.equal(relisted[0].status, 'unchanged');

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`ok compaction regressions (summary ${summaryText.length} chars, ledger ${state.PRIOR_COMPACTION_LEDGER.length}, fallback ${fallbackRequest.length} chars, normal provider calls ${normalProviderCalls})`);
