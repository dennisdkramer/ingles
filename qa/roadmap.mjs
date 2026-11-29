// Roadmap gate. Usage: node qa/roadmap.mjs <track>/roadmap.md
// Checks a roadmap against the format and the rules the file states about itself: every entry carries
// every field, no vocabulary word is taught twice in a track, no concept is owned twice, and every
// Deepens/Uses reference points at an earlier lesson that exists.
import fs from 'fs';

const path = process.argv[2];
if (!path) {
  console.log('usage: node qa/roadmap.mjs <track>/roadmap.md');
  process.exit(2);
}

const src = fs.readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
const lines = src.split(/\r?\n/);

const REQ = ['Focus', 'Concepts', 'Deepens', 'Uses', 'Vocabulary', 'Examples', 'Also carries', 'Real-world relevance'];
const entries = [];
let cur = null;

for (const line of lines) {
  const h = line.match(/^## \[(\d+)\] - (.+)$/);
  if (h) { cur = { n: +h[1], head: h[2], fields: {} }; entries.push(cur); continue; }
  if (!cur) continue;
  const f = line.match(/^\s{3}- ([A-Za-z][A-Za-z \-]*[A-Za-z]):\s*(.*)$/);
  if (f) { cur.fields[f[1]] = f[2].trim(); continue; }
  if (/^#{1,6} /.test(line)) cur = null;
}

if (!entries.length) {
  console.log('FAIL: no "## [n] - Title - Context" entries found');
  process.exit(1);
}

const issues = [];
const seen = new Set();

for (const e of entries) {
  if (seen.has(e.n)) issues.push(`[${e.n}] duplicate lesson number`);
  seen.add(e.n);
  for (const f of REQ) if (!(f in e.fields)) issues.push(`[${e.n}] missing field: ${f}`);
  if (!/ - /.test(e.head)) issues.push(`[${e.n}] heading has no context after " - "`);
}

const vocab = new Map();
for (const e of entries) {
  const raw = e.fields['Vocabulary'] || '';
  const words = (raw === '—' || raw === '') ? [] : raw.split(',')
    .map(w => w.trim().replace(/^"|"$/g, '').replace(/\s+/g, ' ').toLowerCase())
    .filter(Boolean);
  const local = new Set();
  for (const w of words) {
    if (local.has(w)) issues.push(`[${e.n}] word twice in its own list: ${w}`);
    local.add(w);
    if (!vocab.has(w)) vocab.set(w, []);
    vocab.get(w).push(e.n);
  }
  const isExam = /EXAM/i.test(e.head);
  if (!isExam && words.length < 8) issues.push(`[${e.n}] only ${words.length} vocabulary words`);
  if (!isExam && words.length > 16) issues.push(`[${e.n}] ${words.length} vocabulary words — over 16`);
}
for (const [w, ns] of vocab) if (ns.length > 1) issues.push(`word taught twice: "${w}" in lessons ${ns.join(', ')}`);

const concepts = new Map();
for (const e of entries) {
  for (const m of (e.fields['Concepts'] || '').matchAll(/`([^`]+)`/g)) {
    if (!concepts.has(m[1])) concepts.set(m[1], []);
    concepts.get(m[1]).push(e.n);
  }
}
for (const [c, ns] of concepts) if (ns.length > 1) issues.push(`concept owned twice: ${c} in lessons ${ns.join(', ')}`);

for (const e of entries) {
  for (const field of ['Deepens', 'Uses']) {
    for (const m of (e.fields[field] || '').matchAll(/\[(\d+)\]/g)) {
      const t = +m[1];
      if (t >= e.n) issues.push(`[${e.n}] ${field} points forward or at itself: [${t}]`);
      if (!seen.has(t)) issues.push(`[${e.n}] ${field} points at a lesson that does not exist: [${t}]`);
    }
  }
}

/* THE CLIP LINE. `Clip: <show>/<slug> · <mode> · "<line>" · <purpose> · <follow-up>` — the file, how the
   words are printed, the line the clip proves, what the lesson does with it, and the activity after it.
   The slug must exist in data/clips.json and the quoted line must be in that clip, so a roadmap can
   never point at a clip nobody cut, or at a line the clip does not say. `Clip: —` is allowed and means
   the lesson teaches without one. */
const PURPOSES = new Set(['illustrate', 'read aloud', 'decode', 'listen']);
const MODES = new Set(['lines', 'dialog', 'none']);
let manifest = { clips: [] };
try { manifest = JSON.parse(fs.readFileSync('data/clips.json', 'utf8')); } catch { /* optional until clips exist */ }
const flat = s => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const bySlug = new Map((manifest.clips || []).map(c => [c.slug, c]));
let clipCount = 0;

for (const e of entries) {
  const raw = e.fields['Clip'];
  if (raw == null || raw === '—' || raw === '') continue;
  clipCount++;
  const parts = raw.split(' · ').map(p => p.trim());
  if (parts.length !== 5) {
    issues.push(`[${e.n}] Clip needs five parts: show/slug · mode · "line" · purpose · follow-up`);
    continue;
  }
  const [where, mode, quoted, purpose, follow] = parts;
  const m = where.match(/^([a-z0-9-]+)\/([a-z0-9-]+)$/);
  if (!m) issues.push(`[${e.n}] Clip target is not show/slug: ${where}`);
  if (!MODES.has(mode)) issues.push(`[${e.n}] Clip mode is not lines|dialog|none: ${mode}`);
  if (!/^".+"$/.test(quoted)) issues.push(`[${e.n}] Clip line is not quoted: ${quoted}`);
  if (!PURPOSES.has(purpose)) issues.push(`[${e.n}] Clip purpose is not illustrate|read aloud|decode|listen: ${purpose}`);
  if (!follow) issues.push(`[${e.n}] Clip does not say what the lesson does around it`);
  if (mode === 'none' && purpose === 'illustrate') issues.push(`[${e.n}] a none clip cannot just illustrate — it is decoded or it is tested`);
  if (m) {
    const clip = bySlug.get(m[2]);
    if (manifest.clips && manifest.clips.length && !clip) {
      issues.push(`[${e.n}] Clip slug not in data/clips.json: ${m[2]}`);
    } else if (clip && quoted) {
      const said = flat(clip.lines.map(l => l.text).join(' '));
      const want = flat(quoted.replace(/^"|"$/g, ''));
      if (want && !said.includes(want)) issues.push(`[${e.n}] Clip line is not in the clip's transcript: ${quoted}`);
    }
  }
}

const nums = entries.map(e => e.n);
const gaps = [];
for (let i = 1; i < nums.length; i++) if (nums[i] !== nums[i - 1] + 1) gaps.push(`${nums[i - 1]}->${nums[i]}`);

console.log(`${path}: ${entries.length} lessons (${nums[0]}..${nums[nums.length - 1]})${gaps.length ? ', GAPS ' + gaps.join(' ') : ''}`);
console.log(`vocabulary ${vocab.size} words, concepts ${concepts.size}, teaching ${entries.filter(e => !/EXAM/i.test(e.head)).length}, exams ${entries.filter(e => /EXAM/i.test(e.head)).length}`);
if (issues.length) {
  console.log(`\nFAIL (${issues.length}):`);
  issues.forEach(i => console.log('  ' + i));
  process.exitCode = 1;
} else {
  console.log('PASS');
}
