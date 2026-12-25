#!/usr/bin/env node
/**
 * tools/patch-cline-compaction.mjs — safely patch Cline's agentic compaction.
 *
 * Dry-run by default. `--apply` writes atomically with backups; `--baseline`
 * checks installed versions and anchors; `--target <file>` patches a specific
 * copy for offline tests. The basic strategy is never edited.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME_PATH = path.join(ROOT, 'tools', 'cline-compaction-runtime.mjs');
const SUMMARY_PROMPT_PATH = path.join(ROOT, 'generation', 'cline-compaction.md');
const TAGGER_PROMPT_PATH = path.join(ROOT, 'generation', 'cline-suffix-tagger.md');
const EXPECTED = { extension: '4.1.30', cli: '3.0.77', core: '0.2.3' };
const MARKER_START = '/* CLINE_LOCAL_COMPACTION_V1_START */';
const MARKER_END = '/* CLINE_LOCAL_COMPACTION_V1_END */';
// A response that stops at the output-token limit without a tool call must take the non-destructive
// recovery path (record the partial response, nudge for a shorter continuation) instead of
// overflow-recovery compaction, which replaces the whole transcript with the basic file list.
const MAX_TOKENS_GUARD = 'isRecoverableMaxTokensTurn(e){return e.finishReason!=="max-tokens"||this.maxTokensRecoveryAttempted||!this.config.prepareTurn||e.message.content.some(r=>r.type==="tool-call")?!1:!this.hasModelToolActivity(e.message)}';
const MAX_TOKENS_GUARD_PATCHED = 'isRecoverableMaxTokensTurn(e){return!1/*CLINE_GENTLE_MAX_TOKENS*/}';

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const APPLY = has('--apply');
const BASELINE = has('--baseline');
const JSON_OUT = has('--json');
const TARGETS = args.flatMap((arg, index) => arg === '--target' ? [args[index + 1]] : []).filter(Boolean);

