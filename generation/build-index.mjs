#!/usr/bin/env node
/* Build the files the static site serves: lessons.json, tracks.json, and the
   stylesheet / row-solver cache stamps. This is a publishing step, not a check.
   It runs when Pass 3 is finalized; keeping the index current at that point
   means no separate reindex is needed before deployment.

   Usage:
     node generation/build-index.mjs            write stale derived files
     node generation/build-index.mjs --check    report drift without writing
*/
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDemo } from './checks/demo.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LESSON_NAME = /^lesson[_-]?(\d+)(?:[-_](.*))?\.html$/;

/* A track is a folder with lesson pages or a track.json. Discovery is automatic;
   demo folders exclude themselves through generation/checks/demo.mjs. */
function discoverTracks() {
  const out = [];
  const scan = (base, prefix) => {
    let dirs = [];
    try { dirs = fs.readdirSync(base, { withFileTypes: true }); } catch (e) { return; }
    for (const d of dirs) {
      if (!d.isDirectory() || d.name[0] === '.' || d.name === 'node_modules') continue;
      if (!prefix && d.name === 'tracks') continue;
      const rel = prefix ? prefix + '/' + d.name : d.name;
      let files = [];
      try { files = fs.readdirSync(path.join(ROOT, rel)); } catch (e) { continue; }
      if (isDemo(ROOT, rel)) continue;
      if (files.indexOf('lessons') >= 0) {
        try { files = files.concat(fs.readdirSync(path.join(ROOT, rel, 'lessons'))); } catch (e) { /* none */ }
      }
      if (files.some(f => LESSON_NAME.test(f)) || files.indexOf('track.json') >= 0) out.push(rel);
    }
  };
  scan(ROOT, '');
  scan(path.join(ROOT, 'tracks'), 'tracks');
  return out.sort();
}
const TRACKS = discoverTracks();

function lessonDir(track) {
  const deep = path.join(ROOT, track, 'lessons');
  return fs.existsSync(deep) ? deep : path.join(ROOT, track);
}

/* An options object as the CLI would spell it, so the same function can be
   driven from a caller or the command line. */
function flags(opts = {}) {
  const a = [];
  if (opts.track) a.push('--track=' + opts.track);
  if (opts.check) a.push('--check');
  for (const extra of [].concat(opts.argv || [])) a.push(String(extra));
  return a;
}

