#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2];
if (!target) {
	console.error('usage: node tools/write-summary.mjs <summary-path>');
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
fs.writeFileSync(destination, text, 'utf8');
console.log(`wrote ${destination} (${Buffer.byteLength(text, 'utf8')} bytes)`);