const VARIANTS = {
	extension_4_1_28: {
		family: 'extension',
		version: '4.1.28',
		start: 'async function j5(n){',
		end: 'function xP(n,l){',
		contextOld: 'messages:P.messages,model:P.model,mode:x',
		contextNew: 'messages:P.messages,requestContext:{systemPrompt:P.systemPrompt,apiMessages:P.apiMessages,tools:P.tools,workspaceRoot:n.workspaceRoot??n.cwd,taskId:n.taskId},model:P.model,mode:x',
		contextNewOld: [
			'messages:P.messages,requestContext:{systemPrompt:P.systemPrompt,apiMessages:P.apiMessages,tools:P.tools,workspaceRoot:n.workspaceRoot??n.cwd},model:P.model,mode:x',
		],
		basicStart: 'function X5(n){',
		basicEnd: 'var Uv={',
		providerFactory: 'Nt',
		wrapperFn: 'j5',
		wrapperArg: 'n',
	},
	extension_4_1_30: {
		family: 'extension',
		version: '4.1.30',
		start: 'async function c6(l){',
		end: 'function mM(l,p){',
		contextOld: 'messages:P.messages,model:P.model,mode:x',
		contextNew: 'messages:P.messages,requestContext:{systemPrompt:P.systemPrompt,apiMessages:P.apiMessages,tools:P.tools,workspaceRoot:l.workspaceRoot??l.cwd,taskId:l.taskId},model:P.model,mode:x',
		contextNewOld: [
			'messages:P.messages,requestContext:{systemPrompt:P.systemPrompt,apiMessages:P.apiMessages,tools:P.tools,workspaceRoot:l.workspaceRoot??l.cwd},model:P.model,mode:x',
			'messages:P.messages,requestContext:{systemPrompt:P.systemPrompt,apiMessages:P.apiMessages,tools:P.tools,workspaceRoot:l.workspaceRoot??l.cwd,taskId:l.sessionId??P.conversationId},model:P.model,mode:x',
		],
		basicStart: 'function I6(l){',
		basicEnd: 'var HI={',
		providerFactory: 'Nt',
		wrapperFn: 'c6',
		wrapperArg: 'l',
	},

	extension_4_1_30_host: {
		family: 'extension',
		version: '4.1.30',
		start: 'async function Pbp(t){',
		end: 'function R3o(t,e){',
		contextOld: 'messages:u.messages,model:u.model,mode:c,abortSignal:u.abortSignal',
		contextNew: 'messages:u.messages,requestContext:{systemPrompt:u.systemPrompt,apiMessages:u.apiMessages,tools:u.tools,workspaceRoot:t.workspaceRoot??t.cwd,taskId:t.taskId},model:u.model,mode:c,abortSignal:u.abortSignal',
		contextNewOld: [
			'messages:u.messages,requestContext:{systemPrompt:u.systemPrompt,apiMessages:u.apiMessages,tools:u.tools,workspaceRoot:t.workspaceRoot??t.cwd},model:u.model,mode:c,abortSignal:u.abortSignal',
			'messages:u.messages,requestContext:{systemPrompt:u.systemPrompt,apiMessages:u.apiMessages,tools:u.tools,workspaceRoot:t.workspaceRoot??t.cwd,taskId:t.sessionId??u.conversationId},model:u.model,mode:c,abortSignal:u.abortSignal',
		],
		basicStart: 'function Hbp(t){',
		basicEnd: 'function P3o(t,e){',
		providerFactory: 'nVe',
		wrapperFn: 'Pbp',
		wrapperArg: 't',
	},
	extension_4_1_30_hub_entry: {
		family: 'extension',
		version: '4.1.30',
		start: 'async function AO(a){',
		end: 'function Av(a,l){',
		contextOld: 'messages:C.messages,model:C.model,mode:x,abortSignal:C.abortSignal',
		contextNew: 'messages:C.messages,requestContext:{systemPrompt:C.systemPrompt,apiMessages:C.apiMessages,tools:C.tools,workspaceRoot:a.workspaceRoot??a.cwd,taskId:a.taskId},model:C.model,mode:x,abortSignal:C.abortSignal',
		contextNewOld: [
			'messages:C.messages,requestContext:{systemPrompt:C.systemPrompt,apiMessages:C.apiMessages,tools:C.tools,workspaceRoot:a.workspaceRoot??a.cwd},model:C.model,mode:x,abortSignal:C.abortSignal',
			'messages:C.messages,requestContext:{systemPrompt:C.systemPrompt,apiMessages:C.apiMessages,tools:C.tools,workspaceRoot:a.workspaceRoot??a.cwd,taskId:a.sessionId??C.conversationId},model:C.model,mode:x,abortSignal:C.abortSignal',
		],
		basicStart: 'function DO(a){',
		basicEnd: 'var jp={',
		providerFactory: 'Nt',
		wrapperFn: 'AO',
		wrapperArg: 'a',
	},
	extension_4_1_30_hub_index: {
		family: 'extension',
		version: '4.1.30',
		start: 'async function dL(a){',
		end: 'function Kv(a,l){',
		contextOld: 'messages:C.messages,model:C.model,mode:x,abortSignal:C.abortSignal',
		contextNew: 'messages:C.messages,requestContext:{systemPrompt:C.systemPrompt,apiMessages:C.apiMessages,tools:C.tools,workspaceRoot:a.workspaceRoot??a.cwd,taskId:a.taskId},model:C.model,mode:x,abortSignal:C.abortSignal',
		contextNewOld: [
			'messages:C.messages,requestContext:{systemPrompt:C.systemPrompt,apiMessages:C.apiMessages,tools:C.tools,workspaceRoot:a.workspaceRoot??a.cwd},model:C.model,mode:x,abortSignal:C.abortSignal',
			'messages:C.messages,requestContext:{systemPrompt:C.systemPrompt,apiMessages:C.apiMessages,tools:C.tools,workspaceRoot:a.workspaceRoot??a.cwd,taskId:a.sessionId??C.conversationId},model:C.model,mode:x,abortSignal:C.abortSignal',
		],
		basicStart: 'function wL(a){',
		basicEnd: 'var Vp={',
		providerFactory: 'Nt',
		wrapperFn: 'dL',
		wrapperArg: 'a',
	},
	cli: {
		family: 'cli',
		start: 'async function LM(e){',
		end: 'function NM(e,t){',
		contextOld: 'messages:d.messages,model:d.model,mode:c',
		contextNew: 'messages:d.messages,requestContext:{systemPrompt:d.systemPrompt,apiMessages:d.apiMessages,tools:d.tools,workspaceRoot:e.workspaceRoot??e.cwd,taskId:e.taskId},model:d.model,mode:c',
		contextNewOld: [
			'messages:d.messages,requestContext:{systemPrompt:d.systemPrompt,apiMessages:d.apiMessages,tools:d.tools,workspaceRoot:e.workspaceRoot??e.cwd},model:d.model,mode:c',
		],
		basicStart: 'function $M(e){',
		basicEnd: 'var Kb={',
		providerFactory: 'P4',
		wrapperFn: 'LM',
		wrapperArg: 'e',
	},
};

