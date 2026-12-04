/**
 * landing-page-check.mjs — on-demand smoke test for the generated index.
 *
 * This is NOT run by build-index or by lesson generation. Run it when index.html,
 * the track identity contract, or the access UI changes.
 *
 * It verifies the contract that a track is its repo-relative folder path
 * (`tracks/Kids`), that the fallback tables do not create legacy duplicate
 * columns, that lesson links resolve under that path, and that access requests
 * send the same path to the backend.
 */
import { JSDOM, VirtualConsole } from 'jsdom';
import fs from 'fs';

const tracks = JSON.parse(fs.readFileSync('tracks.json', 'utf8'));
const state = { requests: [] };
const vc = new VirtualConsole();
const dom = new JSDOM(fs.readFileSync('index.html', 'utf8'), {
  runScripts: 'dangerously',
  url: 'http://localhost/',
  virtualConsole: vc,
  beforeParse(w) {
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
    w.fetch = async (url, opts) => {
      const u = String(url);
      if (u.includes('tracks.json')) return { ok: true, json: async () => tracks };
      if (u.includes('lessons.json')) return { ok: true, json: async () => ({}) };
      if (opts && opts.body) {
        const body = JSON.parse(opts.body);
        state.requests.push(body);
        return { ok: true, json: async () => ({ status: 'pending', pendingTracks: [body.track] }) };
      }
      return { ok: true, json: async () => ({}) };
    };
  },
});
const w = dom.window;
await new Promise(r => setTimeout(r, 80));

let bad = 0;
const ok = (cond, msg, extra = '') => {
  if (!cond) bad++;
  console.log((cond ? 'ok    ' : 'FAIL  ') + msg + (extra ? '  «' + extra + '»' : ''));
};

w.eval('applyTracks(' + JSON.stringify(tracks) + ');' +
  'LESSONS=' + JSON.stringify({
    'tracks/Kids': [{ n: 1, i: 1, title: 'First Talk', file: 'lessons/lesson_01.html' }],
  }) + ';' +
  'PROG={"tracks/Kids":0};DONE={"tracks/Kids":[]};' +
  'renderStudent(["tracks/Kids"],"Ana");');

const all = w.eval('TRACKSALL');
ok(Array.isArray(all) && all.length === tracks.length, 'one column per canonical track', all.length + ' columns');
ok(all.includes('tracks/Kids'), 'the canonical Kids path is present', JSON.stringify(all));
ok(!all.includes('kids'), 'legacy bare slugs are not a second track identity');

const cards = [...w.document.querySelectorAll('.track-card')];
ok(cards.length === tracks.length, 'the grid has no duplicate canonical/legacy columns', cards.length + ' cards');
const first = cards.find(c => (c.querySelector('.bookbtn') || {}).textContent.includes('Kids'));
const trigger = first && first.querySelector('.bookbtn');
ok(!!trigger && trigger.getAttribute('data-track') === 'tracks/Kids',
  'the track button carries the canonical data-track', trigger && trigger.getAttribute('data-track'));
ok(!!trigger && !/\bt-/.test(trigger.className), 'no legacy t-<slug> class is emitted', trigger && trigger.className);
const href = first && first.querySelector('a.ltitle') && first.querySelector('a.ltitle').getAttribute('href');
ok(href === 'tracks/Kids/lessons/lesson_01.html', 'lesson links resolve under the track path', href);

w.eval('GUEST=false;cred="x";PEND=[];REQING={};MYTRACKS=["tracks/Kids"];');
state.requests = [];
await w.requestTrack('tracks/Adult');
const req = state.requests.find(x => x.action === 'request');
ok(!!req && req.track === 'tracks/Adult', 'an access request sends the canonical track path', JSON.stringify(req));

w.eval('applyTracks(' + JSON.stringify([{ name: 'kids', label: 'Kids' }].concat(tracks)) + ');');
ok(!w.eval('TRACKSALL').includes('kids'), 'a legacy cached track entry is ignored');

console.log(bad ? '\nFAIL ' + bad : '\nPASS');
process.exit(bad ? 1 : 0);
