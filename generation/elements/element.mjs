#!/usr/bin/env node
/**
 * Read the self-contained registry and print an entry's inclusion instructions and markup.
 *
 *   node generation/elements/element.mjs --list
 *   node generation/elements/element.mjs --id=timeline-sequence
 *   node generation/elements/element.mjs --id=tense-axis --tense=simple-past --sentence="I wrote it."
 *   node generation/elements/element.mjs --id=tense-axis --version=a --tense=present-perfect --sentence="I have lost my keys." --gloss-before="started" --gloss-now="result"
 *   node generation/elements/element.mjs --id=video-clip --version=a --json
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
  console.log('       node generation/elements/element.mjs --id=<id> [--version=<a|b|...>] [--json]');
  console.log('       node generation/elements/element.mjs --id=tense-axis --tense=<tense> --sentence="..." [--gloss-before="..."] [--gloss-now="..."]');
}

const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
const elements = Array.isArray(index.elements) ? index.elements : [];

if (flag('list')) {
  for (const element of elements) {
    console.log(`${element.id} — ${element.common_name} — ${element.usage}`);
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

const versionArg = arg('version');
const selectedVersion = versionArg
  ? (element.versions || []).find(version => version.label === versionArg)
  : null;
if (versionArg && !selectedVersion) {
  console.error(`unknown version "${versionArg}" for ${id}. Available: ${(element.versions || []).map(version => version.label).join(', ') || '(none)'}`);
  process.exit(2);
}

let markup = selectedVersion ? selectedVersion.markup : element.parent.markup;
if (id === 'tense-axis') {
  const tense = arg('tense');
  if (!tense || !(element.tenses || []).includes(tense)) {
    console.error(`--tense must be one of: ${(element.tenses || []).join(', ')}`);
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
  markup = fill(markup, 'SENTENCE', esc(sentence));
  markup = fill(markup, 'SENTENCE_WITH_OPTIONAL_POS_MARKUP', esc(sentence));
  markup = fill(markup, 'PERFECT_MARK', perfectMark);
  markup = fill(markup, 'GLOSSES', glosses.join('\n    '));
}

if (flag('json')) {
  console.log(JSON.stringify({
    ...element,
    name: element.common_name,
    markup,
    selected_version: selectedVersion ? selectedVersion.label : null,
  }, null, 2));
  process.exit(0);
}

console.log(`# ${element.common_name}`);
console.log(`number: ${element.number}`);
console.log(`id: ${element.id}`);
console.log(`entry type: ${element.entry_type}`);
console.log(`inclusion possibility: ${element.inclusion_possibility}`);
console.log(`usage: ${element.usage}`);
if (element.aliases) console.log(`aliases: ${element.aliases.join(', ')}`);
if (element.language_scope) console.log(`language scope: ${JSON.stringify(element.language_scope)}`);
if (element.do_not_use) console.log('DO NOT USE: registered for later wiring only.');
console.log('\n[P] full inclusion instructions:\n' + element.parent.full_inclusion_instructions);
console.log('\n[P] markup:\n' + element.parent.markup);
for (const version of element.versions || []) {
  console.log(`\n[V${version.label}] full instructions:\n${version.full_instructions}`);
  console.log(`\n[V${version.label}] markup:\n${version.markup}`);
}
for (const subelement of element.optional_subelements || []) {
  console.log(`\n[${subelement.label}] optional subelement:\n${subelement.instructions}`);
  console.log(`\n[${subelement.label}] markup:\n${subelement.markup}`);
}
if (selectedVersion || id === 'tense-axis') {
  console.log('\nSelected/resolved markup:\n' + markup);
}