/**
 * entry.mjs — the roadmap as pass 1 is allowed to see it.
 *
 * WHAT IT IS FOR. A lesson is written against one roadmap entry, but it has to know what the other lessons
 * are about: what was taught two lessons ago, what this lesson sets up, what the course has already spent.
 * Reading the whole roadmap to get that is forty kilobytes for one lesson's work, and it invites the writer
 * to imitate its neighbours' prose instead of its own entry.
 *
 * SO THE INPUT IS TWO THINGS. Every heading — `## [n] - the concept - the context` — so lessons can be
 * cross-referenced by name, and the full entry for the lesson being written, which is the only entry whose
 * fields (Focus, Concepts, Uses, Vocabulary, Examples) carry instructions. Nothing else is printed: the
 * `Deepens:`/`Uses:` pointers are not followed, because the lesson they name may be thirty lessons back and
 * the heading list already says what it was.
 *
 *   node qa/entry.mjs business 12        lessons 12 on the business roadmap
 *   node qa/entry.mjs kids --next        the entry `current_lesson` points at
 *   node qa/entry.mjs adult 7 --headings every heading only (no entry)
 *
 * Exit 1, printing what exists, when the lesson is not on the roadmap.
 */
import fs from 'fs';
import path from 'path';

const argv = process.argv.slice(2);
const flags = new Set(argv.filter(a => a.startsWith('--')));
const args = argv.filter(a => !a.startsWith('--'));

const TRACKS = ['kids', 'business', 'adult'];
const track = args[0];
if (!TRACKS.includes(track)) {
  console.error('usage: node qa/entry.mjs <kids|business|adult> <lesson number>|--next [--headings]');
  process.exit(2);
}

const file = path.join(track, 'roadmap.md');
if (!fs.existsSync(file)) {
  console.error(`${file} does not exist — nothing to print.`);
  process.exit(1);
}

/* one entry starts at a `## [n]` heading and runs until the next one */
const lines = fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n');
const entries = [];
for (const line of lines) {
  const m = line.match(/^## \[(\d+)\]\s*(.*)$/);
  if (m) entries.push({ n: Number(m[1]), head: line.trim(), body: [] });
  else if (entries.length) entries[entries.length - 1].body.push(line);
}
for (const e of entries) {
  while (e.body.length && e.body[e.body.length - 1].trim() === '') e.body.pop();
}

if (!entries.length) {
  console.error(`${file} has no \`## [n]\` entries.`);
  process.exit(1);
}

let wanted = Number(args[1]);
if (flags.has('--next')) {
  const ledger = path.join(track, 'track_ledger.json');
  try { wanted = JSON.parse(fs.readFileSync(ledger, 'utf8')).current_lesson; }
  catch { console.error('--next needs a readable ' + ledger); process.exit(1); }
}

console.log(`== ${file} — the headings, for cross-reference only`);
for (const e of entries) console.log(e.head);
console.log(`== ${entries.length} lessons: ${entries[0].n}..${entries[entries.length - 1].n}`);

if (flags.has('--headings')) process.exit(0);

const entry = entries.find(e => e.n === wanted);
if (!entry) {
  console.error(`\nlesson ${wanted} is not on ${file}. The lessons there are: ${entries.map(e => e.n).join(', ')}`);
  process.exit(1);
}
console.log(`\n== lesson ${entry.n} — the entry you write this lesson against`);
console.log(entry.head);
console.log(entry.body.join('\n').replace(/^\n+/, ''));
