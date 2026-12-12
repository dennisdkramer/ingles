(() => {
"use strict";

/* PASS-3 LAYOUT OPTIMIZER — renderer side, v3 (Pass-3 two-level contract).
 *
 * Markup authority: generation/pass-3-layout-and-verification.md
 *   level 1: .content-area > .rows.rows1, one to four direct level-1 cells
 *   level 2: .rows.rows2 inside a level-1 cell; level-2 cells directly
 *            contain the Pass-2 content elements. No third row level exists.
 *   A block is a level-1 cell: class="block", a direct <h3> first, then one or
 *   more .rows.rows2 rows.
 *
 * Atoms may arrive unwrapped. The optimizer wraps them into the two-level
 * structure, changes topology only, and leaves widths/heights to CSS and the
 * page's equalizer. */

const native = window.__pass3OptimizerNative;
const options = window.__PASS3_OPTIMIZER_OPTIONS__ || {};
const startedAt = performance.now();
const state = { done: false, result: null, consoleErrors: [], logs: [], candidates: 0 };
let randomSource = Math.random;

window.addEventListener("error", event => {
  state.consoleErrors.push(String(event.message || "window error"));
});
window.addEventListener("unhandledrejection", event => {
  state.consoleErrors.push("Unhandled rejection: " + String(event.reason));
});

function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }
function mean(values) { return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0; }
function randomIndex(n) { return n <= 1 ? 0 : Math.floor(randomSource() * n); }
function pick(arr) { return arr.length ? arr[randomIndex(arr.length)] : null; }
function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
function tagOf(el) { return el && el.tagName ? el.tagName.toLowerCase() : ""; }
function seedRandom(seed) {
  if (seed === null || seed === undefined) return;
  let a = (Number(seed) >>> 0) || 1;
  randomSource = function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function finish(ok, html, result) {
  if (state.done) return;
  state.done = true;
  const report = Object.assign({
    ok,
    durationMs: Math.round(performance.now() - startedAt),
    candidatesEvaluated: state.candidates,
    logs: state.logs
  }, result || {});
  state.result = { ok, html, report };
  if (!native || !native.finish) {
    window.__PASS3_OPTIMIZER_RESULT__ = { ok, html, report };
    console.log("Pass3 optimizer result", report);
    return;
  }
  native.finish(!!ok, html || "", JSON.stringify(report));
}

function installWatchdog() {
  const timeout = Math.max(1000, options.timeoutMs || 30000);
  setTimeout(() => finish(false, "", { ok: false, error: "Optimizer watchdog expired" }), timeout);
}

function readConfig() {
  const el = document.getElementById("pass3-layout-contract");
  let config = {};
  if (el) {
    try { config = JSON.parse(el.textContent || "{}"); }
    catch (e) { throw new Error(`invalid #pass3-layout-contract JSON: ${e.message}`); }
    el.remove();
  }
  config.contentArea = config.contentArea || ".content-area";
  config.preserve = config.preserve || "h1, [data-layout-preserve]";
  config.atomAttribute = "data-layout-atom";
  config.search = Object.assign({
    budgetMs: 5000,
    maxIterations: 6000,
    populationSize: 24,
    eliteCount: 8,
    mutationAttempts: 6,
    minCellsPerRow: 1,
    maxCellsPerRow: 4,
    preserveOrder: null,
    seed: null,
    weights: null
  }, config.search || {});
  return config;
}

function readTopologySeed() {
  let raw = window.__PASS3_TOPOLOGY_SEED__;
  const el = document.getElementById("pass3-topology-seed");
  if (raw === undefined && el) raw = el.textContent;
  if (el) el.remove();
  if (raw === undefined || raw === null || raw === "") return null;
  let seed;
  try {
    seed = typeof raw === "string" ? JSON.parse(raw) : raw;
  }
  catch (e) {
    throw new Error(`invalid topology seed JSON: ${e.message}`);
  }
  if (!seed || seed.version !== 1 || !Array.isArray(seed.sections)) {
    throw new Error("topology seed must be a version-1 record with a sections array");
  }
  return seed;
}

function orderIsPreserved(ctx) {
  const value = ctx.config.search.preserveOrder;
  if (value === null || value === undefined) return !ctx.topologySeed;
  return !!value;
}

function defaultWeights() {
  return {
    overflow: 100,
    topology: 120,
    adjacency: 18,
    proximal: 3,
    deadBand: 10,
    balance: 14,
    textWall: 12,
    fragment: 9,
    whitespace: 2,
    line: 1,
    rowCount: 0,
    soloRow: 18,
    soloBlock: 30,
    blockMargin: 6,
    textWallUnits: 250,
    equalizerSlack: 30
  };
}

/* ---- canonical two-level model -----------------------------------------
 * root:    { rows: [L1Row] }
 * L1Row:   { cells: [L1Cell] }                       -> .rows.rows1
 * L1Cell:  { block: blockId|null, look: string|null,
 *            rows: [L2Row] }                         -> .rows.rows2 children
 * L2Row:   { cells: [L2Cell] }
 * L2Cell:  { atoms: [atomId, ...] }                  -> direct content
 *
 * Block headings live in the section's blockHeadings map. A block cell must
 * always have at least one L2 row; the heading is rendered before those rows. */

function makeL2Row(atomIds) {
  return { cells: atomIds.map(atom => ({ atoms: [atom] })) };
}

function makeL1Cell(atomIds, block, look) {
  return {
    block: block || null,
    look: look || null,
    rows: chunk(atomIds, 4).map(makeL2Row)
  };
}

function balancedSeed(section) {
  const cells = [];
  for (const group of section.groups) {
    if (!group.atoms.length) continue;
    cells.push(makeL1Cell(group.atoms, group.block ? group.block.id : null,
      group.block ? group.block.look : null));
  }
  const rows = [];
  for (let i = 0; i < cells.length; i += 4) rows.push({ cells: cells.slice(i, i + 4) });
  return { rows };
}

function normalizeRoot(root) {
  const rows = [];
  for (const row of root && Array.isArray(root.rows) ? root.rows : []) {
    const cells = [];
    for (const cell of row.cells || []) {
      if (!cell) continue;
      const l2 = [];
      for (const l2row of cell.rows || []) {
        const l2cells = [];
        for (const l2cell of l2row.cells || []) {
          const atoms = (l2cell.atoms || []).filter(id => typeof id === "string" && id);
          if (atoms.length) l2cells.push({ atoms: atoms.slice() });
        }
        for (let i = 0; i < l2cells.length; i += 4) l2.push({ cells: l2cells.slice(i, i + 4) });
      }
      if (l2.length) {
        cells.push({
          block: typeof cell.block === "string" && cell.block ? cell.block : null,
          look: typeof cell.look === "string" && cell.look ? cell.look : null,
          rows: l2
        });
      }
    }
    for (let i = 0; i < cells.length; i += 4) rows.push({ cells: cells.slice(i, i + 4) });
  }
  return { rows };
}

function atomOrder(root) {
  const order = [];
  for (const row of root.rows || []) {
    for (const cell of row.cells || []) {
      for (const l2row of cell.rows || []) {
        for (const l2cell of l2row.cells || []) order.push(...(l2cell.atoms || []));
      }
    }
  }
  return order;
}

function validateRoot(root, section, atomInfo, preserveOrder) {
  const errors = [];
  const rows = root && Array.isArray(root.rows) ? root.rows : [];
  const checkL2 = (row, label) => {
    if (!row || !Array.isArray(row.cells) || !row.cells.length) {
      errors.push(`${label}: no cells`);
      return;
    }
    if (row.cells.length > 4) errors.push(`${label}: ${row.cells.length} cells (max 4)`);
    for (let i = 0; i < row.cells.length; i++) {
      const cell = row.cells[i];
      if (!cell || !Array.isArray(cell.atoms) || !cell.atoms.length) {
        errors.push(`${label} cell ${i}: no atoms`);
        continue;
      }
      for (const id of cell.atoms) {
        if (!atomInfo.has(id)) errors.push(`${label} cell ${i}: unknown atom ${id}`);
      }
    }
  };
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !Array.isArray(row.cells) || !row.cells.length) {
      errors.push(`L1 row ${i}: no cells`);
      continue;
    }
    if (row.cells.length > 4) errors.push(`L1 row ${i}: ${row.cells.length} cells (max 4)`);
    for (let j = 0; j < row.cells.length; j++) {
      const cell = row.cells[j];
      if (!cell || !Array.isArray(cell.rows) || !cell.rows.length) {
        errors.push(`L1 row ${i} cell ${j}: no L2 rows`);
        continue;
      }
      if (cell.block && !section.blockHeadings.has(cell.block)) {
        errors.push(`L1 row ${i} cell ${j}: unknown block ${cell.block}`);
      }
      for (let k = 0; k < cell.rows.length; k++) checkL2(cell.rows[k], `L1 row ${i} cell ${j} L2 row ${k}`);
    }
  }
  if (section && section.atomIds) {
    const seen = atomOrder(root);
    if (seen.length !== section.atomIds.length) {
      errors.push(`atom count ${seen.length} != ${section.atomIds.length}`);
    }
    const counts = new Map();
    for (const id of seen) counts.set(id, (counts.get(id) || 0) + 1);
    for (const [id, n] of counts) if (n > 1) errors.push(`atom ${id} appears ${n} times`);
    if (preserveOrder) {
      const n = Math.min(seen.length, section.atomIds.length);
      for (let i = 0; i < n; i++) if (seen[i] !== section.atomIds[i]) {
        errors.push(`order mismatch at ${i}: ${seen[i]} != ${section.atomIds[i]}`);
        break;
      }
    }
    else {
      const a = [...seen].sort();
      const b = [...section.atomIds].sort();
      if (JSON.stringify(a) !== JSON.stringify(b)) errors.push("atom set differs from section");
    }
  }
  return { valid: errors.length === 0, errors };
}

