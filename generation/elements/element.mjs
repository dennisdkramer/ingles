#!/usr/bin/env node
/**
 * Read the self-contained registry.
 *
 *   node generation/elements/element.mjs --list
 *   node generation/elements/element.mjs --id=prompt
 *   node generation/elements/element.mjs --id=response
 *   node generation/elements/element.mjs --id=containers
 *   node generation/elements/element.mjs --id=standalone
 *   node generation/elements/element.mjs --id=elements
 *   node generation/elements/element.mjs --id=prompt,response,qtable
 *   node generation/elements/element.mjs --id=games
 *   node generation/elements/element.mjs --id=options
 *   node generation/elements/element.mjs --id=timeline-sequence
 *   node generation/elements/element.mjs --id=tense-axis --tense=simple-past --sentence="I wrote it."
 *
 * --list prints id and usage for every catalog and entry. --id prints the whole
 * catalog or entry object as JSON; comma-separated ids print an object keyed by
 * the requested ids. --id=games and --id=options return compact name/usage
 * catalogs (game presentations; remaining activities/elements not yet consumed).
 * For tense-axis, optional --tense/--sentence/--gloss-* args resolve the markup
 * of every top-level form.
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
  console.log('       node generation/elements/element.mjs --id=<prompt|response|containers|standalone|elements|id>');
  console.log('       node generation/elements/element.mjs --id=prompt,response,qtable');
  console.log('       node generation/elements/element.mjs --id=games');
  console.log('       node generation/elements/element.mjs --id=options');
  console.log('       node generation/elements/element.mjs --id=tense-axis --tense=<tense> --sentence="..." [--gloss-before="..."] [--gloss-now="..."]');
}

const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
const catalogs = {
  prompt: index.prompt,
  response: index.response,
  containers: index.containers,
  standalone: index.standalone,
  elements: index.elements
};
const typesOf = catalog => (catalog && catalog.types && typeof catalog.types === 'object') ? catalog.types : {};
const isEntry = value => value && typeof value === 'object' && !Array.isArray(value);
const entryTypes = catalog => Object.fromEntries(Object.entries(typesOf(catalog)).filter(([, value]) => isEntry(value)));
const allTypes = {};
for (const catalog of Object.values(catalogs)) Object.assign(allTypes, entryTypes(catalog));

if (flag('list')) {
  for (const [id, catalog] of Object.entries(catalogs)) {
    if (!catalog) continue;
    console.log(`${id} — ${catalog.usage || catalog.definition || 'catalog'}`);
    for (const [entryId, entry] of Object.entries(entryTypes(catalog))) {
      console.log(`${entryId} — ${entry.usage || 'entry'}`);
    }
  }
  process.exit(0);
}

const idArg = arg('id');
if (!idArg) {
  usage();
  process.exit(2);
}
const ids = idArg.split(',').map(part => part.trim()).filter(Boolean);
const summaryOf = (id, entry) => ({ common_name: entry.common_name || id, usage: entry.usage || entry.full_inclusion_instructions || '' });
function gameCatalog() {
  const games = {};
  for (const [id, entry] of Object.entries(entryTypes(catalogs.elements))) {
    if (entry.game === true) games[id] = summaryOf(id, entry);
  }
  return {
    usage: 'Game presentations for a lesson training section. Choose at most one; read the chosen entry with --id=<id>.',
    types: games,
  };
}
function optionsCatalog() {
  const options = {};
  for (const [id, entry] of Object.entries(entryTypes(catalogs.containers))) {
    if (id !== 'qtable') options[id] = summaryOf(id, entry);
  }
  for (const [id, entry] of Object.entries(entryTypes(catalogs.standalone))) {
    options[id] = summaryOf(id, entry);
  }
  for (const [id, entry] of Object.entries(entryTypes(catalogs.elements))) {
    if (entry.game === true) continue;
    options[id] = summaryOf(id, entry);
  }
  return {
    usage: 'Remaining activity and element options not already consumed (no prompt, response, qtable, or games). Read a chosen entry with --id=<id>.',
    types: options,
  };
}
const lookup = id => (id === 'games' ? gameCatalog() : id === 'options' ? optionsCatalog() : catalogs[id] || allTypes[id]);
const missing = ids.filter(id => !lookup(id));
if (missing.length) {
  const available = [...Object.keys(catalogs), 'games', 'options', ...Object.keys(allTypes)].join(', ');
  console.error(`unknown element "${missing.join(', ')}". Available: ${available}`);
  process.exit(2);
}
if (ids.length > 1 && arg('version')) {
  console.error('--version applies to a single id only.');
  process.exit(2);
}

function resolveTenseAxis(element) {
  const tense = arg('tense');
  const sentence = arg('sentence');
  const before = arg('gloss-before');
  const now = arg('gloss-now');
  if (!(tense || sentence || before || now)) return element;
  if (!tense || !(element.tenses || []).includes(tense)) {
    console.error(`--tense must be one of: ${(element.tenses || []).join(', ')}`);
    process.exit(2);
  }
  if (!sentence) {
    console.error('--sentence is required when resolving tense-axis markup');
    process.exit(2);
  }
  const glosses = [];
  if (before) glosses.push(`<span class="tln-gloss" data-at="before">${esc(before)}</span>`);
  if (now) glosses.push(`<span class="tln-gloss" data-at="now">${esc(now)}</span>`);
  const perfectMark = tense === 'present-perfect' || tense === 'future-perfect'
    ? '<i class="tln-span"></i>'
    : tense === 'past-perfect' ? '<i class="tln-sweep"></i>' : '';
  for (const key of Object.keys(element)) {
    const value = element[key];
    if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.markup !== 'string') continue;
    let markup = value.markup;
    markup = fill(markup, 'TENSE', esc(tense));
    markup = fill(markup, 'SENTENCE', esc(sentence));
    markup = fill(markup, 'SENTENCE_WITH_OPTIONAL_POS_MARKUP', esc(sentence));
    markup = fill(markup, 'PERFECT_MARK', perfectMark);
    markup = fill(markup, 'GLOSSES', glosses.join('\n    '));
    value.markup = markup;
  }
  return element;
}

if (arg('version')) {
  console.error('--version has been removed; --id returns the whole element object. Choose a top-level sibling.');
  process.exit(2);
}

if (ids.length === 1) {
  let element = lookup(ids[0]);
  if (ids[0] === 'tense-axis') element = resolveTenseAxis(element);
  console.log(JSON.stringify(element, null, 2));
} else {
  const result = {};
  for (const id of ids) result[id] = lookup(id);
  console.log(JSON.stringify(result, null, 2));
}