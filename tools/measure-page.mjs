#!/usr/bin/env node
/* =====================================================================================
   Measure a lesson page or fragment in headless Chrome, then write the measured
   values back into the source HTML.

   node tools/measure-page.mjs pass2 <fragment-or-page.html>
   node tools/measure-page.mjs pass3 <page.html>

   pass2 (inside Pass 2):
     - measure every typed input gap (not single-letter answers) and author its --gap-w
     - wrap chunks of 4 consecutive like atom tables in a parent grouping table
     - refold an overflowing .qtable.h group to .qtable (separable function)
     - measure tables/charts/dialogs and write live w=/h= into data-info
     - author width:100% on a parent table measured at 80%+ of the content width

   pass3 (inside Pass 3, after each layout iteration):
     - re-measure tables/charts/dialogs into data-info (no gap measuring)
     - equalize authored gap widths for lone-in-container gaps sharing a table
       column or row, at the child and parent table levels
   ===================================================================================== */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const GAP_MIN = 80;

const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.json': 'application/json', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};

/* ---------- source parsing helpers (parse5 with source offsets) ---------- */

function parseSource(source) {
  return parse(source, { sourceCodeLocationInfo: true });
}

function walk(node, fn, ancestors = []) {
  if (node.tagName) fn(node, ancestors);
  const nextAncestors = node.tagName ? [...ancestors, node] : ancestors;
  for (const child of node.childNodes || []) walk(child, fn, nextAncestors);
}

function attrValue(node, name) {
  const attr = (node.attrs || []).find(a => a.name === name);
  return attr ? attr.value : null;
}

function classList(node) {
  return (attrValue(node, 'class') || '').split(/\s+/).filter(Boolean);
}

function hasClass(node, cls) {
  return classList(node).includes(cls);
}

function attrRange(node, name) {
  const loc = node.sourceCodeLocation;
  if (!loc || !loc.attrs) return null;
  return loc.attrs[name] || null;
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function applyEdits(source, edits) {
  const ordered = [...edits].sort((a, b) => {
    if (b.start !== a.start) return b.start - a.start;
    return b.end - a.end;
  });
  let out = source;
  for (const edit of ordered) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

function pushSetAttr(edits, source, node, name, value) {
  const loc = node.sourceCodeLocation;
  if (!loc) return;
  const range = attrRange(node, name);
  if (range) {
    edits.push({ start: range.startOffset, end: range.endOffset, text: `${name}="${escapeAttr(value)}"` });
    return;
  }
  const tagEnd = loc.startTag ? loc.startTag.endOffset : loc.endOffset;
  const gt = source.lastIndexOf('>', tagEnd - 1);
  if (gt < 0) return;
  const selfClose = source[gt - 1] === '/';
  const pos = selfClose ? gt - 1 : gt;
  edits.push({ start: pos, end: pos, text: ` ${name}="${escapeAttr(value)}"` });
}

function styleWith(styleText, prop, value) {
  const parts = String(styleText || '').split(';')
    .map(p => p.trim())
    .filter(Boolean)
    .filter(p => p.split(':')[0].trim().toLowerCase() !== prop.toLowerCase());
  parts.push(`${prop}:${value}`);
  return parts.join(';');
}

/* data-info: w=<measured>( <static> ), h=<measured>( <static> ) */
function updateDataInfo(current, widthValue, heightValue) {
  let text = current == null ? '' : String(current).trim();
  const wRe = /\bw=([^,()]*)(\([^)]*\))?/;
  const hRe = /\bh=([^,()]*)(\([^)]*\))?/;
  if (!text) return `w=${widthValue}( - ), h=${heightValue}( )`;
  if (wRe.test(text)) {
    text = text.replace(wRe, (m, old, suffix) => `w=${widthValue}${suffix || '( - )'}`);
  } else {
    text = `${text}, w=${widthValue}( - )`;
  }
  if (hRe.test(text)) {
    text = text.replace(hRe, (m, old, suffix) => `h=${heightValue}${suffix || '( )'}`);
  } else {
    text = `${text}, h=${heightValue}( )`;
  }
  return text;
}

/* ---------- shell rendering ---------- */

