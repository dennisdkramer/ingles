/* temp: what the LIVE page shows — each block's rendered letter, its heading, its section, its box */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chromePath } from '../qa/checks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rel = process.argv[2];
const tmpRel = path.posix.join(path.posix.dirname(rel), '_d_' + path.posix.basename(rel));
fs.writeFileSync(path.join(ROOT, tmpRel), fs.readFileSync(path.join(ROOT, rel), 'utf8'));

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
const profile = path.join(process.env.TEMP || '/tmp', 'd-' + Date.now());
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
  document.querySelectorAll('.block').forEach((b, i) => {
    const h = b.querySelector('h3');
    let h2 = null;
    for (let p = b; p; p = p.parentElement) { const t = p.querySelector(':scope > h2'); if (t) { h2 = t.textContent.trim(); break; } }
    const r = b.getBoundingClientRect();
    out.push({ i: i + 1, head: h ? h.textContent.trim().slice(0, 34) : '(no h3)',
      h2: h2 ? h2.slice(0, 30) : '-', y: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width) });
  });
  return JSON.stringify(out);
})()`;
/* The letter is drawn by `h3::before{content:counter(blk,upper-alpha)}` and `getComputedStyle`
   returns the unresolved `counter(…)`. So the counter is walked HERE, over the live DOM in document
   order — the same nodes and the same reset/skip rules the sheet applies, not a count of the source
   file. A heading takes no letter when the sheet gives it `counter-increment:none`: a
   `.block[data-step]>h3`, or a `h3` that is a direct child of `.content-area`. */
const counter = `(() => {
  let n = 0;
  const out = [];
  document.querySelectorAll('h2, h3').forEach(el => {
    if (el.tagName === 'H2') { n = 0; return; }
    const p = el.parentElement;
    const skip = p.matches('.block[data-step]') || p.classList.contains('content-area');
    if (skip) { out.push(el.textContent.trim().slice(0, 26) + '   (no letter)'); return; }
    n++;
    out.push(String.fromCharCode(64 + n) + '  ' + el.textContent.trim().slice(0, 26) +
      (el.parentElement.classList.contains('block') ? '' : '   <-- not a block'));
  });
  return JSON.stringify(out);
})()`;
const ev2 = await send('Runtime.evaluate', { expression: counter, returnByValue: true });
console.log('letters by DOM order:');
for (const l of JSON.parse(ev2.result.result.value)) console.log('  ' + l);
console.log('blocks:');

const ev = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
const blocks = JSON.parse(ev.result.result.value);
for (const b of blocks)
  console.log(String(b.i).padStart(2), b.head.padEnd(34), '|', b.h2.padEnd(30), '| y' + String(b.y).padStart(5), b.w + 'x' + b.h);
for (const b of blocks)
  console.log((b.letter || '·').padEnd(3), String(b.i).padStart(2), b.head.padEnd(34), '|', b.h2.padEnd(30), '| y' + String(b.y).padStart(5), b.w + 'x' + b.h);

try { fs.unlinkSync(path.join(ROOT, tmpRel)); } catch { }
ws.close(); chrome.kill(); srv.close();
