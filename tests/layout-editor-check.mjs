/**
 * tests/layout-editor-check.mjs — a DEVELOPMENT PROBE for the current layout editor.
 *
 * It does not encode the editor's current row classes, block wrappers or level markup: those change
 * with the editor, and a test that freezes them goes stale and stops being useful. The page is driven
 * through real pointer events, then checked for properties that must survive a markup change:
 *
 *   - no authored text disappears;
 *   - a row is never nested directly in another row, and the fixture's depth envelope is not exceeded;
 *   - a row does not exceed the fixture's cell cap;
 *   - an accepted gesture changes the DOM, while a refused drop leaves it exactly alone;
 *   - undo restores the exact DOM.
 *
 * A failure is a reason to inspect the editor against its own guidance, not a command to preserve an
 * old shape. Update this probe only when the interaction or invariant changes, not when serialization
 * changes.
 *
 * Why a browser: `pick()` asks `document.elementFromPoint(x, y)`, so jsdom cannot answer it.
 *
 *   node tests/layout-editor-check.mjs
 *   $env:CHROME="C:\\path\\to\\chrome.exe"   override the browser
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FIXTURE = 'tests/fixtures/rows3.html';

function launch(profile) {
  const args = ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--window-size=1400,1000', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-sync', '--disable-extensions',
    '--allow-file-access-from-files', '--mute-audio', 'about:blank'];
  const proc = spawn(CHROME, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('chrome did not start:\n' + buf)), 20000);
    proc.stderr.on('data', d => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve({ proc, ws: m[1] }); }
    });
    proc.on('error', e => { clearTimeout(timer); reject(e); });
  });
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const c = { ws, id: 0, waiters: new Map(),
      send(method, params = {}, sessionId) {
        const id = ++c.id;
        return new Promise((res, rej) => {
          const timer = setTimeout(() => {
            if (c.waiters.has(id)) { c.waiters.delete(id); rej(new Error('CDP timeout: ' + method)); }
          }, 30000);
          c.waiters.set(id, { res, rej, method, timer });
          ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
        });
      } };
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      const w = m.id && c.waiters.get(m.id);
      if (!w) return;
      clearTimeout(w.timer);
      c.waiters.delete(m.id);
      m.error ? w.rej(new Error(w.method + ': ' + JSON.stringify(m.error))) : w.res(m.result);
    });
    ws.addEventListener('error', e => reject(new Error('ws: ' + (e.message || ''))));
    ws.addEventListener('open', () => resolve(c));
  });
}

/* ---- the page side: pointer gestures, generic invariants, and undo ----------------------------- */
const PROBE = `(function () {
  var CA = document.querySelector('.content-area');
  if (!window.LayoutEditor) return JSON.stringify({ fatal: 'engines/layout-editor.js did not load' });
  var E = window.LayoutEditor;
  E.enable();
  window.__LAYOUT_DEBUG = true;          /* record what pick() decided, for a failing assertion */
  var res = [];
  function ok(name, cond, detail) { res.push({ name: name, ok: !!cond, detail: detail || '' }); }
  function R(id) { var e = document.getElementById(id); return e ? e.getBoundingClientRect() : null; }
  function ev(t, x, y, buttons) {
    return new PointerEvent(t, { bubbles: true, cancelable: true, button: 0,
      buttons: buttons === undefined ? 1 : buttons, shiftKey: true, pointerId: 1,
      pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y });
  }
  function drag(from, x0, y0, x1, y1) {
    from.dispatchEvent(ev('pointerdown', x0, y0, 1));
    window.dispatchEvent(ev('pointermove', (x0 + x1) / 2, (y0 + y1) / 2, 1));
    window.dispatchEvent(ev('pointermove', x1, y1, 1));
    window.dispatchEvent(ev('pointerup', x1, y1, 0));
  }
  /* A row may sit in a cell or in a block wrapper; the probe does not freeze which serializer shape.
     It checks the consequences common to both: no direct row-in-row nesting, no depth beyond the
     fixture's envelope, and no row wider than the envelope's cap. */
  /* THE PAGE, NOT ITS INDENTATION. A move takes the node out of the line it stood on and leaves the
     whitespace text around it where it was, so undo brings the same nodes back beside slightly more
     blank space. Every whitespace-only text node is dropped from BOTH sides before comparing (a clone
     is stripped, the live page is not), so what is compared is the structure and the attributes —
     which is what this harness claims, and the save's own formatting rules own the indentation. */
  function snap() {
    var c = CA.cloneNode(true);
    (function strip(n) {
      for (var k = n.firstChild; k; ) {
        var next = k.nextSibling;
        if (k.nodeType === 3) { if (!k.data.trim()) n.removeChild(k); }
        else if (k.nodeType === 1) strip(k);
        k = next;
      }
    })(c);
    return c.innerHTML;
  }
  /* every scenario is scrolled into the viewport before it is read: elementFromPoint answers nothing
     for a point below the fold, and a drop that "did not land" for that reason would be a fake pass */
  function view(id) { var e = document.getElementById(id); if (e) e.scrollIntoView({ block: 'center' }); return e; }
  function diff(a, b) {
    var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (i === a.length && i === b.length) return 'identical';
    return '@' + i + ' was «' + a.slice(i, i + 70) + '» now «' + b.slice(i, i + 70) + '»';
  }

  /* ---- THE INVARIANTS, NOT THE MARKUP -------------------------------------------------------
     This probe deliberately does not know what row classes or block wrappers a current editor writes.
     That is the editor's own business and the classes change with it. It instead checks what must be
     true however the editor chooses to serialize a drop: no authored content is lost, a row never
     nests directly in another row, the depth the fixture started with is not exceeded, a row does not
     grow past the fixture's cap, and undo restores the exact DOM. The limits are read off the fixture
     at load, so the probe follows the current structural vocabulary instead of freezing an old one. */
  function depthOfPage() {
    var max = 0;
    [].forEach.call(CA.querySelectorAll('.rows'), function (r) {
      var d = 0;
      for (var p = r; p && p !== CA; p = p.parentElement)
        if (p.classList && p.classList.contains('rows')) d++;
      if (d > max) max = d;
    });
    return max;
  }
  function widestRow() {
    var max = 1;
    [].forEach.call(CA.querySelectorAll('.rows'), function (r) {
      if (r.children.length > max) max = r.children.length;
    });
    return max;
  }
  var MAX_DEPTH = depthOfPage();
  var MAX_CELLS = widestRow();
  function textSig() {
    var w = document.createTreeWalker(CA, NodeFilter.SHOW_TEXT, null, false);
    var out = [];
    while (w.nextNode()) {
      var t = w.currentNode.nodeValue.replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
    }
    return JSON.stringify(out.sort());
  }
  function invariantErrors() {
    var errs = [];
    [].forEach.call(CA.querySelectorAll('.rows'), function (r) {
      var d = 0;
      for (var p = r; p && p !== CA; p = p.parentElement)
        if (p.classList && p.classList.contains('rows')) d++;
      if (d > MAX_DEPTH) errs.push('row depth ' + d + ' exceeds fixture depth ' + MAX_DEPTH);
      var parent = r.parentElement;
      if (parent && parent.classList.contains('rows')) errs.push('a row is nested directly inside a row');
      /* A row may sit in a cell or a block wrapper: the editor's own block shape changes with it. */
      if (r.children.length > MAX_CELLS)
        errs.push('a row holds ' + r.children.length + ' cells, over the cap of ' + MAX_CELLS);
      [].forEach.call(r.children, function (c) {
        if (c.classList && c.classList.contains('rows')) errs.push('a row is a direct child of a row');
      });
    });
    return errs;
  }
  function mark() { return { snap: snap(), text: textSig() }; }
  function invariants(tag) {
    var errs = invariantErrors();
    ok(tag + ': structure stays within the editor invariants', errs.length === 0, errs.join(' | '));
  }
  function verify(tag, before) {
    var now = snap();
    ok(tag + ': the gesture changed the DOM', now !== before.snap);
    ok(tag + ': no authored text is lost', textSig() === before.text,
       'pick=' + JSON.stringify(window.__lastPick));
    invariants(tag);
  }
  function unchanged(tag, before) {
    var now = snap();
    ok(tag + ': the page is unchanged', now === before.snap, now === before.snap ? '' : diff(before.snap, now));
    ok(tag + ': no authored text is lost', textSig() === before.text);
    invariants(tag);
  }
  function undone(tag, before) {
    /* a gesture that did nothing must not pop the previous scenario's undo record */
    if (snap() === before.snap) return;
    var u = E.undo();
    var now = snap();
    ok(tag + ': undo restores the exact DOM', u && now === before.snap,
       now === before.snap ? '' : diff(before.snap, now));
    var errs = invariantErrors();
    ok(tag + ': the restored page is structurally sound', errs.length === 0, errs.join(' | '));
  }

  /* 1 — a CELL dropped on the band between two rows */
  var s1 = mark(), dc = view('dragcell'), r1 = R('r1'), dcr = R('dragcell');
  drag(dc, dcr.left + 10, dcr.bottom - 6, dcr.left + 10, r1.bottom - 14);
  verify('a cell dropped between rows', s1);
  undone('a cell dropped between rows', s1);

  /* 2 — a CELL merged into another cell */
  var s2 = mark(), mm = view('mergeme'), tgt = document.getElementById('target');
  var mmr = R('mergeme'), blk = tgt.getBoundingClientRect();
  drag(mm, mmr.left + 10, mmr.bottom - 6, blk.left + blk.width / 2, blk.bottom - 8);
  verify('a cell merged into a cell', s2);
  undone('a cell merged into a cell', s2);

  /* 3 — an ITEM dropped on the side line of another item in a cell elsewhere on the page */
  var s3 = mark(), bi = view('banditem'), bir = R('banditem');
  document.getElementById('e1').scrollIntoView({ block: 'center' });
  var e1r3 = R('e1');
  drag(bi, bir.left + 10, bir.top + 8, e1r3.left + 2, e1r3.top + e1r3.height / 2);
  verify('an item dropped on an item side line', s3);
  undone('an item dropped on an item side line', s3);

  /* 4 — an ITEM dropped in a level-3 cell's middle */
  var s4 = mark(), mi = view('miditem'), m1 = R('m1'), mir = R('miditem');
  /* aim in the lower half: the upper half is where the item already stands, so "no move" is right */
  drag(mi, mir.left + 10, mir.top + 8, m1.left + m1.width / 2, m1.top + m1.height * 0.8);
  verify('an item dropped in a level-3 cell middle', s4);
  undone('an item dropped in a level-3 cell middle', s4);

  /* 5 — A ROW GRIP starts a drag; released over nothing, the page is exactly as it was. */
  var s5 = mark();
  var grips = [].slice.call(document.querySelectorAll('.layout-grip'));
  ok('the editor exposes a row grip', grips.length > 0, 'grips=' + grips.length);
  var g0 = grips[0], r0 = g0 && g0.__row, gr0 = g0 && g0.getBoundingClientRect();
  if (g0) {
    g0.dispatchEvent(ev('pointerdown', gr0.left + 4, gr0.top + 4, 1));
    window.dispatchEvent(ev('pointermove', gr0.left + 40, gr0.top + 40, 1));
    window.dispatchEvent(ev('pointerup', gr0.left + 40, gr0.top + 40, 0));
  }
  unchanged('a grip released over nothing', s5);

  /* 5b — an item dropped on another item's edge */
  var s5b = mark(), e1 = view('e1'), e2 = view('e2');
  var e1r = e1.getBoundingClientRect(), e2r = e2.getBoundingClientRect();
  e2.dispatchEvent(ev('pointerdown', e2r.left + 10, e2r.top + 6, 1));
  window.dispatchEvent(ev('pointermove', e2r.left + 30, e2r.top + 20, 1));
  window.dispatchEvent(ev('pointermove', e1r.left + 3, e1r.top + e1r.height / 2, 1));
  window.dispatchEvent(ev('pointerup', e1r.left + 3, e1r.top + e1r.height / 2, 0));
  verify('an item dropped on an item edge', s5b);
  undone('an item dropped on an item edge', s5b);

  /* 5c — the wider part of a cell is the level-2 gesture */
  var s5c = mark(), ecell = document.getElementById('edgecell').getBoundingClientRect();
  e2.dispatchEvent(ev('pointerdown', e2r.left + 10, e2r.top + 6, 1));
  window.dispatchEvent(ev('pointermove', e2r.left + 30, e2r.top + 20, 1));
  window.dispatchEvent(ev('pointermove', ecell.left + 20, e1r.top + e1r.height / 2, 1));
  window.dispatchEvent(ev('pointerup', ecell.left + 20, e1r.top + e1r.height / 2, 0));
  verify('an item dropped on a cell edge', s5c);
  undone('an item dropped on a cell edge', s5c);
  /* 6 — SHIFT + RIGHT CLICK makes a block; undo takes it away again. */
  var s6 = mark();
  window.scrollTo(0, 0);
  var anchor = document.getElementById('stays').getBoundingClientRect();
  var blocksBefore = CA.querySelectorAll('.block').length;
  var hit = document.elementFromPoint(anchor.left + 6, anchor.bottom - 2);
  if (hit) hit.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, shiftKey: true,
    clientX: anchor.left + 6, clientY: anchor.bottom - 2 }));
  verify('Shift + right click block creation', s6);
  ok('Shift + right click adds one block', CA.querySelectorAll('.block').length === blocksBefore + 1,
     'before=' + blocksBefore + ' after=' + CA.querySelectorAll('.block').length);
  undone('Shift + right click block creation', s6);

  /* 7 — an ITEM dropped into a level-2 cell's middle */
  var s7 = mark(), e2v = view('e2'), e1r7 = R('e1'), e2r7 = R('e2');
  drag(e2v, e2r7.left + 10, e2r7.top + 6, e1r7.left + e1r7.width / 2, e1r7.top + e1r7.height / 2);
  verify('an item dropped into a level-2 cell', s7);
  undone('an item dropped into a level-2 cell', s7);

  /* 8 — A CELL DROPPED INTO A LEVEL-3 ROW'S OWN GAP joins that row. Two arrivals take a two-cell row
     to four; a third is refused at the cap. This is the cell gesture, not the item-edge gesture, and
     it does not assert what wrapper the row gives the arrival. */
  function rowGap(row) {
    var cells = [].slice.call(row.children);
    var a = cells[cells.length - 2].getBoundingClientRect();
    var b = cells[cells.length - 1].getBoundingClientRect();
    return { x: (a.right + b.left) / 2, y: (a.top + a.bottom + b.top + b.bottom) / 4 };
  }
  function cellIntoRow(id, row) {
    var source = view(id);
    row.scrollIntoView({ block: 'center' });
    var s = R(id), g = rowGap(row);
    drag(source, s.left + 10, s.top + 8, g.x, g.y);
  }
  var s8 = mark(), row8 = document.getElementById('l3');
  cellIntoRow('q1', row8);
  verify('a third cell in a level-3 row', s8);
  ok('the third cell joined the target row',
     row8.children.length === 3 && row8.contains(document.getElementById('q1')),
     'cells=' + row8.children.length);

  var s8second = mark();
  cellIntoRow('q2', row8);
  verify('a fourth cell in a level-3 row', s8second);
  ok('the fourth cell joined the target row',
     row8.children.length === 4 && row8.contains(document.getElementById('q2')),
     'cells=' + row8.children.length);

  var s8b = mark();
  cellIntoRow('q3', row8);
  unchanged('a fifth cell in a level-3 row is refused', s8b);
  ok('the refused cell stayed in its own row',
     document.getElementById('l3full').contains(document.getElementById('q3')),
     'target cells=' + row8.children.length);
  undone('a fourth cell in a level-3 row', s8second);
  undone('a third cell in a level-3 row', s8);
  /* 9 — over a block body the out key steps the same pointer out one row level */
  var s9 = mark(), l9el = view('left'), l9r = R('left'), wide9 = R('wide'), inner9 = R('innercell');
  var dropX = wide9.right - Math.min(200, Math.round(wide9.width * 0.2)) + 6;
  var dropY = inner9.top + inner9.height / 2;
  l9el.dispatchEvent(ev('pointerdown', l9r.left + 10, l9r.top + 8, 1));
  window.dispatchEvent(ev('pointermove', l9r.left + 40, l9r.top + 20, 1));
  window.dispatchEvent(ev('pointermove', dropX, dropY, 1));
  var lineDeep = (document.querySelector('.layout-line') || {}).className || '';
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '[', bubbles: true }));
  var lineOut = (document.querySelector('.layout-line') || {}).className || '';
  var chip9 = (document.querySelector('.layout-chip') || {}).textContent || '';
  window.dispatchEvent(ev("pointerup", dropX, dropY, 0));
  verify('the out key stepping out from a block body', s9);
  ok('the out key changes the proposed drop level', lineDeep !== lineOut,
     'default=' + lineDeep + ' stepped=' + lineOut + ' chip=' + chip9);
  undone('the out key stepping out from a block body', s9);

  /* 10 — a line already at its cap refuses the drop and leaves the page alone */
  var s10 = mark(), s1el = view('s1'), s1r = R('s1'), f2r = R('f2');
  var gapX = f2r.left - 6, gapY = f2r.top + f2r.height / 2;
  s1el.dispatchEvent(ev('pointerdown', s1r.left + 10, s1r.top + 8, 1));
  window.dispatchEvent(ev('pointermove', s1r.left + 40, s1r.top + 16, 1));
  window.dispatchEvent(ev('pointermove', gapX, gapY, 1));
  window.dispatchEvent(ev('pointerup', gapX, gapY, 0));
  unchanged('a drop refused at the column cap', s10);
  /* 11 — A SECTION HEADING IS SELECTED BY A SHIFT PRESS, deleted from the panel, and undone. */
  var s11 = mark(), h11 = CA.querySelector('h2'), h11r = h11.getBoundingClientRect();
  h11.scrollIntoView({ block: 'center' });
  h11r = h11.getBoundingClientRect();
  h11.dispatchEvent(ev('pointerdown', h11r.left + 12, h11r.top + 8, 1));
  var del11 = document.querySelector('.layout-panel [data-act="del"]');
  ok('a shift press on a section heading selects it, and the panel may delete it',
     !!del11 && !del11.disabled && h11.hasAttribute('data-layout-sel'),
     'selected=' + h11.hasAttribute('data-layout-sel') + ' delete-disabled=' + (del11 && del11.disabled));
  if (del11) del11.click();
  ok('the panel deletes the heading, and only the heading',
     !h11.isConnected && CA.querySelectorAll('h2').length > 0,
     'connected=' + h11.isConnected + ' h2s=' + CA.querySelectorAll('h2').length);
  invariants('heading deletion');
  E.undo();
  ok('undo puts the heading back', h11.isConnected && snap() === s11.snap,
     'connected=' + h11.isConnected + ' ' + (snap() === s11.snap ? '' : diff(s11.snap, snap())));
  invariants('heading undo');

  /* 12 — A HEADING PASTED IN LANDS AS A HEADING: cleaned to the page's own vocabulary, placed where a
     section may start, and recorded so one undo takes it out. */
  var s12 = mark(), p12 = CA.querySelector('p');
  var r12 = E.pasteHeading('<h2 class="junk"><b>Pasted</b> heading</h2>', p12);
  var made12 = [].filter.call(CA.children, function (n) {
    return n.tagName === 'H2' && /Pasted heading/.test(n.textContent || '');
  })[0];
  ok('a pasted heading becomes a section heading, cleaned of its own class',
     r12 === true && !!made12 && !made12.getAttribute('class') && made12.innerHTML.indexOf('<b>Pasted</b>') === 0,
     'ok=' + r12 + ' found=' + !!made12 + ' class=' + (made12 && made12.getAttribute('class'))
     + ' html=' + (made12 && made12.innerHTML.slice(0, 60)));
  ok('the pasted heading stands where a section may start, before the next one',
     !!made12 && made12.nextElementSibling && (made12.nextElementSibling.tagName === 'H2' || made12.nextElementSibling.tagName === 'H1'),
     'next=' + (made12 && made12.nextElementSibling && made12.nextElementSibling.tagName));
  invariants('heading paste');
  E.undo();
  ok('undo takes the pasted heading out', !made12.isConnected && snap() === s12.snap,
     'connected=' + (made12 && made12.isConnected) + ' ' + (snap() === s12.snap ? '' : diff(s12.snap, snap())));
  invariants('pasted heading undo');

  /* 13 — A PARAGRAPH IS ITS OWN SELECTION: the press picks the paragraph, not the cell it stands in,
     so the panel deletes the paragraph and its emptied cell. The width actions still write to the cell. */
  var s13 = mark(), p13 = view('innercell').querySelector('p'), p13r = p13.getBoundingClientRect();
  p13.dispatchEvent(ev('pointerdown', p13r.left + 8, p13r.top + 6, 1));
  window.dispatchEvent(ev('pointerup', p13r.left + 8, p13r.top + 6, 0));   /* a press that never travelled */
  var del13 = document.querySelector('.layout-panel [data-act="del"]');
  var half13 = document.querySelector('.layout-panel [data-act="half"]');
  ok('a press on a paragraph selects the paragraph, and its cell keeps the width actions',
     !!del13 && !del13.disabled && p13.hasAttribute('data-layout-sel') && !!half13 && !half13.disabled,
     'selected=' + p13.hasAttribute('data-layout-sel') + ' delete-disabled=' + (del13 && del13.disabled)
     + ' half-disabled=' + (half13 && half13.disabled));
  if (del13) del13.click();
  ok('the panel deletes the paragraph, and the cell it emptied goes with it',
     !document.querySelector('#innercell p') && !document.getElementById('innercell') && !!document.getElementById('wide'),
     'p=' + !!document.querySelector('#innercell p') + ' cell=' + !!document.getElementById('innercell')
     + ' block=' + !!document.getElementById('wide'));
  invariants('paragraph deletion');
  E.undo();
  ok('undo puts the paragraph back', !!document.querySelector('#innercell p') && snap() === s13.snap,
     'p=' + !!document.querySelector('#innercell p') + ' ' + (snap() === s13.snap ? '' : diff(s13.snap, snap())));
  invariants('paragraph undo');

  E.disable();
  return JSON.stringify({ res: res });
})()`;