function readVoiceLocale(track) {
  const file = path.join(ROOT, 'tracks', track, 'voice.md');
  if (!fs.existsSync(file)) return 'en-US';
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (line.includes('[TARGET_LOCALE]')) {
      const cells = line.split('|').map(c => c.trim());
      const value = cells[2] ? cells[2].replace(/`/g, '').trim() : '';
      if (value) return value;
    }
  }
  return 'en-US';
}

function stripScripts(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

function fragmentShell(source, rel) {
  const match = rel.match(/^tracks\/([^/]+)\/lessons\//);
  const track = match ? match[1] : 'Kids';
  const fileBase = path.basename(rel);
  const lMatch = fileBase.match(/lesson[_-]?(\d+)/i);
  const lessonNo = lMatch ? Number(lMatch[1]) : 0;
  let shell = stripScripts(fs.readFileSync(path.join(ROOT, '_shell.html'), 'utf8'));
  let leadingTitle = '';
  let rest = source;
  const h1Match = source.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match) {
    leadingTitle = h1Match[1].trim();
    rest = source.slice(0, h1Match.index) + source.slice(h1Match.index + h1Match[0].length);
  }
  const titleAnchor = '<h1>{{LESSON_TITLE}}</h1>';
  if (!shell.includes(titleAnchor)) {
    throw new Error('_shell.html has no content-area title anchor');
  }
  shell = shell.replace(titleAnchor, () => `<h1>${leadingTitle || track}</h1>\n${rest}`);
  return shell
    .replace('{{TARGET_LOCALE}}', readVoiceLocale(track))
    .replace('{{TRACK_LABEL}}', track)
    .replace('{{TRACK}}', `tracks/${track}`)
    .replace('{{L}}', String(lessonNo));
}

function pageDocument(source, rel) {
  const isFullPage = /<html[\s>]/i.test(source);
  return { isFullPage, html: isFullPage ? stripScripts(source) : fragmentShell(source, rel) };
}

async function withRenderedPage(rel, source, fn) {
  const { html } = pageDocument(source, rel);
  const route = '/' + rel.replace(/\\/g, '/');
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent(req.url.split('?')[0]);
    if (reqPath === route) {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }
    const file = path.join(ROOT, reqPath);
    fs.stat(file, (error, stat) => {
      if (error || !stat.isFile()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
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
    const url = `http://127.0.0.1:${server.address().port}${encodeURI(route)}?v=${Date.now()}`;
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.evaluate(async () => {
      document.body.classList.add('quiz-b-revealed');
      if (document.fonts) await document.fonts.ready;
    });
    await new Promise(resolve => setTimeout(resolve, 300));
    return await fn(page);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

/* ---------- document collection ---------- */

function groupTokenOf(node) {
  for (const child of node.childNodes || []) {
    if (child.tagName === 'tbody') {
      const token = attrValue(child, 'data-group');
      if (token) return token;
    }
  }
  return null;
}

function collectWithParents(doc) {
  const tables = [];
  const inputs = [];
  const dialogs = [];
  const parentOf = new Map();
  const sectionOf = new Map();
  let section = 0;
  function visit(node, parent) {
    if (node.tagName) {
      parentOf.set(node, parent);
      if (node.tagName === 'h2' || node.tagName === 'h3') section += 1;
      sectionOf.set(node, section);
      if (node.tagName === 'table') tables.push(node);
      if (node.tagName === 'input' && attrValue(node, 'data-answer') != null) inputs.push(node);
      const isTurns = node.tagName === 'ol' && hasClass(node, 'seq') && attrValue(node, 'data-mode') === 'turns';
      if (isTurns || hasClass(node, 'dialog')) dialogs.push(node);
    }
    for (const child of node.childNodes || []) visit(child, node.tagName ? node : parent);
  }
  visit(doc, null);
  return { doc, tables, inputs, dialogs, parentOf, sectionOf };
}

function applyGapWidthsToSource(source, widths) {
  const doc = parseSource(source);
  const { inputs } = collectWithParents(doc);
  if (inputs.length !== widths.length) {
    throw new Error(`gap mapping mismatch: source has ${inputs.length} input[data-answer], browser saw ${widths.length}`);
  }
  const edits = [];
  inputs.forEach((node, index) => {
    const width = widths[index];
    if (width == null) return;
    const style = attrValue(node, 'style') || '';
    pushSetAttr(edits, source, node, 'style', styleWith(style, '--gap-w', `${width}px`));
  });
  return applyEdits(source, edits);
}

async function measureGapWidths(page) {
  return page.evaluate((GAP_MIN) => {
    const inputs = [...document.querySelectorAll('input[data-answer]')];
    return inputs.map(el => {
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'radio' || type === 'checkbox') return null;
      const raw = el.getAttribute('data-answer') || '';
      const alts = raw.split('|').map(s => s.trim()).filter(Boolean);
      const longest = alts.reduce((best, alt) => (alt.length > best.length ? alt : best), '');
      if (longest.length <= 1) return null;
      const savedStyle = el.getAttribute('style');
      const savedValue = el.value;
      const supported = !!(window.CSS && CSS.supports('field-sizing', 'content'));
      let width = 0;
      if (supported) {
        el.style.setProperty('width', 'auto', 'important');
        el.style.setProperty('field-sizing', 'content', 'important');
        el.value = longest;
        width = el.getBoundingClientRect().width;
      } else {
        const cs = getComputedStyle(el);
        const span = document.createElement('span');
        span.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + cs.font +
          ';letter-spacing:' + cs.letterSpacing;
        span.textContent = longest;
        document.body.appendChild(span);
        width = span.getBoundingClientRect().width +
          parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) +
          parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
        span.remove();
      }
      if (savedStyle == null) el.removeAttribute('style');
      else el.setAttribute('style', savedStyle);
      el.value = savedValue;
      return Math.max(GAP_MIN, Math.ceil(width));
    });
  }, GAP_MIN);
}

/* ---------- atom chunks (Pass 2) ---------- */

function tagSignature(node) {
  const tags = new Set();
  walk(node, n => tags.add(n.tagName));
  return [...tags].sort().join(',');
}

function findAtomChunks(source, docInfo) {
  const { tables, parentOf, sectionOf } = docInfo;
  const tableIndex = new Map(tables.map((node, i) => [node, i]));
  const atoms = topLevelAtoms(docInfo.doc);
  const runs = [];
  let run = [];
  const flush = () => { if (run.length) { runs.push(run); run = []; } };
  for (const atom of atoms) {
    const prev = run[run.length - 1];
    let adjacent = false;
    if (prev) {
      const between = source.slice(prev.node.sourceCodeLocation.endOffset, atom.sourceCodeLocation.startOffset);
      adjacent = parentOf.get(prev.node) === parentOf.get(atom)
        && sectionOf.get(prev.node) === sectionOf.get(atom)
        && prev.sig === tagSignature(atom)
        && /^\s*$/.test(between);
    }
    if (prev && !adjacent) flush();
    run.push({ node: atom, sig: tagSignature(atom), tableIdx: tableIndex.get(atom) });
  }
  flush();
  const chunks = [];
  runs.forEach((r, runId) => {
    for (let i = 0; i + 4 <= r.length; i += 4) {
      const part = r.slice(i, i + 4);
      chunks.push({
        runId,
        sig: part[0].sig,
        section: sectionOf.get(part[0].node),
        atoms: part,
      });
    }
  });
  return { atoms, tableIndex, chunks };
}

function chunkRows(division, ordinals) {
  if (division === 'row') return [[ordinals[0], ordinals[1], ordinals[2], ordinals[3]]];
  if (division === 'grid2') return [[ordinals[0], ordinals[1]], [ordinals[2], ordinals[3]]];
  return [[ordinals[0]], [ordinals[1]], [ordinals[2]], [ordinals[3]]];
}

function planParentGroups(chunks, analysis, atomOrdinalsByChunk) {
  const groups = [];
  let current = null;
  chunks.forEach((chunk, i) => {
    const result = analysis[i] || { division: 'col', overflow: false };
    const ordinals = atomOrdinalsByChunk[i];
    const rows = chunkRows(result.division, ordinals);
    const canJoin = current
      && current.runId === chunk.runId
      && current.sig === chunk.sig
      && current.section === chunk.section
      && current.division === result.division;
    if (canJoin) {
      current.rows.push(...rows);
      current.chunkIndexes.push(i);
    } else {
      current = {
        runId: chunk.runId,
        sig: chunk.sig,
        section: chunk.section,
        division: result.division,
        rows,
        chunkIndexes: [i],
      };
      groups.push(current);
    }
  });
  return groups;
}

/* SEPARABLE: turn an overflowing .qtable.h item into .qtable markup.
   Safe to disable or replace by returning no edits. */
function refoldOverflowEdits(source, node, edits) {
  if (!hasClass(node, 'qtable') || !hasClass(node, 'h')) return;
  const tbody = elementChild(node, 'tbody') || elementChild(node, 'tr') || null;
  if (!tbody) return;
  const row = tbody.tagName === 'tr' ? tbody : elementChild(tbody, 'tr');
  if (!row) return;
  const cells = (row.childNodes || []).filter(c => c.tagName === 'td' || c.tagName === 'th');
  if (cells.length < 2) return;
  const firstCell = cells[0];
  const promptInner = cellInner(source, firstCell);
  const columnCount = cells.reduce((sum, c) => sum + (parseInt(attrValue(c, 'colspan') || '1', 10) || 1), 0);
  const classes = classList(node).filter(c => c !== 'h');
  pushSetAttr(edits, source, node, 'class', classes.join(' '));
  const rowStart = row.sourceCodeLocation.startOffset;
  edits.push({
    start: rowStart,
    end: rowStart,
    text: `<tr><td colspan="${columnCount}">${promptInner}</td></tr>`,
  });
  const innerStart = firstCell.sourceCodeLocation.startTag
    ? firstCell.sourceCodeLocation.startTag.endOffset
    : firstCell.sourceCodeLocation.startOffset;
  const innerEnd = firstCell.sourceCodeLocation.endTag
    ? firstCell.sourceCodeLocation.endTag.startOffset
    : firstCell.sourceCodeLocation.endOffset;
  edits.push({ start: innerStart, end: innerEnd, text: '' });
}

function elementChild(node, tag) {
  for (const child of node.childNodes || []) {
    if (child.tagName === tag) return child;
  }
  return null;
}

function cellInner(source, cell) {
  const loc = cell.sourceCodeLocation;
  const start = loc.startTag ? loc.startTag.endOffset : loc.startOffset;
  const end = loc.endTag ? loc.endTag.startOffset : loc.endOffset;
  return source.slice(start, end);
}

function topLevelAtoms(doc) {
  const atoms = [];
  walk(doc, (node, ancestors) => {
    if (node.tagName !== 'table') return;
    if (ancestors.some(a => a.tagName === 'table')) return;
    if (hasClass(node, 'chart') || hasClass(node, 'vf-table') || hasClass(node, 'tgroup')) return;
    atoms.push(node);
  });
  return atoms;
}

function applyGroupingEdits(source, groups) {
  const doc = parseSource(source);
  const atoms = topLevelAtoms(doc);
  const edits = [];
  for (const group of groups) {
    const ordinals = group.rows.flat();
    const first = atoms[ordinals[0]];
    const last = atoms[ordinals[ordinals.length - 1]];
    if (!first || !last) continue;
    const start = first.sourceCodeLocation.startOffset;
    const end = last.sourceCodeLocation.endOffset;
    const rowsHtml = group.rows.map(row => {
      const cells = row.map(ordinal => {
        const atom = atoms[ordinal];
        const html = source.slice(atom.sourceCodeLocation.startOffset, atom.sourceCodeLocation.endOffset).trim();
        return `<td>\n${html}\n</td>`;
      }).join('\n');
      return `<tr>\n${cells}\n</tr>`;
    }).join('\n');
    edits.push({
      start,
      end,
      text: `<table class="tgroup">\n<tbody>\n${rowsHtml}\n</tbody>\n</table>`,
    });
  }
  return applyEdits(source, edits);
}

/* ---------- measurements written to data-info ---------- */

async function measureBoxes(page, withCollapsed = false) {
  return page.evaluate((withCollapsed) => {
    const area = document.querySelector('.content-area');
    const contentWidth = area ? area.getBoundingClientRect().width : 1200;
    const box = el => {
      const rect = el.getBoundingClientRect();
      return { w: Math.round(rect.width), h: Math.round(rect.height) };
    };
    let wideThreshold = contentWidth * 0.8;
    if (area) {
      const probeRow = document.createElement('div');
      probeRow.className = 'rows rows1';
      probeRow.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden';
      const probeCell = document.createElement('div');
      probeRow.appendChild(probeCell);
      area.appendChild(probeRow);
      const rowStyle = getComputedStyle(probeRow);
      const cellStyle = getComputedStyle(probeCell);
      const gap = parseFloat(rowStyle.columnGap) || parseFloat(rowStyle.gap) || 0;
      const minCell = parseFloat(cellStyle.minWidth) || 0;
      const sides = ['marginLeft', 'marginRight', 'paddingLeft', 'paddingRight']
        .reduce((sum, prop) => sum + (parseFloat(cellStyle[prop]) || 0), 0);
      probeRow.remove();
      wideThreshold = contentWidth - (minCell + gap + sides);
    }
    const tables = [...document.querySelectorAll('table')];
    const dialogs = [...document.querySelectorAll('ol.seq[data-mode="turns"], .dialog')];
    let collapsed = [];
    if (withCollapsed && area) {
      const host = document.createElement('div');
      host.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;width:100000px';
      area.appendChild(host);
      collapsed = tables.map(table => {
        const clone = table.cloneNode(true);
        clone.style.setProperty('width', 'max-content', 'important');
        clone.style.setProperty('min-width', '0', 'important');
        clone.style.setProperty('max-width', 'none', 'important');
        host.appendChild(clone);
        const width = clone.getBoundingClientRect().width;
        host.removeChild(clone);
        return width;
      });
      host.remove();
    }
    return { contentWidth, wideThreshold, tables: tables.map(box), dialogs: dialogs.map(box), collapsed };
  }, withCollapsed);
}

function applyBoxInfoToSource(source, measured) {
  const doc = parseSource(source);
  const info = collectWithParents(doc);
  if (info.tables.length !== measured.tables.length) {
    throw new Error(`table mapping mismatch: source ${info.tables.length}, browser ${measured.tables.length}`);
  }
  if (info.dialogs.length !== measured.dialogs.length) {
    throw new Error(`dialog mapping mismatch: source ${info.dialogs.length}, browser ${measured.dialogs.length}`);
  }
  const edits = [];
  info.tables.forEach((node, i) => {
    const box = measured.tables[i];
    const current = attrValue(node, 'data-info');
    pushSetAttr(edits, source, node, 'data-info', updateDataInfo(current, box.w, box.h));
  });
  info.dialogs.forEach((node, i) => {
    const box = measured.dialogs[i];
    const current = attrValue(node, 'data-info');
    pushSetAttr(edits, source, node, 'data-info', updateDataInfo(current, box.w, box.h));
  });
  return applyEdits(source, edits);
}

function applyRefoldStaticMin(source, tokens, measured) {
  if (!tokens || !tokens.size) return source;
  const doc = parseSource(source);
  const info = collectWithParents(doc);
  const edits = [];
  info.tables.forEach((node, index) => {
    const token = groupTokenOf(node);
    if (!token || !tokens.has(token)) return;
    const current = attrValue(node, 'data-info');
    if (current == null) return;
    const collapsed = measured.collapsed && measured.collapsed[index];
    if (!collapsed) return;
    const minWidth = Math.round(collapsed);
    const wRe = /(\bw=[^,()]*)\(([^)]*)\)/;
    if (!wRe.test(current)) return;
    const updated = current.replace(wRe, (m, head, suffix) => {
      const pair = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(suffix);
      const maxWidth = pair ? pair[2] : String(Math.round(measured.contentWidth));
      return `${head}(${minWidth}-${maxWidth})`;
    });
    pushSetAttr(edits, source, node, 'data-info', updated);
  });
  return applyEdits(source, edits);
}