function readText(file) {
	return fs.readFileSync(file, 'utf8');
}

function readJson(file) {
	try {
		return JSON.parse(readText(file));
	} catch {
		return undefined;
	}
}

function walk(dir, out = []) {
	if (!fs.existsSync(dir)) return out;
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const file = path.join(dir, entry.name);
		if (entry.isDirectory()) walk(file, out);
		else if (entry.isFile() && file.endsWith('.js')) out.push(file);
	}
	return out;
}

function detectVariant(text) {
	const candidates = [
		['extension_4_1_28', text.includes(VARIANTS.extension_4_1_28.start) && text.includes('function Ih(n,l={})')],
		['extension_4_1_30', text.includes(VARIANTS.extension_4_1_30.start) && text.includes('function Oh(l,p={})')],
		['extension_4_1_30_host', text.includes(VARIANTS.extension_4_1_30_host.start) && text.includes('function Hbp(t){') && text.includes('function QLt(t,e={})')],
		['extension_4_1_30_hub_entry', text.includes(VARIANTS.extension_4_1_30_hub_entry.start) && text.includes('function DO(a){') && text.includes('function vS(a,l={})')],
		['extension_4_1_30_hub_index', text.includes(VARIANTS.extension_4_1_30_hub_index.start) && text.includes('function wL(a){') && text.includes('function VS(a,l={})')],
		['cli', text.includes(VARIANTS.cli.start) && text.includes('function am(e,t={})')],
	];
	const matched = candidates.filter(([, ok]) => ok).map(([name]) => name);
	return matched.length === 1 ? matched[0] : undefined;
}

function basicSegment(text, variant) {
	const spec = VARIANTS[variant];
	const start = text.indexOf(spec.basicStart);
	const end = text.indexOf(spec.basicEnd, start);
	if (start < 0 || end < 0) throw new Error(`${variant} basic anchors missing`);
	return text.slice(start, end);
}

function runtimeSource() {
	const source = readText(RUNTIME_PATH);
	const stripped = source.replace(/export\s*\{\s*__clineLocalCompaction\s*\};\s*$/, '');
	if (stripped === source) throw new Error('runtime export anchor missing');
	return stripped.trim();
}

function runtimeBlock(variant, summaryPrompt, taggerPrompt) {
	const spec = VARIANTS[variant];
	const wrapped = `const __clineLocalCompaction = (() => {\n${runtimeSource()}\nreturn __clineLocalCompaction;\n})();`;
	return `${MARKER_START}\n${wrapped}\nasync function ${spec.wrapperFn}(${spec.wrapperArg}){return __clineLocalCompaction(${spec.wrapperArg},{providerFactory:${spec.providerFactory},summaryPrompt:${JSON.stringify(summaryPrompt)},taggerPrompt:${JSON.stringify(taggerPrompt)}})}\n${MARKER_END}`;
}