/* ---- mutations ---------------------------------------------------------- */

function allL2Rows(root) {
  const out = [];
  for (const row of root.rows) for (const cell of row.cells) {
    for (const l2row of cell.rows) out.push({ row: l2row, l1cell: cell });
  }
  return out;
}
function allL2Cells(root) {
  const out = [];
  for (const { row } of allL2Rows(root)) for (const cell of row.cells) out.push({ row, cell });
  return out;
}

function splitL1Row(root) {
  const candidates = root.rows.map((row, i) => ({ row, i })).filter(x => x.row.cells.length >= 2);
  const chosen = pick(candidates);
  if (!chosen) return false;
  const cut = 1 + randomIndex(chosen.row.cells.length - 1);
  root.rows.splice(chosen.i, 1,
    { cells: chosen.row.cells.slice(0, cut) },
    { cells: chosen.row.cells.slice(cut) });
  return true;
}

function mergeL1Rows(root) {
  const candidates = [];
  for (let i = 0; i + 1 < root.rows.length; i++) {
    if (root.rows[i].cells.length + root.rows[i + 1].cells.length <= 4) candidates.push(i);
  }
  if (!candidates.length) return false;
  const i = pick(candidates);
  root.rows.splice(i, 2, { cells: root.rows[i].cells.concat(root.rows[i + 1].cells) });
  return true;
}