function applyWideParentEdits(source, measured) {
  const doc = parseSource(source);
  const info = collectWithParents(doc);
  const edits = [];
  info.tables.forEach((node, i) => {
    if (!hasClass(node, 'tgroup')) return;
    const box = measured.tables[i];
    if (!box || box.w < measured.wideThreshold) return;
    const style = attrValue(node, 'style') || '';
    pushSetAttr(edits, source, node, 'style', styleWith(style, 'width', '100%'));
  });
  return applyEdits(source, edits);
}

/* ---------- Pass 3 gap equalization (no gap measuring) ---------- */

async function equalizeGaps(page) {
  return page.evaluate(() => {
    const inputs = [...document.querySelectorAll('input[data-answer]')];
    const sole = (el) => {
      const parent = el.parentElement;
      if (!parent) return false;
      for (const node of parent.childNodes) {
        if (node === el) continue;
        if (node.nodeType === 3) { if (node.textContent.trim() !== '') return false; }
        else if (node.nodeType === 8) continue;
        else return false;
      }
      return true;
    };
    const authoredWidth = (el) => {
      const raw = el.style.getPropertyValue('--gap-w').trim();
      if (!raw) return null;
      const px = /^([\d.]+)px$/i.exec(raw);
      if (px) return parseFloat(px[1]);
      const parsed = parseFloat(getComputedStyle(el).width);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const tableIds = new WeakMap(); let nextTableId = 1;
    const rowIds = new WeakMap(); let nextRowId = 1;
    const tid = (t) => { if (!tableIds.has(t)) tableIds.set(t, nextTableId++); return tableIds.get(t); };
    const rid = (r) => { if (!rowIds.has(r)) rowIds.set(r, nextRowId++); return rowIds.get(r); };
    const entries = [];
    const keys = new Map();
    const addKey = (key, index) => {
      if (!keys.has(key)) keys.set(key, []);
      keys.get(key).push(index);
    };
    inputs.forEach((el, index) => {
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'radio' || type === 'checkbox') return;
      if (!sole(el)) return;
      const width = authoredWidth(el);
      if (width == null) return;
      const pos = entries.length;
      entries.push({ index, width });
      let cell = el.closest('td,th');
      while (cell) {
        const row = cell.parentElement;
        const table = cell.closest('table');
        if (!table || !row) break;
        addKey('T' + tid(table) + 'R' + rid(row), pos);
        let col = 0;
        for (const sibling of row.children || []) {
          if (sibling === cell) break;
          if (sibling.tagName === 'td' || sibling.tagName === 'th') {
            col += parseInt(sibling.getAttribute('colspan') || '1', 10) || 1;
          }
        }
        addKey('T' + tid(table) + 'C' + col, pos);
        cell = table.closest('td,th');
      }
    });
    const parent = entries.map((_, i) => i);
    const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
    for (const members of keys.values()) {
      for (let i = 1; i < members.length; i++) union(members[0], members[i]);
    }
    const groups = new Map();
    entries.forEach((entry, i) => {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(entry);
    });
    const result = inputs.map(() => null);
    for (const members of groups.values()) {
      if (members.length < 2) continue;
      const maxWidth = Math.ceil(Math.max(...members.map(m => m.width)));
      for (const member of members) result[member.index] = maxWidth;
    }
    return result;
  });
}