function patchManualCompaction(text) {
	const manualQltOld = 'i=QLt({providerConfig:t.config.providerConfig,providerId:t.config.providerId,modelId:t.config.modelId,compaction:{...t.config.compaction,enabled:!0},logger:t.config.logger,telemetry:t.config.telemetry,sessionId:t.sessionId},{mode:"manual"});';
	const manualQltNew = 'i=QLt({providerConfig:t.config.providerConfig,providerId:t.config.providerId,modelId:t.config.modelId,compaction:{...t.config.compaction,enabled:!0},logger:t.config.logger,telemetry:t.config.telemetry,workspaceRoot:t.config.workspaceRoot??t.config.cwd,cwd:t.config.cwd,taskId:t.config.taskId,sessionId:t.sessionId},{mode:"manual"});';
	const manualCallOld = 'let d=await h_u({config:{providerConfig:s.providerConfig,providerId:s.providerId,modelId:s.modelId,knownModels:s.knownModels,compaction:s.compaction,logger:s.logger,telemetry:s.telemetry},sessionId:r,messages:i,emitStatusNotice:';
	const manualCallNew = 'let d=await h_u({config:{providerConfig:s.providerConfig,providerId:s.providerId,modelId:s.modelId,knownModels:s.knownModels,compaction:s.compaction,logger:s.logger,telemetry:s.telemetry,workspaceRoot:o,cwd:o,taskId:this.options.getDisplayedTaskId()??r},sessionId:r,messages:i,emitStatusNotice:';
	const apply = (source, oldValue, newValue, label) => {
		if (source.includes(newValue)) return source;
		const count = source.split(oldValue).length - 1;
		if (count !== 1) throw new Error(`${label} anchor count ${count}`);
		return source.replace(oldValue, newValue);
	};
	let next = apply(text, manualQltOld, manualQltNew, 'extension_4_1_30_host manual QLt config');
	next = apply(next, manualCallOld, manualCallNew, 'extension_4_1_30_host manual h_u config');
	const newClasses = [manualQltNew, manualCallNew].filter((value) => next.split(value).length - 1 !== 1);
	if (newClasses.length > 0) throw new Error('extension_4_1_30_host manual compaction anchors are ambiguous');
	return next;
}

function patchSource(text, variant, summaryPrompt, taggerPrompt) {
	const spec = VARIANTS[variant];
	const beforeBasic = basicSegment(text, variant);
	const startMarker = text.indexOf(MARKER_START);
	const endMarker = text.indexOf(MARKER_END);
	let blockStart;
	let blockEnd;
	if (startMarker >= 0 || endMarker >= 0) {
		if (startMarker < 0 || endMarker < startMarker) throw new Error(`${variant} patch markers are incomplete`);
		blockStart = startMarker;
		blockEnd = endMarker + MARKER_END.length;
	} else {
		const start = text.indexOf(spec.start);
		if (start < 0) throw new Error(`${variant} agentic anchor missing`);
		if (text.indexOf(spec.start, start + 1) >= 0) throw new Error(`${variant} agentic anchor is ambiguous`);
		const end = text.indexOf(spec.end, start);
		if (end < 0) throw new Error(`${variant} agentic end anchor missing`);
		blockStart = start;
		blockEnd = end;
	}
	let next = text.slice(0, blockStart) + runtimeBlock(variant, summaryPrompt, taggerPrompt) + text.slice(blockEnd);
	if (!next.includes('requestContext:{systemPrompt:')) {
		const count = next.split(spec.contextOld).length - 1;
		if (count !== 1) throw new Error(`${variant} context anchor count ${count}`);
		next = next.replace(spec.contextOld, spec.contextNew);
	} else if (!next.includes(spec.contextNew)) {
		const oldShapes = Array.isArray(spec.contextNewOld) ? spec.contextNewOld : [spec.contextNewOld].filter(Boolean);
		const oldShape = oldShapes.find((shape) => next.includes(shape));
		if (oldShape) {
			next = next.replace(oldShape, spec.contextNew);
		} else {
			throw new Error(`${variant} has an unknown requestContext shape`);
		}
	}
	if (variant === 'extension_4_1_30_host') {
		next = patchManualCompaction(next);
	}
	next = patchMaxTokensRecovery(next);
	if (variant === 'extension_4_1_30_host' && !next.includes(MAX_TOKENS_GUARD_PATCHED)) {
		throw new Error(`${variant} max-tokens recovery anchor missing`);
	}
	if (basicSegment(next, variant) !== beforeBasic) throw new Error(`${variant} basic strategy changed`);
	return next;
}