function shiftL1Boundary(root) {
  const candidates = [];
  for (let i = 0; i + 1 < root.rows.length; i++) {
    if (root.rows[i].cells.length >= 2 && root.rows[i + 1].cells.length < 4) candidates.push([i, 0]);
    if (root.rows[i + 1].cells.length >= 2 && root.rows[i].cells.length < 4) candidates.push([i, 1]);
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  const [i, dir] = chosen;
  if (dir === 0) root.rows[i + 1].cells.unshift(root.rows[i].cells.pop());
  else root.rows[i].cells.push(root.rows[i + 1].cells.shift());
  return true;
}

function splitL1Cell(root) {
  const candidates = [];
  for (const row of root.rows) {
    if (row.cells.length >= 4) continue;
    for (let i = 0; i < row.cells.length; i++) {
      if (row.cells[i].rows.length >= 2) candidates.push({ row, i, cell: row.cells[i] });
    }
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  const cut = 1 + randomIndex(chosen.cell.rows.length - 1);
  const first = {
    block: chosen.cell.block,
    look: chosen.cell.look,
    rows: chosen.cell.rows.slice(0, cut)
  };
  const second = { block: null, look: null, rows: chosen.cell.rows.slice(cut) };
  chosen.row.cells.splice(chosen.i, 1, first, second);
  return true;
}

function mergeL1Cells(root) {
  const candidates = [];
  for (const row of root.rows) for (let i = 0; i + 1 < row.cells.length; i++) {
    const a = row.cells[i], b = row.cells[i + 1];
    if (a.block && b.block) continue;
    if (b.block && !a.block) continue; /* a heading must stay with its own content */
    candidates.push({ row, i, a, b });
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  chosen.row.cells.splice(chosen.i, 2, {
    block: chosen.a.block || null,
    look: chosen.a.block ? chosen.a.look : null,
    rows: chosen.a.rows.concat(chosen.b.rows)
  });
  return true;
}

function shiftL1CellBoundary(root) {
  const candidates = [];
  for (const row of root.rows) for (let i = 0; i + 1 < row.cells.length; i++) {
    const a = row.cells[i], b = row.cells[i + 1];
    if (a.rows.length >= 2) candidates.push({ a, b, dir: 0 });
    if (b.rows.length >= 2) candidates.push({ a, b, dir: 1 });
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  if (chosen.dir === 0) chosen.b.rows.unshift(chosen.a.rows.pop());
  else chosen.a.rows.push(chosen.b.rows.shift());
  return true;
}
function splitL2Row(root) {
  const candidates = allL2Rows(root).filter(x => x.row.cells.length >= 2);
  const chosen = pick(candidates);
  if (!chosen) return false;
  const cut = 1 + randomIndex(chosen.row.cells.length - 1);
  const cells = chosen.row.cells.slice();
  const parent = allL2Rows(root).find(x => x.row === chosen.row);
  if (!parent) return false;
  const idx = parent.l1cell.rows.indexOf(chosen.row);
  parent.l1cell.rows.splice(idx, 1,
    { cells: cells.slice(0, cut) }, { cells: cells.slice(cut) });
  return true;
}

function mergeL2Rows(root) {
  const candidates = [];
  for (const row of root.rows) for (const cell of row.cells) {
    for (let i = 0; i + 1 < cell.rows.length; i++) {
      if (cell.rows[i].cells.length + cell.rows[i + 1].cells.length <= 4) {
        candidates.push({ cell, i });
      }
    }
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  chosen.cell.rows.splice(chosen.i, 2, {
    cells: chosen.cell.rows[chosen.i].cells.concat(chosen.cell.rows[chosen.i + 1].cells)
  });
  return true;
}

function shiftL2Boundary(root) {
  const candidates = [];
  for (const row of root.rows) for (const cell of row.cells) {
    for (let i = 0; i + 1 < cell.rows.length; i++) {
      if (cell.rows[i].cells.length >= 2 && cell.rows[i + 1].cells.length < 4) {
        candidates.push({ cell, i, dir: 0 });
      }
      if (cell.rows[i + 1].cells.length >= 2 && cell.rows[i].cells.length < 4) {
        candidates.push({ cell, i, dir: 1 });
      }
    }
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  if (chosen.dir === 0) chosen.cell.rows[chosen.i + 1].cells.unshift(chosen.cell.rows[chosen.i].cells.pop());
  else chosen.cell.rows[chosen.i].cells.push(chosen.cell.rows[chosen.i + 1].cells.shift());
  return true;
}

function splitL2Cell(root) {
  const candidates = [];
  for (const { row, cell } of allL2Cells(root)) {
    if (row.cells.length >= 4 || cell.atoms.length < 2) continue;
    candidates.push({ row, cell });
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  const cut = 1 + randomIndex(chosen.cell.atoms.length - 1);
  const idx = chosen.row.cells.indexOf(chosen.cell);
  chosen.row.cells.splice(idx, 1,
    { atoms: chosen.cell.atoms.slice(0, cut) },
    { atoms: chosen.cell.atoms.slice(cut) });
  return true;
}

function mergeL2Cells(root) {
  const candidates = [];
  for (const { row } of allL2Rows(root)) {
    for (let i = 0; i + 1 < row.cells.length; i++) candidates.push({ row, i });
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  chosen.row.cells.splice(chosen.i, 1, {
    atoms: chosen.row.cells[chosen.i].atoms.concat(chosen.row.cells[chosen.i + 1].atoms)
  });
  return true;
}

function shiftL2CellBoundary(root) {
  const candidates = [];
  for (const { row } of allL2Rows(root)) {
    for (let i = 0; i + 1 < row.cells.length; i++) {
      const a = row.cells[i], b = row.cells[i + 1];
      if (a.atoms.length >= 2) candidates.push({ a, b, dir: 0 });
      if (b.atoms.length >= 2) candidates.push({ a, b, dir: 1 });
    }
  }
  const chosen = pick(candidates);
  if (!chosen) return false;
  if (chosen.dir === 0) chosen.b.atoms.unshift(chosen.a.atoms.pop());
  else chosen.a.atoms.push(chosen.b.atoms.shift());
  return true;
}

function swapL1Cells(root) {
  const cells = [];
  for (const row of root.rows) {
    for (const cell of row.cells) cells.push({ row, cell });
  }
  if (cells.length < 2) return false;
  const a = pick(cells);
  let b = pick(cells);
  if (a.row === b.row && a.cell === b.cell) b = pick(cells);
  if (a.row === b.row && a.cell === b.cell) return false;
  const ai = a.row.cells.indexOf(a.cell), bi = b.row.cells.indexOf(b.cell);
  a.row.cells[ai] = b.cell;
  b.row.cells[bi] = a.cell;
  return true;
}

function swapL2Cells(root) {
  const cells = allL2Cells(root);
  if (cells.length < 2) return false;
  const a = pick(cells);
  let b = pick(cells);
  if (a.row === b.row && a.cell === b.cell) b = pick(cells);
  if (a.row === b.row && a.cell === b.cell) return false;
  const ai = a.row.cells.indexOf(a.cell), bi = b.row.cells.indexOf(b.cell);
  a.row.cells[ai] = b.cell;
  b.row.cells[bi] = a.cell;
  return true;
}

function moveL2Cell(root) {
  /* A block must never be left with an empty L2 row: splitting the block could
   * isolate that row in the block-bearing cell and normalization would drop it. */
  const owners = new Map();
  for (const { row, l1cell } of allL2Rows(root)) owners.set(row, l1cell);
  const cells = allL2Cells(root).filter(({ row }) => {
    const owner = owners.get(row);
    return !owner || !owner.block || row.cells.length >= 2;
  });
  if (cells.length < 2) return false;
  const source = pick(cells);
  const targets = allL2Rows(root).filter(x => x.row !== source.row && x.row.cells.length < 4);
  if (!targets.length) return false;
  const target = pick(targets);
  source.row.cells.splice(source.row.cells.indexOf(source.cell), 1);
  target.row.cells.push(source.cell);
  return true;
}

function reverseL2CellAtoms(root) {
  const candidates = allL2Cells(root).filter(x => x.cell.atoms.length >= 2);
  const chosen = pick(candidates);
  if (!chosen) return false;
  chosen.cell.atoms.reverse();
  return true;
}

function mutateRoot(root) {
  const ops = [
    splitL1Row, mergeL1Rows, shiftL1Boundary, splitL1Cell, mergeL1Cells,
    shiftL1CellBoundary, splitL2Row, mergeL2Rows, shiftL2Boundary,
    splitL2Cell, mergeL2Cells, shiftL2CellBoundary,
    swapL1Cells, swapL2Cells, moveL2Cell, reverseL2CellAtoms
  ];
  return pick(ops)(root);
}

/* ---- auto contract: sections, proto-cells, and two-level blocks --------- */

function derivePage(ctx) {
  const ca = ctx.contentArea;
  for (const el of Array.from(ca.querySelectorAll("[data-layout-atom]"))) {
    el.removeAttribute("data-layout-atom");
  }
  for (const el of Array.from(ca.querySelectorAll("[data-layout-block]"))) {
    el.removeAttribute("data-layout-block");
  }
  const children = Array.from(ca.children);
  const prefix = [];
  const sections = [];
  let current = null;
  let autoId = 0;
  let blockId = 0;

  const newSection = heading => ({
    id: `section-${sections.length}`,
    headingElement: heading || null,
    rawNodes: [],
    groups: [],
    openGroup: null,
    atomIds: [],
    atomElements: new Map(),
    atomInfo: new Map(),
    blockHeadings: new Map(),
    seed: null
  });

  const addBlock = (section, heading, look) => {
    const id = `block-${++blockId}`;
    const block = { id, heading, look: look || null };
    section.blockHeadings.set(id, heading);
    const group = { block, atoms: [] };
    section.groups.push(group);
    section.openGroup = group;
    return group;
  };

  const addPlainGroup = section => {
    const group = { block: null, atoms: [] };
    section.groups.push(group);
    section.openGroup = group;
    return group;
  };

  const addAtom = (section, group, element) => {
    const externalId = element.getAttribute ? element.getAttribute("data-lid") : null;
    let id;
    if (externalId) {
      if (ctx.atomElements.has(externalId)) {
        throw new Error(`duplicate data-lid in optimizer input: ${externalId}`);
      }
      id = externalId;
    }
    else {
      do { id = `auto-${++autoId}`; } while (ctx.atomElements.has(id));
    }
    element.setAttribute(ctx.atomAttribute, id);
    section.atomIds.push(id);
    section.atomElements.set(id, element);
    section.atomInfo.set(id, { kind: "item", element });
    ctx.atomElements.set(id, element);
    ctx.atomInfo.set(id, { kind: "item", element });
    group.atoms.push(id);
    return id;
  };

  const wrapText = textNode => {
    const span = document.createElement("span");
    textNode.parentNode.replaceChild(span, textNode);
    span.appendChild(textNode);
    return span;
  };

  const addNodeAsAtom = (section, group, node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent.trim()) addAtom(section, group, wrapText(node));
      return;
    }
    if (node.nodeType !== 1) return;
    addAtom(section, group, node);
  };

  const collectL2Row = (row, section, group) => {
    for (const cell of Array.from(row.children)) {
      if (cell.nodeType !== 1) continue;
      for (const child of Array.from(cell.childNodes)) addNodeAsAtom(section, group, child);
    }
  };

  const collectL1Row = (row, section) => {
    for (const cell of Array.from(row.children)) {
      if (cell.nodeType !== 1) continue;
      const heading = Array.from(cell.children).find(el => tagOf(el) === "h3");
      const isBlock = cell.classList.contains("block") && !!heading;
      const group = isBlock
        ? addBlock(section, heading, cell.getAttribute("data-look"))
        : addPlainGroup(section);
      for (const child of Array.from(cell.childNodes)) {
        if (child.nodeType !== 1) {
          if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) {
            addAtom(section, group, wrapText(child));
          }
          continue;
        }
        if (child === heading) continue;
        if (child.classList.contains("rows2") || child.classList.contains("rows")) {
          collectL2Row(child, section, group);
        }
        else if (tagOf(child) !== "script" && tagOf(child) !== "style") {
          addAtom(section, group, child);
        }
      }
    }
    section.openGroup = null;
  };

  const collectBlockElement = (block, section) => {
    const heading = Array.from(block.children).find(el => tagOf(el) === "h3");
    if (!heading) return;
    const group = addBlock(section, heading, block.getAttribute("data-look"));
    for (const child of Array.from(block.childNodes)) {
      if (child === heading) continue;
      if (child.nodeType === 1 && (child.classList.contains("rows2") || child.classList.contains("rows"))) {
        collectL2Row(child, section, group);
      }
      else if (child.nodeType === 1) addAtom(section, group, child);
      else if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) {
        addAtom(section, group, wrapText(child));
      }
    }
  };

  const currentGroup = section => section.openGroup || addPlainGroup(section);

  if (ctx.topologySeed) {
    /* Pass 2 may leave arbitrary non-layout wrappers around its marked atoms.
     * Walk through wrappers instead of turning the wrapper into one atom; the
     * marked atom and its stable data-lid remain the atomic unit. */
    let seedSection = null;
    const ensureSeedSection = () => {
      if (!seedSection) {
        seedSection = newSection(null);
        sections.push(seedSection);
      }
      return seedSection;
    };
    const flowSeedNode = node => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent.trim()) {
          const section = ensureSeedSection();
          addAtom(section, currentGroup(section), wrapText(node));
        }
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.hasAttribute("data-lid")) {
        const section = ensureSeedSection();
        addAtom(section, currentGroup(section), node);
        return;
      }
      const tag = tagOf(node);
      if (tag === "h1" || (node.matches(ctx.preserve)
          && !node.querySelector("[data-lid], h1, h2"))) {
        prefix.push(node);
        return;
      }
      if (tag === "h2") {
        seedSection = newSection(node);
        sections.push(seedSection);
        return;
      }
      if (tag === "h3") {
        const section = ensureSeedSection();
        addBlock(section, node, null);
        return;
      }
      if (tag === "script" || tag === "style" || tag === "textarea") {
        ensureSeedSection().rawNodes.push(node);
        return;
      }
      const wrapsSeed = node.querySelector("[data-lid]") || node.querySelector("h1, h2");
      if (wrapsSeed) {
        for (const child of Array.from(node.childNodes)) flowSeedNode(child);
        return;
      }
      const section = ensureSeedSection();
      addAtom(section, currentGroup(section), node);
    };
    for (const child of children) flowSeedNode(child);
    for (const section of sections) {
      section.atomIds = [];
      for (const group of section.groups) section.atomIds.push(...group.atoms);
      for (const group of section.groups) {
        if (group.block && !group.atoms.length) {
          throw new Error(`Block has no Pass-2 content: ${group.block.heading.textContent.trim()}`);
        }
      }
      section.seed = balancedSeed(section);
    }
    ctx.prefixNodes = prefix;
    ctx.sections = sections.filter(s => s.headingElement || s.atomIds.length || s.rawNodes.length);
    return ctx.sections;
  }

  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    const tag = tagOf(el);
    if (tag === "h1" || (el.matches(ctx.preserve) && !current)) {
      prefix.push(el);
      continue;
    }
    if (tag === "h2") {
      current = newSection(el);
      sections.push(current);
      continue;
    }
    if (!current) {
      current = newSection(null);
      sections.push(current);
    }
    if (el.nodeType === 1 && el.hasAttribute("data-lid")) {
      /* A Pass-2 atom is never decomposed; it remains one atomic unit. */
      addAtom(current, currentGroup(current), el);
      continue;
    }
    if (el.matches(ctx.preserve) || tag === "script" || tag === "style" || tag === "textarea") {
      current.rawNodes.push(el);
      continue;
    }
    if (tag === "h3") {
      addBlock(current, el, null);
      continue;
    }
    if (el.classList.contains("block")) {
      collectBlockElement(el, current);
      current.openGroup = null;
      continue;
    }
    if (el.classList.contains("rows1")) {
      collectL1Row(el, current);
      continue;
    }
    if (el.classList.contains("rows")) {
      /* Preserve content, not a foreign row vocabulary. */
      const group = currentGroup(current);
      collectL2Row(el, current, group);
      current.openGroup = null;
      continue;
    }
    addAtom(current, currentGroup(current), el);
  }

  for (const section of sections) {
    section.atomIds = [];
    for (const group of section.groups) section.atomIds.push(...group.atoms);
    for (const group of section.groups) {
      if (group.block && !group.atoms.length) {
        throw new Error(`Block has no Pass-2 content: ${group.block.heading.textContent.trim()}`);
      }
    }
    section.seed = balancedSeed(section);
  }

  ctx.prefixNodes = prefix;
  ctx.sections = sections.filter(s => s.headingElement || s.atomIds.length || s.rawNodes.length);
  return ctx.sections;
}