/* ---------- pass runners ---------- */

async function runPass2(rel) {
  const file = path.join(ROOT, rel);
  let source = fs.readFileSync(file, 'utf8');

  const gapWidths = await withRenderedPage(rel, source, page => measureGapWidths(page));
  source = applyGapWidthsToSource(source, gapWidths);
  const gapCount = gapWidths.filter(w => w != null).length;

  const parsed = parseSource(source);
  const info = collectWithParents(parsed);
  const { atoms, tableIndex, chunks } = findAtomChunks(source, info);
  const atomOrdinal = new Map(atoms.map((node, i) => [node, i]));
  let groupCount = 0;
  let refoldCount = 0;
  const refoldedTokens = new Set();

  if (chunks.length) {
    const chunkOrdinals = chunks.map(chunk => chunk.atoms.map(a => atomOrdinal.get(a.node)));
    const analysis = await withRenderedPage(rel, source, page => analyzeChunks(page, {
      tableIndexes: atoms.map(a => tableIndex.get(a)),
      chunks: chunks.map(chunk => ({ atoms: chunk.atoms.map(a => ({ tableIdx: a.tableIdx })) })),
    }));
    const groups = planParentGroups(chunks, analysis, chunkOrdinals);
    groupCount = groups.length;

    const refoldEdits = [];
    chunks.forEach((chunk, i) => {
      const result = analysis[i];
      if (!result || !result.overflow) return;
      chunk.atoms.forEach(a => {
        const before = refoldEdits.length;
        refoldOverflowEdits(source, a.node, refoldEdits);
        if (refoldEdits.length > before) {
          refoldCount += 1;
          const token = groupTokenOf(a.node);
          if (token) refoldedTokens.add(token);
        }
      });
    });
    if (refoldEdits.length) source = applyEdits(source, refoldEdits);
    if (groups.length) source = applyGroupingEdits(source, groups);
  }

  const measured = await withRenderedPage(rel, source, page => measureBoxes(page, true));
  let withInfo = applyBoxInfoToSource(source, measured);
  if (refoldedTokens.size) withInfo = applyRefoldStaticMin(withInfo, refoldedTokens, measured);
  source = applyWideParentEdits(withInfo, measured);

  fs.writeFileSync(file, source, 'utf8');
  console.log(`pass2: ${rel} — gaps ${gapCount}, groups ${groupCount}, refolds ${refoldCount}, tables ${measured.tables.length}, dialogs ${measured.dialogs.length}`);
}

