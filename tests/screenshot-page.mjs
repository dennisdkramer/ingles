/* =====================================================================================
   [SHOT] — Capture .content-area in model-readable slices.

   node tests/screenshot-page.mjs <page> [--out=.cache/screenshots] [--width=1200] [--height=1300]

   Opens the page in headless Chrome through Puppeteer, lifts the login gate, waits
   for fonts and layout, then captures the .content-area from its top-left edge
   in vertical slices. Prints one absolute PNG path per line so a CLI agent or
   this workspace can read the images directly.
   ===================================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const arg = argv.find(item => item.startsWith('--' + name + '='));
  return arg ? arg.slice(name.length + 3) : fallback;
};

const pageArg = argv.find(arg => !arg.startsWith('--'));
if (!pageArg) {
  console.error('shot: name a page. node tests/screenshot-page.mjs tracks/Kids/lessons/lesson_15.html');
  process.exit(1);
}
const rel = pageArg.replace(/\\/g, '/').replace(/^\.?\//, '');
const src = path.join(ROOT, rel);
if (!fs.existsSync(src)) {
  console.error('shot: no such page: ' + rel);
  process.exit(1);
}

const WIDTH = Number(flag('width', '1200')) || 1200;
const HEIGHT = Number(flag('height', '1300')) || 1300;
const OUT = path.resolve(ROOT, flag('out', '.cache/screenshots'));
const LABEL = flag('label', path.basename(rel).replace(/\.html?$/i, ''));
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
fs.mkdirSync(OUT, { recursive: true });

const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.json': 'application/json', '.woff2': 'font/woff2',
};
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Content-Length': stat.size,
    });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

let browser;
try {
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--mute-audio', '--hide-scrollbars', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => { window.OPEN = true; });
  const url = `http://127.0.0.1:${server.address().port}/${encodeURI(rel)}?v=${Date.now()}`;
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.evaluate(async () => {
    if (document.fonts) await document.fonts.ready;
    if (window.EqualizeRows && typeof window.EqualizeRows.run === 'function') window.EqualizeRows.run();
  });
  await new Promise(resolve => setTimeout(resolve, 2000));

  const box = await page.evaluate(() => {
    const element = document.querySelector('.content-area');
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
    };
  });
  if (!box || box.width <= 0 || box.height <= 0) {
    throw new Error('no measurable .content-area');
  }

  for (const name of fs.readdirSync(OUT)) {
    if (name.startsWith(LABEL + '-') && name.endsWith('.png')) {
      fs.unlinkSync(path.join(OUT, name));
    }
  }

  const width = Math.min(WIDTH, Math.floor(box.width));
  const count = Math.max(1, Math.ceil(box.height / HEIGHT));
  const client = await page.createCDPSession();
  await client.send('Page.enable');
  for (let index = 0; index < count; index++) {
    const y = box.y + index * HEIGHT;
    const height = Math.min(HEIGHT, box.y + box.height - y);
    const file = path.join(OUT, `${LABEL}-${index + 1}.png`);
    const shot = await client.send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: box.x, y, width, height, scale: 1 },
      captureBeyondViewport: true,
    });
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log(file);
  }
} catch (error) {
  console.error('shot: ' + error.message);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.close();
}