function patchMaxTokensRecovery(text) {
	if (text.includes(MAX_TOKENS_GUARD_PATCHED)) return text;
	const count = text.split(MAX_TOKENS_GUARD).length - 1;
	if (count === 0) return text;
	if (count > 1) throw new Error(`max-tokens recovery anchor count ${count}`);
	return text.replace(MAX_TOKENS_GUARD, MAX_TOKENS_GUARD_PATCHED);
}

function versionForExtension(dir) {
	const match = /saoudrizwan\.claude-dev-(\d+\.\d+\.\d+)/.exec(path.basename(dir));
	return match?.[1];
}

function cliVersions(clineDir) {
	const cli = readJson(path.join(clineDir, 'package.json'))?.version;
	const core = readJson(path.join(clineDir, 'node_modules', '@cline', 'core', 'package.json'))?.version;
	return { cli, core };
}

function addTarget(targets, file, version, coreVersion, explicit, source) {
	if (!fs.existsSync(file)) return;
	const text = readText(file);
	const variant = detectVariant(text);
	if (!variant) return;
	targets.push({ path: file, variant, version, coreVersion, explicit: Boolean(explicit), source });
}

function compareVersions(a, b) {
	const pa = String(a).split('.').map(Number);
	const pb = String(b).split('.').map(Number);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (diff) return diff;
	}
	return 0;
}

