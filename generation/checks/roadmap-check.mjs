// Roadmap gate. Usage: node generation/checks/roadmap-check.mjs tracks/Kids/roadmap.md
// Checks a roadmap against the format and the rules the file states about itself: every entry carries
// every field, no vocabulary word is taught twice in a track, no concept is owned twice, and every
// Deepens/Uses reference points at an earlier lesson that exists.
import fs from 'fs';

const path = process.argv[2];
if (!path) {
  console.log('usage: node generation/checks/roadmap-check.mjs tracks/Kids/roadmap.md');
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

/* ONLY WHAT THE ROADMAP STATES ABOUT ITSELF IS ENFORCED, one line per check, with the sentence it enforces:
     fields present            ← the `## Fields` list in this file
     word taught once          ← "A word is taught once in a track"   (Fields, `Vocabulary:`)
     concept owned once        ← "A concept is taught once, in the lesson that owns it"  (Fields, `Concepts:`)
     Deepens/Uses point back   ← "earlier lessons this one builds on / needs"  (Fields)
     a Clip line names a file  ← a `Clip:` line is a promise the clip exists and says the line
   Nothing else. A rule the owner never wrote is not this gate's business: a vocabulary count, a heading
   shape or a taxonomy of clip purposes is an opinion, and an opinion in a gate becomes policy. */
for (const e of entries) {
  seen.add(e.n);
  for (const f of REQ) if (!(f in e.fields)) issues.push(`[${e.n}] missing field: ${f}`);
}

const vocab = new Map();
for (const e of entries) {
  const raw = e.fields['Vocabulary'] || '';
  const words = (raw === '—' || raw === '') ? [] : raw.split(',')
    .map(w => w.trim().replace(/^"|"$/g, '').replace(/\s+/g, ' ').toLowerCase())
    .filter(Boolean);
  for (const w of words) {
    if (!vocab.has(w)) vocab.set(w, new Set());
    vocab.get(w).add(e.n);
  }
}
for (const [w, ns] of vocab) if (ns.size > 1) issues.push(`word taught twice: "${w}" in lessons ${[...ns].join(', ')}`);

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
   TWO THINGS ARE CHECKED, because both are promises the line makes and both are facts: the slug names a clip
   that exists, and the quoted words really are in that clip's transcript. The SHAPE of the line is the
   author's — a roadmap may write it however it likes, name a mode or not, and add whatever follow-up it
   wants. `Clip: —` means the lesson teaches without one. */
let manifest = { clips: [] };
try { manifest = JSON.parse(fs.readFileSync('generation/media/clips.json', 'utf8')); } catch { /* optional until clips exist */ }
const flat = s => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const bySlug = new Map((manifest.clips || []).map(c => [c.slug, c]));
let clipCount = 0;

for (const e of entries) {
  const raw = e.fields['Clip'];
  if (raw == null || raw === '—' || raw === '') continue;
  clipCount++;
  const m = raw.match(/([a-z0-9-]+)\/([a-z0-9-]+)/);
  const quoted = (raw.match(/"([^"]+)"/) || [])[1] || '';
  if (m) {
    const clip = bySlug.get(m[2]);
    if (manifest.clips && manifest.clips.length && !clip) {
      issues.push(`[${e.n}] Clip slug not in generation/media/clips.json: ${m[2]}`);
    } else if (clip && quoted) {
      const said = flat(clip.lines.map(l => l.text).join(' '));
      const want = flat(quoted);
      if (want && !said.includes(want)) issues.push(`[${e.n}] Clip line is not in the clip's transcript: "${quoted}"`);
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
