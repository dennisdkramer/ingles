#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const ledgerMode = args.includes('--ledger');
const target = args.find((arg) => arg !== '--ledger');
if (!target) {
	console.error('usage: node tools/write-summary.mjs [--ledger] <state-or-summary-path>');
	process.exit(1);
}

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const text = Buffer.concat(chunks).toString('utf8').trim();
if (!text) {
	console.error('refusing to write an empty summary');
	process.exit(1);
}

const destination = path.resolve(target);
fs.mkdirSync(path.dirname(destination), { recursive: true });

function readStore(file) {
	try {
		const raw = fs.readFileSync(file, 'utf8').trim();
		if (!raw) return {};
		const data = JSON.parse(raw);
		return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
	} catch (error) {
		if (error?.code === 'ENOENT') return {};
		throw error;
	}
}

function writeAtomic(file, value) {
	const temp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
	fs.writeFileSync(temp, value, 'utf8');
	try {
		fs.renameSync(temp, file);
	} finally {
		if (fs.existsSync(temp)) fs.rmSync(temp, { force: true });
	}
}

if (!ledgerMode && !destination.endsWith('.json')) {
	writeAtomic(destination, text);
	console.log(`wrote ${destination} (${Buffer.byteLength(text, 'utf8')} bytes)`);
	process.exit(0);
}

const store = readStore(destination);
if (ledgerMode) {
	let ledger;
	try {
		ledger = JSON.parse(text);
	} catch (error) {
		console.error(`refusing invalid ledger JSON: ${error.message}`);
		process.exit(1);
	}
	if (!Array.isArray(ledger)) {
		console.error('refusing ledger update: expected a JSON array');
		process.exit(1);
	}
	store.PRIOR_COMPACTION_LEDGER = ledger;
	store.PRIOR_CORE_OBJECTIVE = typeof store.CORE_OBJECTIVE === "string" ? store.CORE_OBJECTIVE : "";
} else {
	const coreMatch = /<core_objective(?:\s[^>]*)?>([\s\S]*?)<\/core_objective>/i.exec(text);
	const activeMatch = /<active_branch(?:\s[^>]*)?>([\s\S]*?)<\/active_branch>/i.exec(text);
	if (!coreMatch || !activeMatch) {
		console.error('refusing summary write: output must contain <core_objective> and <active_branch> sections');
		process.exit(1);
	}
	const coreValue = coreMatch[1].trim();
	const activeValue = activeMatch[1].trim();
	if (coreValue && coreValue.toUpperCase() !== 'UNCHANGED') store.CORE_OBJECTIVE = coreValue;
	else if (typeof store.CORE_OBJECTIVE !== 'string') store.CORE_OBJECTIVE = '';
	store.ACTIVE_BRANCH = activeValue;
	if (!Array.isArray(store.PRIOR_COMPACTION_LEDGER)) store.PRIOR_COMPACTION_LEDGER = [];
	if (typeof store.PRIOR_CORE_OBJECTIVE !== "string") store.PRIOR_CORE_OBJECTIVE = "";
}

const output = `${JSON.stringify(store, null, 2)}\n`;
writeAtomic(destination, output);
console.log(`wrote ${destination} (${Buffer.byteLength(output, 'utf8')} bytes)`);