function index(opts = {}) {
  const argv = flags(opts);
  const CHECK = argv.includes('--check') || !!opts.check;
  /* --track=<t> WRITES ONE TRACK'S SLICE AND NOTHING ELSE. The other slices are carried over from
     lessons.json exactly as they stand; the stylesheet stamp is a site-wide edit and is skipped,
     which --check (the whole-repo check) still imposes on the whole repo. */
  const ONLY_RAW = (argv.find(a => a.startsWith('--track=')) || '').slice('--track='.length);
  if (ONLY_RAW && CHECK) {
    console.error('index: --check is the whole-repo statement and cannot be narrowed. Run it with no --track.');
    return 1;
  }
  let badExit = 0;

  const PREV = (() => {
    try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'lessons.json'), 'utf8')); } catch (e) { return {}; }
  })();

  /* every derived file goes through here: identical content is left alone, and --check reports instead of writes.
     Line endings are the CHECKOUT's, never a reason to report drift: core.autocrlf=true means a Windows working
     copy holds CRLF while git stores LF, and a check that compared raw bytes would refuse every push after a
     fresh clone. */
  const drift = [];
  const touched = [];
  function emit(rel, text) {
    const abs = path.join(ROOT, rel);
    const now = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    const eol = now !== null && now.includes('\r\n') ? '\r\n' : '\n';
    if (eol !== '\n') text = text.replace(/\r?\n/g, eol);
    if (now === text) return false;
    if (CHECK) { drift.push(rel); return true; }
    fs.writeFileSync(abs, text, 'utf8');
    touched.push(rel);
    return true;
  }

  /* name, then how the site names the track: label, icon, order. `name` is the track's path from the
     repo root (`tracks/Kids` in the current layout, `kids` in the old one) because the site serves
     `<name>/<file>`; `label`, `icon` and `order` come from that folder's own track.json. NO COLOUR: a
     track's colour is a hue in style.css (`[data-track=…],.t-…`), so the sheet owns it. */
  const TRACK_TABLE = TRACKS.map(rel => {
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(path.join(ROOT, rel, 'track.json'), 'utf8')); } catch (e) { /* no metadata */ }
    return {
      name: rel,
      dir: rel,
      label: meta.label || path.posix.basename(rel),
      icon: meta.icon || '',
      order: Number.isFinite(meta.order) ? meta.order : 999,
    };
  }).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  const ONLY = ONLY_RAW
    ? ((TRACK_TABLE.find(t => t.name.toLowerCase() === ONLY_RAW.toLowerCase()
      || path.posix.basename(t.name).toLowerCase() === ONLY_RAW.toLowerCase()) || {}).name || ONLY_RAW)
    : '';
  if (ONLY && !TRACK_TABLE.some(t => t.name === ONLY)) {
    console.error('index: no track named "' + ONLY + '" — the tracks are: ' + TRACK_TABLE.map(t => t.name).join(', '));
    return 1;
  }

  /* a folder with lesson pages that the table does not know: say so, rather than publish a site without it */
  for (const d of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name[0] === '.' || d.name === 'node_modules') continue;
    if (TRACK_TABLE.some(t => t.name === d.name)) continue;
    if (isDemo(ROOT, d.name)) continue;
    let files = [];
    try { files = fs.readdirSync(path.join(ROOT, d.name)); } catch (e) { continue; }
    if (files.indexOf('lessons') >= 0) {
      try { files = files.concat(fs.readdirSync(path.join(ROOT, d.name, 'lessons'))); } catch (e) { /* none */ }
    }
    if (files.some(f => LESSON_NAME.test(f))) {
      console.warn('WARN: ' + d.name + '/ has lesson pages but is not in the TRACKS table of this file');
    }
  }

  const manifest = {};
  /* a title is READABLE OR IT IS NOT A TITLE. `lesson<N>-<Title>.html` is the page's ADDRESS; the name the
     student reads is the page's own <h1>, because a filename cannot carry a space, an apostrophe or a colon —
     `Doesnt-TheLittleVerb` and `TheModeIndicatorThatCarriesTheTense` are not what the lesson is called. The
     slug is still the fallback (de-dashed) for a page with no headline, so a new page lists the moment it
     exists and is named the moment it has an <h1>. */
  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
  function pageTitle(abs, slug) {
    let html = '';
    try { html = fs.readFileSync(abs, 'utf8'); } catch (e) { return slug; }
    /* the LAST <h1> is the lesson's own headline: the sheet's brand bar is a <header> holding its own <h1>
       (`BUSINESS LESSON 5`), which names the book, not the lesson. */
    const all = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
    if (!all.length) return slug;
    const m = all[all.length - 1];
    const text = m[1].replace(/<[^>]*>/g, ' ')
      .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (all, e) => {
        if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
        return ENTITIES[e.toLowerCase()] !== undefined ? ENTITIES[e.toLowerCase()] : all;
      })
      .replace(/\s+/g, ' ').replace(/\s+([,;:.!?])/g, '$1').trim();
    return text || slug;
  }
  for (const meta of TRACK_TABLE) {
    const track = meta.name;
    const dir = path.join(ROOT, meta.dir);
    const entries = [];
    /* a track this run was not asked about is neither rebuilt nor read */
    if (ONLY && track !== ONLY) { manifest[track] = PREV[track] || []; continue; }
    const pageDir = lessonDir(track);
    if (fs.existsSync(pageDir)) {
      for (const name of fs.readdirSync(pageDir)) {
        /* A WIP page can be present beside the finished page while a pass is in flight. It must never
           appear in lessons.json, even though `_wip` fits the same lesson-number pattern. */
        if (/(?:^|[-_])wip(?:[-_.]|$)/i.test(name)) continue;
        /* THE FILENAME IS THE ADDRESS: `lesson<N>-<Title>.html` decides the number and the file served. The
           headline inside the page is the name. No other page is read — the stylesheet stamp at the foot of
           this file is the one edit the build makes inside a page. */
        const m = name.match(LESSON_NAME);
        if (!m) continue;
        const n = Number(m[1]);
        const slug = m[2] ? m[2].replace(/-+/g, ' ').trim() : '';
        /* the address is the page's path under the track: `lessons/lesson7-….html` */
        const rel = path.relative(dir, path.join(pageDir, name)).split(path.sep).join('/');
        entries.push({ n, title: pageTitle(path.join(pageDir, name), slug || 'Lesson ' + n), file: rel });
      }
    }
    entries.sort((a, b) => a.n - b.n);
    /* THE INDEX IS A SEQUENCE, NOT A NUMBER LINE. A track halfway through regeneration can hold lesson 4 and
       lesson 22 and nothing between: the menu shows them as 01 and 02 and the student walks them in order.
       `i` is the position in that sequence, `n` is the page's own number from its filename, `file` is its
       address — and nothing else in the site has to know that 5..21 are absent. */
    entries.forEach((e, k) => { e.i = k + 1; });
    manifest[track] = entries;

  }

  const summary = Object.fromEntries(Object.entries(manifest).map(([k, v]) => [k, v.length]));
  const wroteLessons = emit('lessons.json', JSON.stringify(manifest, null, 2) + '\n');

  // tracks.json is what index.html reads to name and paint each track, so the page holds no track name of
  // its own. No count travels here: a track's size is lessons.json's own array, and a copy can only drift.
  // It changes ONLY when the table above changes — adding a lesson never touches it.
  const trackList = TRACK_TABLE.map(m => ({ name: m.name, label: m.label, icon: m.icon, order: m.order }));
  const wroteTracks = emit('tracks.json', JSON.stringify(trackList, null, 2) + '\n');

  // The stylesheet's version stamp is BAKED INTO EVERY PAGE by this build, never applied at runtime. It used to
  // be swapped in by JS at load, which changed <link>.href while the first fetch was still in flight: the browser
  // aborted and restarted the fetch, painted the document unstyled, then repainted — the page "decomposed", the
  // logo flashed left, and it redrew centred (owner report 2026-11-09). A href present in the HTML is
  // render-blocking, so there is nothing to paint early. The stamp is the file's own hash, so it changes exactly
  // when style.css changes, and a stale stamp is a harness failure rather than an invisible cache miss.
  // The hash is taken over the LF text: the checkout's line endings are not the sheet's content, and a Windows
  // CRLF copy must stamp the same URL a Linux copy does.
  const cssText = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8').replace(/\r\n/g, '\n');
  const cssHash = createHash('sha256').update(cssText).digest('hex').slice(0, 10);
  const cssUrl = 'style.css?v=' + cssHash;
  const linkRe = /<link rel="stylesheet" href="((?:\.\.\/)*)style\.css(?:\?v=[0-9a-f]*)?"/;
  // The solver is stamped the same way: a cached content-equalizer.js would leave a page hidden
  // waiting for a script that never ran, and a changed solver would measure against the widths it
  // wrote last time.
  const jsText = fs.readFileSync(path.join(ROOT, 'engines', 'content-equalizer.js'), 'utf8').replace(/\r\n/g, '\n');
  const jsHash = createHash('sha256').update(jsText).digest('hex').slice(0, 10);
  const jsUrl = 'content-equalizer.js?v=' + jsHash;
  const scriptRe = /<script src="((?:\.\.\/)*(?:engines\/)?)content-equalizer\.js(?:\?v=[0-9a-f]*)?"/;
  /* every page that links the sheet carries the same stamp: the root pages draw the menu and the map, and a
     lesson page must not keep a cached sheet after the sheet changes. The manifest cannot list every page —
     a lesson folder may hold pages the book does not list — so the rest are found in the tree. */
  const stampedPages = new Set(ONLY ? [] : ['index.html', '_shell.html']);
  if (!ONLY) for (const [track, entries] of Object.entries(manifest)) {
    for (const entry of entries) stampedPages.add(track + '/' + entry.file);
  }
  function walkHtml(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (e.name[0] === '.' || e.name === 'node_modules' || e.name === 'qa' || e.name === 'assets'
          || e.name === 'generation' || e.name === 'engines' || e.name === 'tools'
          || e.name === 'tests' || e.name === 'batch logs' || e.name === 'logs'
          || e.name === 'prompts' || e.name === 'data' || e.name === 'scripts') continue;
        walkHtml(path.join(dir, e.name), out);
      } else if (/\.html$/i.test(e.name) && !/(?:^|[-_])wip(?:[-_.]|$)/i.test(e.name)) {
          out.push(path.join(dir, e.name));
        }
    }
    return out;
  }
  if (!ONLY) for (const file of walkHtml(ROOT)) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (stampedPages.has(rel)) continue;
    if (/\.old\.html$/i.test(rel)) continue;
    if (!/<link rel="stylesheet" href="(?:\.\.\/)?style\.css/.test(fs.readFileSync(file, 'utf8'))) continue;
    stampedPages.add(rel);
  }
  let stamped = 0;
  for (const page of stampedPages) {
    const pagePath = path.join(ROOT, page);
    if (!fs.existsSync(pagePath)) continue;
    const htmlNow = fs.readFileSync(pagePath, 'utf8');
    const link = htmlNow.match(linkRe);
    if (!link) {
      drift.push(page + ' (no stylesheet link)');
      badExit = 1;
      continue;
    }
    let next = htmlNow;
    let changed = false;
    const wanted = '<link rel="stylesheet" href="' + link[1] + cssUrl + '"';
    if (link[0] !== wanted) { next = next.replace(linkRe, wanted); changed = true; }
    const script = next.match(scriptRe);
    if (script) {
      const jsWanted = '<script src="' + script[1] + jsUrl + '"';
      if (script[0] !== jsWanted) { next = next.replace(scriptRe, jsWanted); changed = true; }
    }
    if (changed && emit(page, next)) stamped++;
  }
  if (!CHECK && stamped) console.log(stamped + ' page link(s) stamped -> ' + cssUrl + ' / ' + jsUrl);

  if (CHECK) {
    if (drift.length) {
      console.error('index --check: OUT OF DATE -> ' + drift.join(', '));
      console.error('run: npm run build:lessons   then commit the result (these files are served, not built at deploy)');
      return 1;
    }
    return badExit;
  }
  if (wroteLessons) console.log('lessons.json written: ' + JSON.stringify(summary));
  if (wroteTracks) console.log('tracks.json written: ' + trackList.map(t => t.name + ' "' + t.label + '"').join(', '));
  if (!wroteLessons && !wroteTracks) console.log('lessons.json and tracks.json already correct — nothing written');

  if (!CHECK) {
    try {
      const cache = path.join(ROOT, '.cache');
      fs.mkdirSync(cache, { recursive: true });
      fs.writeFileSync(path.join(cache, 'build-index-touched.json'), JSON.stringify(touched), 'utf8');
    } catch (e) { /* an unwritable cache must not fail the build */ }
  }
  return badExit;
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry && entry === path.resolve(fileURLToPath(import.meta.url))) {
  const code = index({ argv: process.argv.slice(2) });
  process.exitCode = code || 0;
}