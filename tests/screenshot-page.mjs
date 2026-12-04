/* =====================================================================================
   [SHOT] — LOOK AT THE PAGE YOU BUILT.

   The static rules read the source and `check2` boots the engines, and neither has a width: a page
   whose teaching section had collapsed into a 218px ribbon passed both, printed no uneven row, and
   was committed. Nothing on this site can tell you what a page looks like except a screenshot of it,
   so this writes one.

   node tests/screenshot-page.mjs <page> [--widths=1440] [--slice=1500] [--label=<name>] [--out=logs] [--open=0]

   THE SHEET IS A FIXED 1400px WIDE (style.css:890, `.page-container{width:1400px}`), so 1440 is the
   one width at which the whole page is seen: a narrower width crops the sheet's right edge instead of
   reflowing it, and a shot taken at one reads as a defect in the page. A wider width only adds margin.

   It serves the repo root, opens the page in Chrome at each width, and RELOADS between widths — a
   device-metrics override alone reflows nothing, which is how a set of 390px screenshots came out
   identical to the 1280px ones — then writes full-page slices to the output folder.
   A track page is opened with the login gate lifted (`window.OPEN`), because a screenshot of a
   locked page shows the lock. The page itself is never edited: the copy is temporary and is deleted.
   ===================================================================================== */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chromePath } from '../generation/checks/lesson-page-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const argv = process.argv.slice(2);
const flag = (n, d) => { const a = argv.find(s => s.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };

const page = argv.find(a => !a.startsWith('--'));
if (!page) {
  console.error('shot: name a page.  node tests/screenshot-page.mjs kids/lessons/lesson_06.html');
  process.exit(1);
}
const rel = page.replace(/\\/g, '/').replace(/^\.?\//, '');
const src = path.join(ROOT, rel);
if (!fs.existsSync(src)) { console.error('shot: no such page: ' + rel); process.exit(1); }

const WIDTHS = flag('widths', '1440').split(',').map(Number).filter(Boolean);
const SLICE = Number(flag('slice', '1500')) || 1500;
const OUT = path.join(ROOT, flag('out', '.cache/screenshots'));
const LABEL = flag('label', path.basename(rel).replace(/\.html?$/i, ''));
const OPEN = flag('open', '1') !== '0';
fs.mkdirSync(OUT, { recursive: true });

/* the copy that is opened: same folder, so every relative asset still resolves */
const tmpRel = path.posix.join(path.posix.dirname(rel), '_shot_' + path.basename(rel));
const tmp = path.join(ROOT, tmpRel);
let html = fs.readFileSync(src, 'utf8');
if (OPEN) {
  if (/const BACKPACK=/.test(html)) html = html.replace('const BACKPACK=', 'window.OPEN=true;\nconst BACKPACK=');
  else console.log('shot: no login gate in this page — opened as it stands');
}
fs.writeFileSync(tmp, html);

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const fp = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.stat(fp, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(fp).pipe(res);
  });
});
const port = await new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));

const profile = path.join(process.env.TEMP || '/tmp', 'shot-' + Date.now());
const chrome = spawn(chromePath(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--mute-audio',
  '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0',
  '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });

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
  } catch { /* not up yet */ }
}
const done = () => { try { ws.close(); } catch { } chrome.kill(); srv.close(); try { fs.unlinkSync(tmp); } catch { } };
if (!wsUrl) { console.error('shot: chrome did not open a DevTools endpoint'); done(); process.exit(1); }

const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send('Page.enable');
await send('Runtime.enable');

const url = 'http://127.0.0.1:' + port + '/' + tmpRel + '?v=' + Date.now();
for (const w of WIDTHS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 600 });
  /* a fresh navigate per width, and the page measured after it: the override alone does not reflow */
  await send('Page.navigate', { url: url + '&w=' + w });
  await sleep(3000);
  const r = await send('Runtime.evaluate', {
    expression: 'JSON.stringify({h:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)})',
    returnByValue: true });
  const h = JSON.parse(r.result.result.value).h;
  const n = Math.max(1, Math.ceil(h / SLICE));
  for (let i = 0; i < n; i++) {
    const y = i * SLICE, ch = Math.min(SLICE, h - y);
    const c = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: y, width: w, height: ch, scale: 1 }, captureBeyondViewport: true });
    const file = path.join(OUT, LABEL + '-w' + w + '-' + (i + 1) + '.png');
    fs.writeFileSync(file, Buffer.from(c.result.data, 'base64'));
    console.log('  ' + path.relative(ROOT, file).replace(/\\/g, '/') + '  ' + w + 'x' + Math.round(ch) + '  (' + (i + 1) + '/' + n + ')');
  }
}
console.log('shot: ' + rel + ' at ' + WIDTHS.join(' and ') + 'px');
done();
