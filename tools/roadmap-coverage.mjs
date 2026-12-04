// Coverage diff: what an older roadmap taught that a newer one does not.
// Usage: node tools/roadmap-coverage.mjs <old-roadmap.md> <new-roadmap.md>
// Reads both formats (## [n] - ... and ## Lesson n: ...), collects the Vocabulary line and the concept
// slugs, and reports what has no home now. Two buckets, because they are different problems:
//   - lexical items: a word or phrase the course no longer teaches anywhere;
//   - closed-class items: pronouns, prepositions, auxiliaries, wh-words — listed as vocabulary by the
//     older file, but taught as structure, so their absence is not a vocabulary hole.
// A form difference is not a hole: "submit" is covered by "submitted", "mention" by "mentioned".
import fs from 'fs';

const [oldPath, newPath] = process.argv.slice(2);
if (!oldPath || !newPath) {
  console.log('usage: node tools/roadmap-coverage.mjs <old-roadmap.md> <new-roadmap.md>');
  process.exit(2);
}

const CLOSED = new Set(('i you he she it we they me him her us them my your his its our their this that these those ' +
  'here there in on at to for of with from by about into over under between and or but so because if when while ' +
  'before after do does did don\'t doesn\'t didn\'t have has had am is are was were be been being can could will ' +
  'would shall should may might must not no yes what where who why how which whose whom ' +
  'always never usually often sometimes soon still then also finally anyway later once twice already yet just ' +
  'now today tonight tomorrow yesterday name day work home water food good friend like time money live eat go get ' +
  'one two three much many some any all more most less least very too quite rather really pretty').split(/\s+/));

function parse(path) {
  const lines = fs.readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const entries = [];
  let cur = null;
  for (const line of lines) {
    const h = line.match(/^## \[(\d+)\] - (.+)$/) || line.match(/^## Lesson (\d+): (.+)$/);
    if (h) { cur = { n: +h[1], head: h[2], fields: {} }; entries.push(cur); continue; }
    if (!cur) continue;
    const f = line.match(/^\s{3}- ([A-Za-z][A-Za-z \-]*[A-Za-z]):\s*(.*)$/);
    if (f) { cur.fields[f[1]] = f[2].trim(); continue; }
    if (/^#{1,6} /.test(line)) cur = null;
  }
  return entries;
}

const clean = s => s.toLowerCase().replace(/\s+/g, ' ').trim();

// An item may contain a comma inside quotes ("don't worry"), so only a comma outside quotes separates.
function splitItems(raw) {
  const out = [];
  let buf = '';
  let quoted = false;
  for (const ch of raw) {
    if (ch === '"') quoted = !quoted;
    else if (ch === '\u201C') quoted = true;
    else if (ch === '\u201D') quoted = false;
    if (ch === ',' && !quoted) { out.push(buf); buf = ''; continue; }
    buf += ch;
  }
  out.push(buf);
  return out
    .map(s => clean(s).replace(/^["\u201C\u201D]+|["\u201C\u201D]+$/g, '').trim())
    .filter(Boolean);
}

function vocabulary(entries) {
  const map = new Map();
  for (const e of entries) {
    const raw = e.fields['Vocabulary'] || '';
    if (raw === '—' || raw === '') continue;
    for (const w of splitItems(raw)) {
      if (!map.has(w)) map.set(w, []);
      map.get(w).push(e.n);
    }
  }
  return map;
}

function concepts(entries) {
  const map = new Map();
  for (const e of entries) {
    const fromField = e.fields['Concepts'] || '';
    const slugs = [...fromField.matchAll(/`([^`]+)`/g)].map(m => m[1])
      .concat([...e.head.matchAll(/`([^`]+)`/g)].map(m => m[1]));
    for (const s of slugs) {
      if (!map.has(s)) map.set(s, []);
      map.get(s).push(e.n);
    }
  }
  return map;
}

// A crude stem is enough to catch the form differences these files actually contain.
function stem(w) {
  if (w.includes(' ')) return w;
  return w
    .replace(/ies$/, 'y')
    .replace(/ing$/, '')
    .replace(/ed$/, '')
    .replace(/es$/, '')
    .replace(/s$/, '')
    .replace(/e$/, '');
}

const oldE = parse(oldPath);
const newE = parse(newPath);
const oldV = vocabulary(oldE), newV = vocabulary(newE);
const oldC = concepts(oldE), newC = concepts(newE);

const newStems = new Set([...newV.keys()].map(stem));
const covered = w => newV.has(w) || newStems.has(stem(w));

const lost = [...oldV.keys()].filter(w => !covered(w));
const lexical = lost.filter(w => w.includes(' ') || !CLOSED.has(w));
const closed = lost.filter(w => !w.includes(' ') && CLOSED.has(w));

console.log(`${oldPath} (${oldE.length} lessons) -> ${newPath} (${newE.length} lessons)`);
console.log(`vocabulary: ${oldV.size} before, ${newV.size} now - ${lost.length} with no home: ${lexical.length} lexical, ${closed.length} closed-class`);
console.log(`concepts:   ${oldC.size} before, ${newC.size} now`);

function group(list, map) {
  const byLesson = new Map();
  for (const w of list) {
    const key = map.get(w).join('/');
    if (!byLesson.has(key)) byLesson.set(key, []);
    byLesson.get(key).push(w);
  }
  return [...byLesson.entries()].sort((a, b) => +a[0].split('/')[0] - +b[0].split('/')[0]);
}

if (lexical.length) {
  console.log('\nLEXICAL ITEMS WITH NO HOME (by the lesson that used to teach them):');
  for (const [lesson, ws] of group(lexical, oldV)) console.log(`  old [${lesson}] (${ws.length}): ${ws.join(', ')}`);
}

if (closed.length) {
  console.log(`\nCLOSED-CLASS, taught as structure not vocabulary (${closed.length}): ${closed.join(', ')}`);
}

const lostSlugs = [...oldC.keys()].filter(c => !newC.has(c));
if (lostSlugs.length) {
  console.log('\nCONCEPTS WITH NO HOME:');
  for (const [lesson, cs] of group(lostSlugs, oldC)) console.log(`  old [${lesson}]: ${cs.join(', ')}`);
}

process.exitCode = lexical.length || lostSlugs.length ? 1 : 0;
