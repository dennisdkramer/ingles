/* temp: print the geometry and the justification of every .qitem on a page */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chromePath } from '../qa/checks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rel = process.argv[2];
const tmpRel = path.posix.join(path.posix.dirname(rel), '_m_' + path.posix.basename(rel));
/* a track page is behind the login gate: a measurement of the lock is not a measurement of the page */
let html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
if (/const BACKPACK=/.test(html)) html = html.replace('const BACKPACK=', 'window.OPEN=true;\nconst BACKPACK=');
fs.writeFileSync(path.join(ROOT, tmpRel), html);

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.mp4': 'video/mp4' };
const srv = http.createServer((req, res) => {
  const fp = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.stat(fp, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Content-Length': st.size });
    fs.createReadStream(fp).pipe(res);
  });
});
const port = await new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const profile = path.join(process.env.TEMP || '/tmp', 'm-' + Date.now());
const chrome = spawn(chromePath(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--mute-audio',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
let wsUrl = null;
for (let i = 0; i < 80 && !wsUrl; i++) {
  await sleep(250);
  try {
    const f = path.join(profile, 'DevToolsActivePort');
    if (!fs.existsSync(f)) continue;
    const p = fs.readFileSync(f, 'utf8').split('\n')[0].trim();
    const list = await (await fetch('http://127.0.0.1:' + p + '/json/list')).json();
    const pg = list.find(t => t.type === 'page');
    if (pg) wsUrl = pg.webSocketDebuggerUrl;
  } catch { }
}
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const waiting = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/' + tmpRel });
await sleep(3500);
const expr = `(() => {
  const out = [];
  document.querySelectorAll('.qitem').forEach((q, i) => {
    const stem = q.querySelector('.qstem') || q.querySelector('p');
    const set = q.querySelector('.opts, .qopts');
    const b = q.getBoundingClientRect();
    const s = stem && stem.getBoundingClientRect();
    const o = set && set.getBoundingClientRect();
    const opt = set && set.querySelector('.opt');
    const ob = opt && opt.getBoundingClientRect();
    const cs = set && getComputedStyle(set);
    const blk = q.closest('.block');
    out.push({
      n: i + 1,
      snip: (q.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 46),
      block: blk ? (blk.querySelector('h3') ? blk.querySelector('h3').textContent.trim().slice(0, 22) : '?') : '(page)',
      qw: Math.round(b.width),
      stemAlign: stem ? getComputedStyle(stem).textAlign : '-',
      stemW: s ? Math.round(s.width) : 0,
      setJustify: cs ? cs.justifyContent : '-',
      setJustifyItems: cs ? cs.justifyItems : '-',
      optTextAlign: opt ? getComputedStyle(opt).textAlign : '-',
      setDisplay: cs ? cs.display : '-',
      setW: o ? Math.round(o.width) : 0,
      setLeft: o ? Math.round(o.left - b.left) : 0,
      optW: ob ? Math.round(ob.width) : 0,
      optLeft: ob ? Math.round(ob.left - (o || b).left) : 0,
      optJustify: opt ? getComputedStyle(opt).justifyContent : '-',
      layout: set ? (set.getAttribute('data-layout') || 'stack') : '-',
      cols: set ? (set.style.getPropertyValue('--cols') || '-') : '-'
    });
  });
  return JSON.stringify(out, null, 0);
})()`;
const ev = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
const rows = JSON.parse(ev.result.result.value);
for (const r of rows) console.log(JSON.stringify(r));
const ev2 = await send('Runtime.evaluate', {
  expression: `(() => {
  /* the block letter, computed the way the sheet computes it: reset at each h2, increment on each h3
     that is neither a .block[data-step] headline nor a direct child of .content-area */
  const out = []; let n = 0;
  document.querySelectorAll('h2,h3').forEach(el => {
    if (el.tagName === 'H2') { n = 0; out.push('— reset —'); return; }
    const p = el.parentElement;
    const skip = (p && p.matches('.block[data-step]')) || (p && p.classList.contains('content-area'));
    if (skip) { out.push('  (no letter) ' + el.textContent.trim().slice(0, 26)); return; }
    n++;
    const blk = el.closest('.block');
    out.push(String.fromCharCode(64 + n) + '  ' + el.textContent.trim().slice(0, 26) + (blk ? '' : '   <-- NOT A BLOCK'));
  });
  return JSON.stringify(out);
})()`, returnByValue: true });
console.log('--- blocks ---');
for (const l of JSON.parse(ev2.result.result.value)) console.log('  ' + l);

try { fs.unlinkSync(path.join(ROOT, tmpRel)); } catch { }
ws.close(); chrome.kill(); srv.close();
