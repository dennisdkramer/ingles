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
 *   node generation/roadmap-entry.mjs tracks/Business 12        lessons 12 on the business roadmap
 *   node generation/roadmap-entry.mjs tracks/Kids --next        the entry `current_lesson` points at
 *   node generation/roadmap-entry.mjs tracks/Adult 7 --headings every heading only (no entry)
 *
 * Exit 1, printing what exists, when the lesson is not on the roadmap.
 */
import fs from 'fs';
import path from 'path';

const argv = process.argv.slice(2);
const flags = new Set(argv.filter(a => a.startsWith('--')));
const args = argv.filter(a => !a.startsWith('--'));

/* A track is a folder. The task may give `Kids` or the repo-relative path
   `tracks/Kids`; either resolves to the actual folder name and is returned with
   the canonical `tracks/<Name>` casing, never the caller's casing. */
function resolveTrack(id) {
  const raw = String(id || '').trim();
  const wanted = raw.replace(/^tracks[\\/]/i, '').toLowerCase();
  if (fs.existsSync('tracks')) {
    const hit = fs.readdirSync('tracks', { withFileTypes: true }).find(d =>
      d.isDirectory() && d.name.toLowerCase() === wanted
      && fs.existsSync(path.join('tracks', d.name, 'roadmap.md')));
    if (hit) return path.join('tracks', hit.name);
  }
  for (const dir of [path.join('tracks', raw), raw]) {
    if (fs.existsSync(path.join(dir, 'roadmap.md'))) {
      const name = path.basename(dir);
      const parent = path.dirname(dir);
      const hit = fs.existsSync(parent)
        ? fs.readdirSync(parent, { withFileTypes: true }).find(d => d.isDirectory() && d.name.toLowerCase() === name.toLowerCase())
        : null;
      return hit ? path.join(parent, hit.name) : dir;
    }
  }
  return null;
}

const trackArg = args[0];
const trackDir = trackArg ? resolveTrack(trackArg) : null;
if (!trackDir) {
  const available = fs.existsSync('tracks')
    ? fs.readdirSync('tracks', { withFileTypes: true })
      .filter(d => d.isDirectory() && fs.existsSync(path.join('tracks', d.name, 'roadmap.md')))
      .map(d => d.name)
    : [];
  console.error('usage: node generation/roadmap-entry.mjs tracks/Kids 12|--next [--headings]');
  console.error(`no roadmap found for "${trackArg || ''}". Tracks with a roadmap: ${available.join(', ') || '(none)'}`);
  process.exit(2);
}

const file = path.join(trackDir, 'roadmap.md');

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
  const ledger = path.join(trackDir, 'track_ledger.json');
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