function discoverInstalled() {
	const targets = [];
	const extensionRoot = path.join(os.homedir(), '.vscode', 'extensions');
	if (fs.existsSync(extensionRoot)) {
		const dirs = fs.readdirSync(extensionRoot)
			.filter((name) => name.startsWith('saoudrizwan.claude-dev-'))
			.map((name) => {
				const dir = path.join(extensionRoot, name);
				return { dir, version: versionForExtension(dir) };
			})
			.filter((entry) => entry.version)
			.sort((a, b) => compareVersions(b.version, a.version));
		if (dirs.length > 0) {
			const latest = dirs[0];
			if (latest.version !== EXPECTED.extension) {
				throw new Error(`latest extension ${latest.version} != expected ${EXPECTED.extension}; review compaction anchors before patching`);
			}
			const before = targets.length;
			for (const file of walk(path.join(latest.dir, 'dist'))) addTarget(targets, file, latest.version, undefined, false);
			if (targets.length === before) {
				throw new Error(`no recognized compaction bundle found for latest extension ${latest.version}`);
			}
		}
	}
	const cliRoots = new Set([path.join(path.dirname(process.execPath), 'node_modules')]);
	if (process.env.APPDATA) cliRoots.add(path.join(process.env.APPDATA, 'npm', 'node_modules'));
	for (const root of cliRoots) {
		const clineDir = path.join(root, 'cline');
		if (!fs.existsSync(clineDir)) continue;
		const versions = cliVersions(clineDir);
		for (const file of walk(path.join(clineDir, 'dist'))) addTarget(targets, file, versions.cli, versions.core, false, 'cli');
		for (const file of walk(path.join(clineDir, 'node_modules', '@cline', 'core', 'dist'))) {
			addTarget(targets, file, versions.cli, versions.core, false, 'cli');
		}
	}
	const seen = new Set();
	return targets.filter((target) => {
		const key = path.resolve(target.path);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

function expandTargets(inputs) {
	const targets = [];
	for (const input of inputs) {
		if (!fs.existsSync(input)) throw new Error(`target not found: ${input}`);
		const stat = fs.statSync(input);
		const files = stat.isDirectory() ? walk(input) : [input];
		for (const file of files) {
			const text = readText(file);
			const variant = detectVariant(text);
			if (variant) targets.push({ path: file, variant, version: 'target', coreVersion: 'target', explicit: true });
		}
	}
	return targets;
}

function syntaxCheck(text) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cline-compaction-check-'));
	const file = path.join(dir, 'bundle.mjs');
	try {
		fs.writeFileSync(file, text, 'utf8');
		execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

function writeAtomic(file, text, backupLabel) {
	const dir = path.dirname(file);
	const temp = path.join(dir, `.${path.basename(file)}.${process.pid}.tmp`);
	fs.writeFileSync(temp, text, 'utf8');
	try {
		const backup = `${file}.bak-${backupLabel}-${Date.now()}`;
		fs.copyFileSync(file, backup);
		fs.renameSync(temp, file);
		return backup;
	} finally {
		if (fs.existsSync(temp)) fs.rmSync(temp, { force: true });
	}
}

function versionProblem(target) {
	if (target.explicit) return undefined;
	const family = VARIANTS[target.variant]?.family;
	if (target.source === 'cli') {
		// CLI bundles carry the CLI's version even when their variant anchors are extension-shaped.
		if (target.version !== EXPECTED.cli || target.coreVersion !== EXPECTED.core) {
			return `CLI ${target.version ?? 'unknown'} / core ${target.coreVersion ?? 'unknown'} != ${EXPECTED.cli} / ${EXPECTED.core}`;
		}
		return undefined;
	}
	if (family === 'extension' && target.version !== EXPECTED.extension) {
		return `extension ${target.version ?? 'unknown'} != ${EXPECTED.extension}`;
	}
	if (family === 'cli' && (target.version !== EXPECTED.cli || target.coreVersion !== EXPECTED.core)) {
		return `CLI ${target.version ?? 'unknown'} / core ${target.coreVersion ?? 'unknown'} != ${EXPECTED.cli} / ${EXPECTED.core}`;
	}
	return undefined;
}

function main() {
	const summaryPrompt = readText(SUMMARY_PROMPT_PATH);
	const taggerPrompt = readText(TAGGER_PROMPT_PATH);
	const targets = TARGETS.length ? expandTargets(TARGETS) : discoverInstalled();
	if (targets.length === 0) throw new Error('no Cline bundles found');
	const prepared = [];
	let failed = false;
	for (const target of targets) {
		const result = { path: target.path, variant: target.variant, version: target.version, coreVersion: target.coreVersion };
		try {
			const versionIssue = versionProblem(target);
			if (versionIssue) throw new Error(versionIssue);
			const before = readText(target.path);
			const variant = detectVariant(before);
			if (!variant) throw new Error('agentic anchors missing');
			const after = patchSource(before, variant, summaryPrompt, taggerPrompt);
			const changed = before !== after;
			if (changed) syntaxCheck(after);
			result.changed = changed;
			result.status = BASELINE ? 'baseline-ok' : changed ? (APPLY ? 'pending' : 'would-patch') : 'unchanged';
			prepared.push({ target, result, after, changed });
		} catch (error) {
			failed = true;
			result.status = 'error';
			result.error = error instanceof Error ? error.message : String(error);
			prepared.push({ target, result, changed: false });
		}
	}
	if (!failed && APPLY && !BASELINE) {
		for (const item of prepared) {
			if (!item.changed) continue;
			try {
				item.result.backup = writeAtomic(item.target.path, item.after, `${item.target.variant}-${item.target.version}`);
				item.result.status = 'patched';
			} catch (error) {
				failed = true;
				item.result.status = 'error';
				item.result.error = error instanceof Error ? error.message : String(error);
			}
		}
	}
	const results = prepared.map((item) => item.result);
	if (JSON_OUT) {
		console.log(JSON.stringify(results, null, 2));
	} else {
		for (const result of results) {
			console.log(`${result.status} ${result.variant} ${result.path}${result.error ? ` — ${result.error}` : ''}`);
		}
	}
	if (failed) process.exitCode = 1;
}

try {
	main();
} catch (error) {
	console.error(`patch-cline-compaction: ${error instanceof Error ? error.message : String(error)}`);
	process.exitCode = 1;
}