/* ---- Pass-2 topology seed ----------------------------------------------
 * The seed references the same external atom IDs carried in data-lid. They become
 * the optimizer's atom IDs directly, so a seed is section-local relationships over
 * atoms, not a page template. */

function prepareTopologySeed(ctx) {
  const seed = ctx.topologySeed;
  if (!seed) return;
  const atomSections = ctx.sections.filter(s => s.atomIds.length);
  if (seed.sections.length !== atomSections.length) {
    throw new Error(
      `topology seed has ${seed.sections.length} section block(s), but the page has ` +
      `${atomSections.length} section(s) containing atoms`);
  }
  for (let i = 0; i < atomSections.length; i++) {
    const section = atomSections[i];
    const spec = seed.sections[i];
    if (!spec || !Array.isArray(spec.topology) || !Array.isArray(spec.relations)) {
      throw new Error(`topology seed section ${i + 1} must contain topology and relations arrays`);
    }
    const sectionIds = new Set(section.atomIds);
    const seenTopology = new Set();
    const checkId = (id, line, kind) => {
      if (typeof id !== "string" || !id) throw new Error(`invalid atom ID in seed section ${i + 1}`);
      if (!sectionIds.has(id)) {
        throw new Error(`seed section ${i + 1} references ${id}, which is not in ` +
          `${section.id} (${kind})`);
      }
    };
    const checkTree = tree => {
      if (typeof tree === "string") {
        checkId(tree, 0, "topology");
        if (seenTopology.has(tree)) {
          throw new Error(`atom ${tree} appears in more than one topology line in seed section ${i + 1}`);
        }
        seenTopology.add(tree);
        return;
      }
      if (!tree || typeof tree.relation !== "string" || !Array.isArray(tree.members)
          || tree.members.length < 2) {
        throw new Error(`invalid topology group in seed section ${i + 1}`);
      }
      if (!["row", "stack", "sequence", "adjacent", "proximal"].includes(tree.relation)) {
        throw new Error(`unknown topology relation ${tree.relation} in seed section ${i + 1}`);
      }
      for (const member of tree.members) checkTree(member);
    };
    for (const tree of spec.topology) checkTree(tree);
    for (const group of spec.relations) {
      if (!group || !["adjacent", "proximal", "sequence"].includes(group.kind)
          || !["all-pairs", "consecutive"].includes(group.mode)
          || !Array.isArray(group.members) || group.members.length < 2) {
        throw new Error(`invalid relationship group in seed section ${i + 1}`);
      }
      if (group.kind === "sequence" && group.mode !== "consecutive") {
        throw new Error(`sequence relationship in seed section ${i + 1} must be consecutive`);
      }
      const members = new Set();
      for (const id of group.members) {
        checkId(id, 0, "relationship");
        if (members.has(id)) {
          throw new Error(`relationship in seed section ${i + 1} repeats ${id}`);
        }
        members.add(id);
      }
    }
    section.seedSpec = spec;
  }
}

/* ---- render ------------------------------------------------------------ */

function renderAll(ctx) {
  const output = [...(ctx.prefixNodes || [])];
  ctx.sections.forEach((section, sectionIndex) => {
    if (section.headingElement) output.push(section.headingElement);
    for (const raw of section.rawNodes || []) output.push(raw);
    const root = ctx.roots[section.id];
    root.rows.forEach((l1, rowIndex) => {
      const rowEl = document.createElement("div");
      rowEl.className = "rows rows1";
      rowEl.dataset.layoutSectionIndex = String(sectionIndex);
      rowEl.dataset.layoutRowIndex = String(rowIndex);
      for (const cell of l1.cells) {
        const cellEl = document.createElement("div");
        if (cell.block) {
          cellEl.className = "block";
          cellEl.dataset.layoutBlock = cell.block;
          if (cell.look) cellEl.setAttribute("data-look", cell.look);
          const heading = section.blockHeadings.get(cell.block);
          if (heading) cellEl.appendChild(heading);
        }
        for (const l2row of cell.rows) {
          const row2 = document.createElement("div");
          row2.className = "rows rows2";
          for (const l2cell of l2row.cells) {
            const cell2 = document.createElement("div");
            for (const id of l2cell.atoms) {
              const atom = section.atomElements.get(id);
              if (atom) cell2.appendChild(atom);
            }
            row2.appendChild(cell2);
          }
          cellEl.appendChild(row2);
        }
        rowEl.appendChild(cellEl);
      }
      output.push(rowEl);
    });
  });
  ctx.contentArea.replaceChildren(...output);
}

function runSettleHook(ctx) {
  const hook = (ctx.config.settleHook && window[ctx.config.settleHook])
    || window.Pass3LayoutOptimizerSettle
    || window.Pass3LayoutSettle
    || window.settleHook;
  if (typeof hook === "function") {
    try { hook(ctx.contentArea, { roots: clone(ctx.roots), sections: ctx.sections.map(s => s.id) }); }
    catch (e) { ctx.warnings.push(`settleHook threw: ${e && e.message || e}`); }
  }
  else if (window.EqualizeRows && typeof window.EqualizeRows.run === "function") {
    try { window.EqualizeRows.run(); }
    catch (e) { ctx.warnings.push(`EqualizeRows.run threw: ${e && e.message || e}`); }
  }
}

function marginOf(el) {
  const cs = getComputedStyle(el);
  return {
    x: (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0),
    y: (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0)
  };
}

