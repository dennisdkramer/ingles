#!/usr/bin/env node
/* generation/activity-templates.md — print the activity markup a lesson is built from.

   The capability map holds the markup of every activity as an escaped <pre> inside a `reveal` box
   (#markup-controls, #markup-mc, …). Pass 2 writes those activity items, so it needs the markup, not a
   description of it: this script reads the boxes out of the page and prints them decoded, in the
   order a lesson meets them — the rules every control obeys first, then one box per activity type.

   One source of truth: the map. Re-run this after editing a markup box; nothing is cached.

   Usage
     read generation/activity-templates.md             the activity markup
     read generation/activity-templates.md --list      the box ids, nothing printed from them
*/
import fs from 'node:fs';

const MAP = 'tracks/extra/lesson1-The Capability Map.html';

/* the boxes, in the order an author reads them: the shared control rules, then each activity type */
const BOXES = [
  'markup-controls',
  'markup-dialog',
  'markup-dialoggap',
  'markup-mc',
  'markup-matching',
  'markup-correction',
  'markup-dictation',
  'markup-chunks',
  'markup-fill',
  'markup-gap',
  'markup-flip',
];

const decode = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');

const src = fs.readFileSync(MAP, 'utf8');

const box = (id) => {
  const open = src.indexOf('id="' + id + '"');
  if (open < 0) return null;
  const start = src.lastIndexOf('<details', open);
  const end = src.indexOf('</details>', open);
  if (start < 0 || end < 0) return null;
  const html = src.slice(start, end);
  const summary = html.match(/<summary>([\s\S]*?)<\/summary>/);
  /* EVERY pre in the box, not the first one: a box may print a second arrangement of the same
     activity — the items abreast instead of one per line — and a variant spec never prints is a
     variant no author copies. */
  const pres = [...html.matchAll(/<pre>([\s\S]*?)<\/pre>/g)].map(m => decode(m[1]));
  if (!pres.length) return null;
  return {
    name: summary ? summary[1].replace(/\s+/g, ' ').trim() : id,
    markup: pres.join('\n  '),
  };
};

if (process.argv.includes('--list')) {
  for (const id of BOXES) console.log(id);
  process.exit(0);
}

const found = BOXES.map((id) => [id, box(id)]);
const missing = found.filter(([, b]) => !b).map(([id]) => id);
if (missing.length) {
  console.error('spec: no markup box for ' + missing.join(', ') + ' in ' + MAP);
  process.exit(1);
}

const out = [];
out.push('ACTIVITY MARKUP — copied from ' + MAP + ' by `read generation/activity-templates.md`.');
out.push('');
out.push('Activity items and their keys are content: write them where the training belongs.');
out.push('Pass 3 owns the surrounding block, rows, cells, grids, and looks. Copy each item markup');
out.push('below as it stands — its attributes, its names, its keys.');
out.push('');
for (const [id, b] of found) out.push('--- ' + b.name + '  [' + id + '] ---\n' + b.markup.trim() + '\n');

console.log(out.join('\n'));
