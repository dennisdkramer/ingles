#!/usr/bin/env node
/**
 * Print the canonical markup and decision notes for a registered element.
 *
 *   node generation/elements/element.mjs --list
 *   node generation/elements/element.mjs --id=timeline-sequence
 *   node generation/elements/element.mjs --id=tense-axis --tense=simple-past --sentence="I wrote it."
 *   node generation/elements/element.mjs --id=tense-axis --tense=present-perfect --sentence="I have lost my keys." --gloss-before="started" --gloss-now="result"
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const INDEX = path.join(HERE, 'index.json');
const argv = process.argv.slice(2);
const flag = name => argv.includes('--' + name);
const arg = (name, fallback = '') => {
  const prefix = '--' + name + '=';
  const hit = argv.find(value => value.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
};
const esc = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));
const fill = (text, token, value) => text.split('[[' + token + ']]').join(value);

function usage() {
  console.log('usage: node generation/elements/element.mjs --list');
  console.log('       node generation/elements/element.mjs --id=<id> [--json]');
  console.log('       node generation/elements/element.mjs --id=tense-axis --tense=<tense> --sentence="..." [--gloss-before="..."] [--gloss-now="..."]');
}

const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
const elements = Array.isArray(index.elements) ? index.elements : [];

if (flag('list')) {
  for (const element of elements) {
    console.log(`${element.id} — ${element.name} (${(element.aliases || []).join(', ')})`);
  }
  process.exit(0);
}

const id = arg('id');
if (!id) {
  usage();
  process.exit(2);
}
const element = elements.find(item => item.id === id);
if (!element) {
  console.error(`unknown element "${id}". Available: ${elements.map(item => item.id).join(', ')}`);
  process.exit(2);
}

let markup = fs.readFileSync(path.join(HERE, element.markup), 'utf8');
if (id === 'tense-axis') {
  const tense = arg('tense');
  if (!tense || !element.tenses.includes(tense)) {
    console.error(`--tense must be one of: ${element.tenses.join(', ')}`);
    process.exit(2);
  }
  const sentence = arg('sentence');
  if (!sentence) {
    console.error('--sentence is required for tense-axis');
    process.exit(2);
  }
  const before = arg('gloss-before');
  const now = arg('gloss-now');
  const glosses = [];
  if (before) glosses.push(`<span class="tln-gloss" data-at="before">${esc(before)}</span>`);
  if (now) glosses.push(`<span class="tln-gloss" data-at="now">${esc(now)}</span>`);
  const perfectMark = tense === 'present-perfect' || tense === 'future-perfect'
    ? '<i class="tln-span"></i>'
    : tense === 'past-perfect' ? '<i class="tln-sweep"></i>' : '';
  markup = fill(markup, 'TENSE', esc(tense));
  markup = fill(markup, 'SENTENCE', sentence);
  markup = fill(markup, 'PERFECT_MARK', perfectMark);
  markup = fill(markup, 'GLOSSES', glosses.join('\n    '));
}

if (flag('json')) {
  console.log(JSON.stringify({ ...element, markup }, null, 2));
  process.exit(0);
}

console.log(`# ${element.name}`);
console.log(`id: ${element.id}`);
console.log(`use when: ${element.use_when}`);
console.log(`avoid when: ${element.avoid_when}`);
console.log('decisions:');
for (const decision of element.decisions || []) console.log(`- ${decision}`);
console.log(`atoms: ${element.atoms}`);
console.log(`audit: ${element.audit}`);
console.log('\n' + markup);