function measureAtom(element, kind) {
  const rect = element.getBoundingClientRect();
  const margin = marginOf(element);
  const lineRects = [];
  const range = document.createRange();
  const textNodes = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode(node) { return node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }
  });
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  for (const node of textNodes) {
    range.selectNodeContents(node);
    for (const r of Array.from(range.getClientRects())) {
      lineRects.push({ left: r.left, top: r.top, width: r.width, height: r.height });
    }
  }
  range.detach();
  return {
    rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    marginX: margin.x,
    marginY: margin.y,
    outerWidth: rect.width + margin.x,
    outerHeight: rect.height + margin.y,
    lineRects,
    kind
  };
}
/* ---- measurement ------------------------------------------------------- */

function median(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function measureLayout(ctx) {
  const atomSection = new Map();
  ctx.sections.forEach((section, index) => {
    for (const id of section.atomIds) atomSection.set(id, index);
  });
  const atoms = new Map();
  const lineHeights = [];
  for (const [id, element] of ctx.atomElements) {
    const info = ctx.atomInfo.get(id);
    const measured = measureAtom(element, info ? info.kind : "item");
    measured.sectionIndex = atomSection.has(id) ? atomSection.get(id) : -1;
    for (const line of measured.lineRects) if (line.height > 0) lineHeights.push(line.height);
    atoms.set(id, measured);
  }
  const lineScale = median(lineHeights) || 16;
  const rows = [];
  const rowElements = Array.from(ctx.contentArea.querySelectorAll(".rows.rows1, .rows.rows2"));
  for (const rowElement of rowElements) {
    const level = rowElement.classList.contains("rows1") ? 1 : 2;
    const rowRect = rowElement.getBoundingClientRect();
    const l1 = level === 1 ? rowElement : rowElement.closest(".rows.rows1");
    const l1RowIndex = l1 ? Number(l1.dataset.layoutRowIndex ?? -1) : -1;
    const cellElements = Array.from(rowElement.children).filter(el => el.nodeType === 1);
    const cells = cellElements.map(cellEl => {
      const rect = cellEl.getBoundingClientRect();
      const own = marginOf(cellEl);
      const isBlock = cellEl.classList.contains("block");
      const atomIds = [];
      for (const atomEl of Array.from(cellEl.querySelectorAll("[data-layout-atom]"))) {
        const id = atomEl.getAttribute("data-layout-atom");
        if (id) atomIds.push(id);
      }
      let atomArea = 0;
      let textLineArea = 0;
      for (const id of atomIds) {
        const atom = atoms.get(id);
        if (!atom) continue;
        atomArea += atom.outerWidth * atom.outerHeight;
        for (const line of atom.lineRects) textLineArea += line.width * line.height;
      }
      let usedArea = atomArea;
      if (isBlock) {
        const heading = Array.from(cellEl.children).find(el => tagOf(el) === "h3");
        if (heading) {
          const hr = heading.getBoundingClientRect();
          usedArea += hr.width * hr.height;
        }
      }
      const area = Math.max(1, rect.width * rect.height);
      return {
        level,
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        width: rect.width,
        height: rect.height,
        marginX: own.x,
        marginY: own.y,
        blockMarginX: isBlock ? own.x : 0,
        blockMarginY: isBlock ? own.y : 0,
        outerWidth: rect.width + own.x,
        outerHeight: rect.height + own.y,
        isBlock,
        hasLook: !!(isBlock && cellEl.getAttribute("data-look")),
        isPlain: !isBlock && !(cellEl.getAttribute("class") || ""),
        atomIds,
        usedArea,
        fill: atomArea / area,
        textWallUnits: textLineArea / Math.max(1, lineScale * lineScale),
        sparse: atomIds.length > 0 && usedArea / area < 0.08
      };
    });
    const outerHeights = cells.map(c => c.outerHeight);
    const maxH = Math.max(1, ...outerHeights);
    const minH = outerHeights.length ? Math.min(...outerHeights) : maxH;
    const cellArea = cells.reduce((sum, c) => sum + Math.max(0, c.width * c.height), 0);
    const usedArea = cells.reduce((sum, c) => sum + c.usedArea, 0);
    const emptyCells = cells.filter(c => c.atomIds.length === 0).length;
    const sparseCells = cells.filter(c => c.sparse).length;
    rows.push({
      level,
      l1: l1,
      l1RowIndex,
      rowIndex: level === 1 ? Number(rowElement.dataset.layoutRowIndex ?? -1) : -1,
      sectionIndex: l1 ? Number(l1.dataset.layoutSectionIndex ?? -1) : -1,
      sectionId: l1 ? (l1.dataset.layoutSection || "") : "",
      cellCount: cells.length,
      cells,
      width: rowRect.width,
      height: rowRect.height,
      marginX: cells.reduce((sum, c) => sum + c.blockMarginX, 0),
      imbalance: outerHeights.length > 1 ? (maxH - minH) / maxH : 0,
      heightSpread: outerHeights.length > 1 ? maxH - minH : 0,
      imbalanceExcess: outerHeights.length > 1 ? Math.max(0, maxH - minH - 30) : 0,
      deadBand: clamp(1 - usedArea / Math.max(1, cellArea), 0, 1),
      textWallUnits: cells.length ? Math.max(...cells.map(c => c.textWallUnits)) : 0,
      emptyCells,
      sparseCells,
      fragment: (emptyCells + 0.5 * sparseCells) / Math.max(1, cells.length),
      minCellWidth: cells.length ? Math.min(...cells.map(c => c.width)) : 0
    });
  }
  const l2Walls = new Map();
  for (const row of rows) {
    if (row.level !== 2) continue;
    const key = `${row.sectionIndex}:${row.l1RowIndex}`;
    l2Walls.set(key, Math.max(l2Walls.get(key) || 0, row.textWallUnits));
  }
  for (const row of rows) {
    if (row.level === 1) {
      const key = `${row.sectionIndex}:${row.l1RowIndex}`;
      if (l2Walls.has(key)) row.textWallUnits = l2Walls.get(key);
    }
  }
  return {
    atoms,
    rows,
    lineScale,
    contentWidth: ctx.contentArea.getBoundingClientRect().width,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth
  };
}
/* ---- scoring ----------------------------------------------------------- */

function aggregateValues(values) {
  if (!values.length) return 0;
  let total = 0, peak = 0;
  for (const value of values) {
    const v = Number.isFinite(value) ? value : 0;
    total += v;
    if (v > peak) peak = v;
  }
  return total / values.length + 0.5 * peak;
}

function scoreLayout(metrics, weights, sectionIndex) {
  const w = Object.assign(defaultWeights(), weights || {});
  const inSection = row => sectionIndex === null || sectionIndex === undefined
    || row.sectionIndex === sectionIndex;
  const l1 = metrics.rows.filter(row => row.level === 1 && inSection(row));
  if (!l1.length) return 0;
  const l2 = metrics.rows.filter(row => row.level === 2 && inSection(row));
  const l2ByRow = new Map();
  for (const row of l2) {
    const key = `${row.sectionIndex}:${row.l1RowIndex}`;
    if (!l2ByRow.has(key)) l2ByRow.set(key, []);
    l2ByRow.get(key).push(row);
  }

  const dead = [], balanced = [], walls = [], fragmentation = [];
  const margins = [], empty = [], lowFill = [], soloRows = [], soloBlocks = [];
  const sectionAtomIds = new Set();
  for (const row of l1) {
    const nested = l2ByRow.get(`${row.sectionIndex}:${row.l1RowIndex}`) || [];
    const nestedMean = values => values.length ? mean(values) : 0;
    const deadValue = 0.5 * row.deadBand + 0.5 * (nested.length
      ? nestedMean(nested.map(r => r.deadBand)) : row.deadBand);
    const spread = Math.max(row.heightSpread, ...nested.map(r => r.heightSpread));
    const excess = Math.max(0, spread - w.equalizerSlack);
    const wallLoad = Math.max(row.textWallUnits, ...nested.map(r => r.textWallUnits));
    const wallOver = Math.max(0, wallLoad - w.textWallUnits) / Math.max(1, w.textWallUnits);
    dead.push(deadValue);
    balanced.push(Math.min(4, excess / Math.max(1, w.equalizerSlack)));
    walls.push(Math.min(9, wallOver * wallOver));
    fragmentation.push(0.5 * row.fragment + 0.5 * (nested.length
      ? nestedMean(nested.map(r => r.fragment)) : row.fragment));
    margins.push(row.marginX / Math.max(1, row.width));
    empty.push(row.emptyCells / Math.max(1, row.cellCount));
    for (const cell of row.cells) {
      for (const id of cell.atomIds) sectionAtomIds.add(id);
      if (cell.fill < 0.15) lowFill.push((0.15 - cell.fill) * 10);
    }
    for (const nestedRow of nested) {
      for (const cell of nestedRow.cells) {
        if (cell.fill < 0.15) lowFill.push((0.15 - cell.fill) * 10);
      }
    }
    let soloRow = 0, soloBlock = 0;
    if (row.cellCount === 1) {
      const cell = row.cells[0];
      const intro = row.rowIndex === 0 && cell.isPlain && !cell.isBlock && !cell.hasLook;
      if (!intro) {
        if (cell.isBlock) soloBlock = 1;
        else soloRow = 1;
      }
    }
    soloRows.push(soloRow);
    soloBlocks.push(soloBlock);
  }

  let score = 0;
  score += w.deadBand * aggregateValues(dead);
  score += w.balance * aggregateValues(balanced);
  score += w.textWall * aggregateValues(walls);
  score += w.fragment * aggregateValues(fragmentation);
  score += w.blockMargin * aggregateValues(margins);
  score += w.overflow * aggregateValues(empty);
  score += w.whitespace * aggregateValues(lowFill);
  score += w.soloRow * aggregateValues(soloRows);
  score += w.soloBlock * aggregateValues(soloBlocks);
  score += w.rowCount * l1.length;

  const lineCosts = [];
  let overflow = 0;
  for (const id of sectionAtomIds) {
    const atom = metrics.atoms.get(id);
    if (!atom) continue;
    const r = atom.rect;
    if (r.left < -1 || r.top < -1) overflow += 0.1;
    if (r.left + r.width > metrics.innerWidth + 1) {
      overflow += (r.left + r.width - metrics.innerWidth) / Math.max(1, metrics.innerWidth);
    }
    const widths = atom.lineRects.map(x => x.width).filter(x => x > 0);
    if (widths.length > 1) {
      const max = Math.max(...widths);
      const last = widths[widths.length - 1];
      if (last / Math.max(1, max) < 0.35) {
        lineCosts.push((0.35 - last / Math.max(1, max)) * 10);
      }
    }
  }
  score += w.line * aggregateValues(lineCosts);
  if (sectionAtomIds.size) score += w.overflow * overflow / sectionAtomIds.size;
  if (metrics.scrollWidth > metrics.innerWidth + 1) {
    score += w.overflow * (metrics.scrollWidth - metrics.innerWidth) / Math.max(1, metrics.innerWidth);
  }
  return score;
}
/* ---- Pass-2 relationship cost -------------------------------------------
 * A relationship composes a rectangle for each member (a leaf atom or the
 * union of a nested group). Row/stack/sequence apply to adjacent members in
 * the declared order; adjacent/proximal apply to every pair in their group.
 * Costs are normalized local geometry, not preferred DOM topology: the same
 * relation is satisfiable at L1 or L2, in a whole row or only part of one. */

function seedRectFromBox(box) {
  if (!box) return null;
  const right = box.left + box.width;
  const bottom = box.top + box.height;
  return {
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    right,
    bottom,
    centerX: box.left + box.width / 2,
    centerY: box.top + box.height / 2
  };
}

function seedFamilyRect(rects) {
  let out = null;
  for (const rect of rects) {
    if (!rect) continue;
    if (!out) {
      out = {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom
      };
    }
    else {
      out.left = Math.min(out.left, rect.left);
      out.top = Math.min(out.top, rect.top);
      out.right = Math.max(out.right, rect.right);
      out.bottom = Math.max(out.bottom, rect.bottom);
    }
  }
  if (!out) return null;
  return {
    left: out.left,
    top: out.top,
    width: out.right - out.left,
    height: out.bottom - out.top,
    right: out.right,
    bottom: out.bottom,
    centerX: (out.left + out.right) / 2,
    centerY: (out.top + out.bottom) / 2
  };
}

function seedPairCost(kind, a, b) {
  if (!a || !b) return 1;
  const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const minWidth = Math.max(1, Math.min(a.width, b.width));
  const minHeight = Math.max(1, Math.min(a.height, b.height));
  const areaScale = Math.sqrt(Math.max(4, Math.min(
    a.width * a.height, b.width * b.height)));
  if (kind === "row") {
    const overlap = Math.max(0, a.right - b.left);
    const order = overlap <= 1 ? 0 : Math.min(1, overlap / minWidth);
    const needed = 0.35 * minHeight;
    const band = needed <= 0 || overlapY >= needed ? 0
      : Math.min(1, (needed - overlapY) / Math.max(1, needed));
    return order + band;
  }
  if (kind === "stack") {
    const overlap = Math.max(0, a.bottom - b.top);
    const order = overlap <= 1 ? 0 : Math.min(1, overlap / minHeight);
    const needed = 0.35 * minWidth;
    const band = needed <= 0 || overlapX >= needed ? 0
      : Math.min(1, (needed - overlapX) / Math.max(1, needed));
    return order + band;
  }
  if (kind === "sequence") {
    const sameBand = overlapY > 0.35 * minHeight;
    if (sameBand) {
      const overlap = Math.max(0, a.right - b.left);
      return overlap <= 1 ? 0 : Math.min(1, overlap / areaScale);
    }
    const overlap = Math.max(0, a.bottom - b.top);
    return overlap <= 1 ? 0 : Math.min(1, overlap / areaScale);
  }
  const gapX = Math.max(0, a.left - b.right, b.left - a.right);
  const gapY = Math.max(0, a.top - b.bottom, b.top - a.bottom);
  const distance = Math.sqrt(gapX * gapX + gapY * gapY);
  if (kind === "adjacent") {
    const allowed = 16 + 0.25 * areaScale;
    return Math.min(1, Math.max(0, distance - allowed) / Math.max(1, areaScale + allowed));
  }
  return Math.min(1, distance / Math.max(1, areaScale * 4));
}

function seedClusterCost(kind, units) {
  if (units.length < 2) return 0;
  const rects = units.map(unit => unit.rect);
  if (rects.some(rect => !rect)) return 1;
  const union = seedFamilyRect(rects);
  let memberArea = 0;
  for (const rect of rects) memberArea += Math.max(0, rect.width * rect.height);
  const unionArea = union ? Math.max(0, union.width * union.height) : 0;
  if (memberArea <= 0 || unionArea <= 0) return 0;
  /* Adjacent all-pairs means one compact neighborhood, not a requirement that
   * every pair be physically touching. One intervening cell or a compact
   * multi-column arrangement stays free; distant outliers increase the union
   * area relative to the member area. */
  const ratio = unionArea / memberArea;
  const free = kind === "adjacent" ? 1.75 : 3;
  return Math.min(1, Math.max(0, ratio - free) / free);
}

function scoreTopologySeed(ctx, section, metrics) {
  const w = Object.assign(defaultWeights(), ctx.config.search.weights || {});
  const costs = { topology: [], adjacency: [], proximal: [] };
  if (!section.seedSpec) {
    return { score: 0, topology: 0, adjacency: 0, proximal: 0, terms: 0, violations: 0 };
  }
  const bucketFor = kind => kind === "adjacent" ? "adjacency"
    : (kind === "proximal" ? "proximal" : "topology");
  const add = (kind, a, b) => {
    costs[bucketFor(kind)].push(seedPairCost(kind, a, b));
  };
  const addAllPairs = (kind, units) => {
    if (units.length < 2) return;
    if (units.length === 2) {
      add(kind, units[0].rect, units[1].rect);
      return;
    }
    costs[bucketFor(kind)].push(seedClusterCost(kind, units));
  };
  const leaf = id => {
    const atom = metrics.atoms.get(id);
    return {
      atoms: [id],
      rect: atom ? seedRectFromBox(atom.rect) : null
    };
  };
  const walkTree = node => {
    if (typeof node === "string") return leaf(node);
    const units = node.members.map(member => walkTree(member));
    if (node.relation === "adjacent" || node.relation === "proximal") {
      addAllPairs(node.relation, units);
    }
    else {
      for (let i = 0; i + 1 < units.length; i++) {
        add(node.relation, units[i].rect, units[i + 1].rect);
      }
    }
    return {
      atoms: units.flatMap(unit => unit.atoms),
      rect: seedFamilyRect(units.map(unit => unit.rect))
    };
  };
  for (const tree of section.seedSpec.topology) walkTree(tree);
  for (const group of section.seedSpec.relations) {
    const units = group.members.map(leaf);
    if (group.mode === "all-pairs") {
      addAllPairs(group.kind, units);
    }
    else {
      for (let i = 0; i + 1 < units.length; i++) add(group.kind, units[i].rect, units[i + 1].rect);
    }
  }
  const topology = aggregateValues(costs.topology.length ? costs.topology : [0]);
  const adjacency = aggregateValues(costs.adjacency.length ? costs.adjacency : [0]);
  const proximal = aggregateValues(costs.proximal.length ? costs.proximal : [0]);
  const all = costs.topology.concat(costs.adjacency, costs.proximal);
  return {
    score: w.topology * topology + w.adjacency * adjacency + w.proximal * proximal,
    topology,
    adjacency,
    proximal,
    terms: all.length,
    violations: all.filter(cost => cost > 0.0001).length
  };
}

/* ---- search ------------------------------------------------------------ */

function evaluateCandidate(ctx, roots, sectionIndex, section) {
  ctx.roots = roots;
  renderAll(ctx);
  runSettleHook(ctx);
  const metrics = measureLayout(ctx);
  const layoutScore = scoreLayout(metrics, ctx.config.search.weights, sectionIndex);
  const seed = section ? scoreTopologySeed(ctx, section, metrics)
    : { score: 0, topology: 0, adjacency: 0, proximal: 0, terms: 0, violations: 0 };
  return { score: layoutScore + seed.score, layoutScore, seed, metrics };
}

function optimizeSection(ctx, section, deadline) {
  const search = ctx.config.search;
  const preserveOrder = orderIsPreserved(ctx);
  const sectionIndex = ctx.sections.indexOf(section);
  if (!section.atomIds.length) {
    ctx.roots[section.id] = { rows: [] };
    return {
      section: section.id, atoms: 0, evaluations: 0, score: 0,
      layoutScore: 0,
      seed: { score: 0, topology: 0, adjacency: 0, proximal: 0, terms: 0, violations: 0 },
      best: { rows: [] }
    };
  }

  let seed = normalizeRoot(section.seed || balancedSeed(section));
  let check = validateRoot(seed, section, ctx.atomInfo, preserveOrder);
  if (!check.valid) {
    seed = balancedSeed(section);
    check = validateRoot(seed, section, ctx.atomInfo, preserveOrder);
    if (!check.valid) throw new Error(`seed invalid for ${section.id}: ${check.errors.join("; ")}`);
  }

  let bestRoot = clone(seed);
  let bestEntry = null;
  let bestScore = Infinity;
  let evaluations = 0;
  const population = [];

  const consider = root => {
    const verdict = validateRoot(root, section, ctx.atomInfo, preserveOrder);
    if (!verdict.valid) return null;
    const roots = Object.assign({}, ctx.roots);
    roots[section.id] = clone(root);
    const result = evaluateCandidate(ctx, roots, sectionIndex, section);
    evaluations++;
    state.candidates++;
    const entry = {
      root: clone(root),
      score: result.score,
      layoutScore: result.layoutScore,
      seed: result.seed,
      metrics: result.metrics
    };
    if (result.score < bestScore) {
      bestScore = result.score;
      bestRoot = clone(root);
      bestEntry = entry;
    }
    return entry;
  };

  const first = consider(seed);
  if (first) population.push(first);

  const maxPopulation = Math.max(2, search.populationSize || 24);
  const eliteCount = Math.max(1, Math.min(search.eliteCount || 8, maxPopulation));
  const attempts = Math.max(1, search.mutationAttempts || 6);
  while (population.length < maxPopulation && performance.now() < deadline) {
    const candidate = clone(seed);
    for (let i = 0; i < attempts; i++) mutateRoot(candidate);
    const entry = consider(normalizeRoot(candidate));
    if (entry) population.push(entry);
  }
  population.sort((a, b) => a.score - b.score);

  let iterations = 0;
  const maxIterations = Math.max(1, search.maxIterations || 6000);
  while (performance.now() < deadline && iterations < maxIterations && population.length) {
    population.sort((a, b) => a.score - b.score);
    const elites = population.slice(0, eliteCount);
    const next = elites.slice();
    while (next.length < maxPopulation && performance.now() < deadline) {
      const parent = pick(elites);
      const child = clone(parent.root);
      for (let i = 0; i < attempts; i++) mutateRoot(child);
      const entry = consider(normalizeRoot(child));
      if (entry) next.push(entry);
      else iterations++;
    }
    population.length = 0;
    population.push(...next);
    iterations++;
  }

  ctx.roots[section.id] = clone(bestRoot);
  renderAll(ctx);
  return {
    section: section.id,
    atoms: section.atomIds.length,
    evaluations,
    iterations,
    score: Number.isFinite(bestScore) ? bestScore : null,
    layoutScore: bestEntry ? bestEntry.layoutScore : null,
    seed: bestEntry ? bestEntry.seed
      : { score: 0, topology: 0, adjacency: 0, proximal: 0, terms: 0, violations: 0 },
    best: clone(bestRoot)
  };
}

function runSearch(ctx) {
  ctx.roots = {};
  for (const section of ctx.sections) {
    ctx.roots[section.id] = normalizeRoot(section.seed || balancedSeed(section));
  }
  renderAll(ctx);
  runSettleHook(ctx);
  const search = ctx.config.search;
  const start = performance.now();
  const deadline = start + Math.max(0, search.budgetMs || 0);
  const report = [];
  for (let i = 0; i < ctx.sections.length; i++) {
    const remaining = Math.max(0, deadline - performance.now());
    const sectionsLeft = ctx.sections.length - i;
    const sectionDeadline = performance.now() + remaining / Math.max(1, sectionsLeft);
    report.push(optimizeSection(ctx, ctx.sections[i], sectionDeadline));
  }
  renderAll(ctx);
  runSettleHook(ctx);
  return { report, elapsedMs: performance.now() - start };
}
/* ---- final DOM validation and cleanup --------------------------------- */

function validateFinal(ctx) {
  const errors = [];
  const expected = [...ctx.atomElements.keys()];
  const seenElements = Array.from(ctx.contentArea.querySelectorAll("[data-layout-atom]"));
  const seen = seenElements.map(el => el.getAttribute("data-layout-atom"));
  if (seen.length !== expected.length) errors.push(`atom count ${seen.length} != ${expected.length}`);
  const seenSet = new Set(seen);
  if (seenSet.size !== seen.length) errors.push("duplicate atom ids in final DOM");
  for (const id of expected) {
    const el = ctx.atomElements.get(id);
    if (!el || !ctx.contentArea.contains(el)) errors.push(`atom ${id} missing from content area`);
  }
  for (const id of seen) if (!ctx.atomElements.has(id)) errors.push(`unexpected atom ${id}`);

  for (const row of Array.from(ctx.contentArea.querySelectorAll(".rows"))) {
    const isL1 = row.classList.contains("rows1");
    const isL2 = row.classList.contains("rows2");
    if (isL1 && isL2) errors.push("a row has both rows1 and rows2 classes");
    if (!isL1 && !isL2) {
      errors.push("a .rows row has neither rows1 nor rows2 class");
      continue;
    }
    if (isL1 && row.parentElement !== ctx.contentArea) errors.push("L1 row is not a direct child of .content-area");
    if (isL2 && (!row.parentElement || !row.parentElement.parentElement
        || !row.parentElement.parentElement.classList.contains("rows1"))) {
      errors.push("L2 row is not inside a level-1 cell");
    }
    for (const child of Array.from(row.children)) {
      if (tagOf(child) !== "div") errors.push(`L${isL1 ? 1 : 2} row holds <${tagOf(child)}>, not a div cell`);
      if (child.classList && child.classList.contains("rows")) errors.push("row is a direct child of a row");
    }
    if (isL1) {
      for (const cell of Array.from(row.children)) {
        const direct = Array.from(cell.children);
        const headings = direct.filter(el => tagOf(el) === "h3");
        const rows2 = direct.filter(el => el.classList.contains("rows2"));
        if (cell.classList.contains("block")) {
          if (!direct.length || direct[0] !== headings[0]) errors.push("block cell does not open with an h3");
          if (headings.length !== 1) errors.push(`block cell has ${headings.length} direct h3 headings`);
        }
        else if (headings.length) errors.push("plain L1 cell has a direct h3 but no block class");
        if (!rows2.length) errors.push("L1 cell has no L2 row");
        for (const child of direct) {
          if (tagOf(child) === "h3") continue;
          if (!child.classList.contains("rows2")) {
            errors.push(`L1 cell holds <${tagOf(child)}> directly, not an h3 or .rows.rows2`);
          }
        }
      }
    }
    else {
      for (const cell of Array.from(row.children)) {
        if (cell.querySelector(".rows")) errors.push("L2 cell contains a .rows row");
      }
    }
  }

  for (const h2 of Array.from(ctx.contentArea.querySelectorAll("h2"))) {
    if (h2.parentElement !== ctx.contentArea) errors.push("h2 is not a direct child of .content-area");
  }

  for (const anchor of Array.from(ctx.contentArea.querySelectorAll('a[href^="#"]'))) {
    const href = anchor.getAttribute("href");
    if (href && href.length > 1 && !document.getElementById(href.slice(1))) errors.push(`dead anchor ${href}`);
  }
  for (const image of Array.from(ctx.contentArea.querySelectorAll("img"))) {
    if (!image.complete || image.naturalWidth === 0) {
      errors.push(`image did not load: ${image.getAttribute("src") || "(no src)"}`);
    }
  }
  return errors;
}

function cleanup(ctx) {
  for (const el of Array.from(ctx.contentArea.querySelectorAll("[data-layout-atom]"))) {
    el.removeAttribute("data-layout-atom");
  }
  for (const el of Array.from(ctx.contentArea.querySelectorAll("[data-layout-block]"))) {
    el.removeAttribute("data-layout-block");
  }
  for (const el of Array.from(ctx.contentArea.querySelectorAll("[data-layout-section-index]"))) {
    el.removeAttribute("data-layout-section-index");
  }
  for (const el of Array.from(ctx.contentArea.querySelectorAll("[data-layout-row-index]"))) {
    el.removeAttribute("data-layout-row-index");
  }
}

function summarizeMetrics(metrics) {
  return {
    contentWidth: metrics.contentWidth,
    scrollWidth: metrics.scrollWidth,
    innerWidth: metrics.innerWidth,
    lineScale: metrics.lineScale,
    atoms: Array.from(metrics.atoms, ([id, a]) => ({
      id, kind: a.kind, sectionIndex: a.sectionIndex, rect: a.rect,
      lineCount: a.lineRects.length
    })),
    rows: metrics.rows.map(r => ({
      level: r.level,
      sectionIndex: r.sectionIndex,
      rowIndex: r.rowIndex,
      l1RowIndex: r.l1RowIndex,
      cellCount: r.cellCount,
      width: r.width,
      height: r.height,
      marginX: r.marginX,
      imbalance: r.imbalance,
      heightSpread: r.heightSpread,
      imbalanceExcess: r.imbalanceExcess,
      deadBand: r.deadBand,
      textWallUnits: r.textWallUnits,
      fragment: r.fragment,
      emptyCells: r.emptyCells,
      sparseCells: r.sparseCells,
      minCellWidth: r.minCellWidth
    }))
  };
}
function sectionMetricSummary(metrics, sectionIndex) {
  const l1 = metrics.rows.filter(r => r.level === 1 && r.sectionIndex === sectionIndex);
  const l2 = metrics.rows.filter(r => r.level === 2 && r.sectionIndex === sectionIndex);
  const values = (rows, key) => rows.map(r => r[key]);
  const max = valuesList => valuesList.length ? Math.max(...valuesList) : 0;
  return {
    l1Rows: l1.length,
    l2Rows: l2.length,
    deadBandMean: l1.length ? mean(values(l1, "deadBand")) : 0,
    deadBandMax: max(values(l1, "deadBand")),
    textWallUnitsMax: max(values(l2, "textWallUnits")),
    heightSpreadMax: max(values(l1.concat(l2), "heightSpread")),
    imbalanceExcessMax: max(values(l1.concat(l2), "imbalanceExcess")),
    fragmentMean: l1.length ? mean(values(l1, "fragment")) : 0,
    fragmentMax: max(values(l1, "fragment"))
  };
}

function scoreCurrentLayout(ctx, metrics) {
  const sections = [];
  const sectionTotals = [];
  ctx.sections.forEach((section, index) => {
    const layoutScore = scoreLayout(metrics, ctx.config.search.weights, index);
    const seed = scoreTopologySeed(ctx, section, metrics);
    sectionTotals.push(layoutScore + seed.score);
    sections.push({
      section: section.id,
      layoutScore,
      seed,
      metrics: sectionMetricSummary(metrics, index)
    });
  });
  /* A weak section must not disappear into a good page-wide average. The
   * report uses the same mean-plus-half-worst aggregation as row scoring. */
  const total = sectionTotals.length
    ? (mean(sectionTotals) + 0.5 * Math.max(...sectionTotals)) / 1.5
    : 0;
  return { total, sections };
}

/* ---- output ------------------------------------------------------------ */

function buildOutputHtml(ctx) {
  /* The optimizer measured Quiz B with the reveal class on; the saved page must start hidden. */
  document.body.classList.remove("quiz-b-revealed");
  if (window.EqualizeRows && typeof window.EqualizeRows.clean === "function") {
    try { window.EqualizeRows.clean(ctx.contentArea); }
    catch (e) { ctx.warnings.push(`EqualizeRows.clean threw: ${e && e.message || e}`); }
  }
  for (const el of Array.from(ctx.contentArea.querySelectorAll("[style]"))) {
    if (!el.getAttribute("style").trim()) el.removeAttribute("style");
  }
  return "<!DOCTYPE html>\n" + document.documentElement.outerHTML;
}

/* ---- entry ------------------------------------------------------------- */

function main() {
  installWatchdog();
  try {
    const config = readConfig();
    const topologySeed = readTopologySeed();
    seedRandom(config.search.seed);
    const contentArea = document.querySelector(config.contentArea);
    if (!contentArea) throw new Error(`Content area not found: ${config.contentArea}`);
    /* Quiz B is display:none in the authored page; measure it as visible so it gets a real layout. */
    document.body.classList.add("quiz-b-revealed");

    const ctx = {
      config,
      topologySeed,
      contentArea,
      atomAttribute: config.atomAttribute,
      atomElements: new Map(),
      atomInfo: new Map(),
      sections: [],
      prefixNodes: [],
      roots: {},
      warnings: []
    };

    derivePage(ctx);
    if (!ctx.sections.length) throw new Error("No sections found in .content-area");
    prepareTopologySeed(ctx);
    const preserveOrder = orderIsPreserved(ctx);
    for (const section of ctx.sections) {
      section.seed = normalizeRoot(section.seed || balancedSeed(section));
      const check = validateRoot(section.seed, section, ctx.atomInfo, preserveOrder);
      if (!check.valid) throw new Error(`Invalid seed for ${section.id}: ${check.errors.join("; ")}`);
    }

    const search = runSearch(ctx);
    renderAll(ctx);
    runSettleHook(ctx);

    let metrics = measureLayout(ctx);
    let scoring = scoreCurrentLayout(ctx, metrics);
    let score = scoring.total;
    let validationErrors = validateFinal(ctx);

    if (validationErrors.length) {
      for (const section of ctx.sections) ctx.roots[section.id] = normalizeRoot(section.seed);
      renderAll(ctx);
      runSettleHook(ctx);
      metrics = measureLayout(ctx);
      scoring = scoreCurrentLayout(ctx, metrics);
      score = scoring.total;
      const seedErrors = validateFinal(ctx);
      if (!seedErrors.length) {
        ctx.warnings.push(`search output failed validation; restored seed: ${validationErrors.join("; ")}`);
        validationErrors = [];
      }
      else validationErrors = seedErrors;
    }

    const ok = validationErrors.length === 0;
    cleanup(ctx);
    const html = buildOutputHtml(ctx);
    finish(ok, ok ? html : "", {
      sections: search.report,
      sectionScores: scoring.sections,
      topologySeed: ctx.topologySeed ? { sections: ctx.topologySeed.sections.length } : null,
      finalScore: score,
      validationErrors,
      consoleErrors: state.consoleErrors,
      warnings: ctx.warnings,
      metrics: summarizeMetrics(metrics),
      searchElapsedMs: Math.round(search.elapsedMs)
    });
  }
  catch (error) {
    finish(false, "", {
      ok: false,
      error: String(error && error.message ? error.message : error),
      stack: String(error && error.stack ? error.stack : "")
    });
  }
}

main();
})();