async function runPass3(rel) {
  const file = path.join(ROOT, rel);
  let source = fs.readFileSync(file, 'utf8');

  const equalized = await withRenderedPage(rel, source, page => equalizeGaps(page));
  const eqCount = equalized.filter(w => w != null).length;
  if (eqCount) source = applyGapWidthsToSource(source, equalized);

  const measured = await withRenderedPage(rel, source, page => measureBoxes(page));
  source = applyBoxInfoToSource(source, measured);

  fs.writeFileSync(file, source, 'utf8');
  console.log(`pass3: ${rel} — equalized ${eqCount} gap(s), tables ${measured.tables.length}, dialogs ${measured.dialogs.length}`);
}

/* ---------- CLI ---------- */

async function main(argv) {
  const [mode, pageArg] = argv;
  if (!mode || !pageArg || !['pass2', 'pass3'].includes(mode)) {
    console.error('usage: node tools/measure-page.mjs pass2|pass3 <repo-relative-page>');
    return 1;
  }
  const rel = pageArg.replace(/\\/g, '/').replace(/^\.?\//, '');
  if (!fs.existsSync(path.join(ROOT, rel))) {
    console.error('measure: no such file: ' + rel);
    return 1;
  }
  if (mode === 'pass2') await runPass2(rel);
  else await runPass3(rel);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(error => {
    console.error('measure: ' + error.message);
    process.exitCode = 1;
  });
}

export { refoldOverflowEdits, updateDataInfo };

async function analyzeChunks(page, payload) {
  return page.evaluate(({ tableIndexes, chunks }) => {
    const area = document.querySelector('.content-area');
    const contentWidth = area.getBoundingClientRect().width;
    const tables = [...document.querySelectorAll('table')];
    const probeHost = () => {
      const host = document.createElement('div');
      host.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;width:' + contentWidth + 'px';
      area.appendChild(host);
      return host;
    };
    const measureNatural = (atom) => {
      if (atom.matches('table.qtable.h')) return contentWidth;
      const host = probeHost();
      const clone = atom.cloneNode(true);
      clone.style.setProperty('width', 'max-content', 'important');
      clone.style.setProperty('min-width', '0', 'important');
      clone.style.setProperty('max-width', 'none', 'important');
      host.appendChild(clone);
      const width = clone.getBoundingClientRect().width;
      host.remove();
      return width;
    };
    const rowWidth = (atoms, widths) => {
      const host = probeHost();
      const table = document.createElement('table');
      table.className = 'tgroup';
      table.style.cssText = 'width:max-content;min-width:0;max-width:none;border-collapse:collapse';
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');
      atoms.forEach((atom, i) => {
        const td = document.createElement('td');
        const clone = atom.cloneNode(true);
        clone.style.setProperty('width', widths[i] + 'px', 'important');
        clone.style.setProperty('min-width', '0', 'important');
        clone.style.setProperty('max-width', 'none', 'important');
        td.appendChild(clone);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
      table.appendChild(tbody);
      host.appendChild(table);
      const width = table.getBoundingClientRect().width;
      host.remove();
      return width;
    };
    const natural = new Map();
    const overflow = new Map();
    const atoms = tableIndexes.map(i => tables[i]).filter(Boolean);
    atoms.forEach(atom => {
      natural.set(atom, measureNatural(atom));
      const rect = atom.getBoundingClientRect();
      const over = atom.matches('table.qtable.h') && (
        atom.scrollWidth > atom.clientWidth + 1
        || rect.width > contentWidth + 1
        || rect.right > area.getBoundingClientRect().right + 1
      );
      overflow.set(atom, over);
    });
    return chunks.map(chunk => {
      const elems = chunk.atoms.map(a => tables[a.tableIdx]).filter(Boolean);
      if (elems.length !== 4) return { division: 'col', overflow: false };
      const widths = elems.map(e => natural.get(e));
      const fits = (list) => rowWidth(list, list.map(e => natural.get(e))) <= contentWidth + 0.5;
      let division = 'col';
      if (fits(elems)) division = 'row';
      else if (fits([elems[0], elems[1]]) && fits([elems[2], elems[3]])) division = 'grid2';
      return { division, overflow: elems.some(e => overflow.get(e)), widths };
    });
  }, payload);
}