/* ---- drive it ---------------------------------------------------------------------------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ingles-rows3-'));
let chrome, cdp;
try {
  chrome = await launch(profile);
  cdp = await connect(chrome.ws);
  const { targetInfos } = await cdp.send('Target.getTargets');
  const page = targetInfos.find(t => t.type === 'page');
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
  const ses = (m, p) => cdp.send(m, p, sessionId);
  await ses('Page.enable');
  await ses('Runtime.enable');
  await ses('Page.navigate', { url: pathToFileURL(path.join(ROOT, FIXTURE)).href });

  let ready = false;
  for (let i = 0; i < 40 && !ready; i++) {
    await sleep(200);
    const r = await ses('Runtime.evaluate', {
      expression: '!!(window.LayoutEditor && document.getElementById("dragcell"))', returnByValue: true });
    ready = r.result.value === true;
  }
  if (!ready) { console.log('✗ the fixture never loaded: ' + FIXTURE); process.exitCode = 1; }
  else {
    const r = await ses('Runtime.evaluate', { expression: PROBE, returnByValue: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      console.log('✗ the probe threw: ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text));
      process.exitCode = 1;
    } else {
      const out = JSON.parse(r.result.value);
      if (out.fatal) { console.log('✗ ' + out.fatal); process.exitCode = 1; }
      else {
        console.log('layout editor probe — pointer gestures, generic invariants, and undo');
        for (const t of out.res) console.log(`  ${t.ok ? 'ok  ' : 'FAIL'} ${t.name}${t.ok || !t.detail ? '' : ' — ' + t.detail}`);
        const bad = out.res.filter(t => !t.ok).length;
        console.log(bad ? `\n${bad} of ${out.res.length} failed` : `\n✅ ${out.res.length}/${out.res.length} pass`);
        process.exitCode = bad ? 1 : 0;
      }
    }
  }
} catch (e) {
  console.log('✗ ' + e.message);
  console.log('  set $env:CHROME="C:\\path\\to\\chrome.exe" and try again');
  process.exitCode = 1;
} finally {
  try { if (cdp) { for (const w of cdp.waiters.values()) clearTimeout(w.timer); cdp.waiters.clear(); cdp.ws.close(); } } catch (e) { }
  try { chrome && chrome.proc.kill(); } catch (e) { }
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { }
}

