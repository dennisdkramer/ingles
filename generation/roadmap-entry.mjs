/**
 * roadmap-entry.mjs — the roadmap as each generation pass is allowed to see it.
 *
 * PASS 0 gets only the current lesson's `Focus:` and `Concepts:` lines.
 *
 * PASS 1 gets the Focus lines of the prior three lessons as `Lesson N Focus: ...` (without their headings)
 * and the full current entry without its `Clip:` line. The prior entries are cross-reference context; the
 * current entry is the only entry whose fields carry instructions. Media assignment belongs to Pass 2.
 *
 * PASS 2 gets the current lesson's `Clip:` line and the `Concepts:` lines for up to three preceding
 * lessons (N-1 through N-3, in that order), with no roadmap heading. Its teaching context comes from
 * the Pass-1 fragment (which carries the focus line), its vocabulary history from track_ledger.json,
 * and its eligible traps from the track's l1_traps.json as directed by the Pass 2 prompt.
 *
 *   node generation/roadmap-entry.mjs tracks/Kids 8 --pass=0
 *   node generation/roadmap-entry.mjs tracks/Kids 8 --pass=1
 *   node generation/roadmap-entry.mjs tracks/Kids 8 --pass=2
 *   node generation/roadmap-entry.mjs tracks/Kids --next --pass=1
 *
 * Exactly one --pass mode is required. Exit 2 on a bad invocation; exit 1, printing what exists, when
 * the lesson is not on the roadmap.
 */
import fs from 'fs';
import path from 'path';

const argv = process.argv.slice(2);
const flags = new Set(argv.filter(a => a.startsWith('--')));
const args = argv.filter(a => !a.startsWith('--'));
const p0 = flags.has('--pass=0'), p1 = flags.has('--pass=1'), p2 = flags.has('--pass=2');
if ([p0, p1, p2].filter(Boolean).length !== 1) {
  console.error('usage: node generation/roadmap-entry.mjs <track> <lesson>|--next (--pass=0|--pass=1|--pass=2)');
  process.exit(2);
}
const pass = p0 ? 0 : p1 ? 1 : 2;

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
  console.error('usage: node generation/roadmap-entry.mjs <track> <lesson>|--next (--pass=0|--pass=1|--pass=2)');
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

const entry = entries.find(e => e.n === wanted);
if (!entry) {
  console.error(`\nlesson ${wanted} is not on ${file}. The lessons there are: ${entries.map(e => e.n).join(', ')}`);
  process.exit(1);
}

if (pass === 0) {
  for (const line of entry.body) {
    if (/^\s*-\s*(Focus|Concepts):/.test(line)) console.log(line);
  }
} else if (pass === 1) {
  const at = entries.indexOf(entry);
  const prior = entries.slice(Math.max(0, at - 3), at);
  for (const e of prior) {
    const focus = e.body.find(line => /^\s*-\s*Focus:/.test(line));
    if (focus) {
      const text = focus.replace(/^\s*-\s*Focus:\s*/, '').trim();
      console.log(`Lesson ${e.n} Focus: ${text}`);
    }
  }
  console.log(entry.head);
  const body = [];
  for (const line of entry.body) {
    if (/^\s*-\s*Clip:/.test(line)) continue;
    if (!line.trim() && body.length && !body[body.length - 1].trim()) continue;
    body.push(line);
  }
  while (body.length && !body[body.length - 1].trim()) body.pop();
  console.log(body.join('\n').replace(/^\n+/, ''));
} else {
  const at = entries.indexOf(entry);
  const prior = entries.slice(Math.max(0, at - 3), at).reverse();
  const clip = entry.body.find(line => /^\s*-\s*Clip:/.test(line));
  console.log(`== ${file} — pass 2 fields`);
  if (clip) console.log(clip);
  for (const e of prior) {
    const concepts = e.body.find(line => /^\s*-\s*Concepts:/.test(line));
    if (concepts) console.log(`N-${entry.n - e.n}: ${concepts.trim()}`);
  }
}
