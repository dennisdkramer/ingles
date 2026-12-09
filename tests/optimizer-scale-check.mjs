import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exe = process.env.PASS3_OPTIMIZER ||
  path.join(ROOT, "generation", "layout-optimizer", "build", "Release", "pass3_layout_optimizer.exe");
if (!fs.existsSync(exe)) {
  console.error(`optimizer scale check: build the optimizer first or set PASS3_OPTIMIZER (${exe})`);
  process.exit(1);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "ingles-optimizer-scale-"));
const css = `
  html,body{margin:0;padding:0}
  body{font-family:Arial,sans-serif;font-size:16px;line-height:1.4}
  .content-area{width:1000px;margin:0 auto}
  .rows{display:flex;gap:12px;align-items:stretch;margin:0 0 12px}
  .rows>div{flex:1 1 0;min-width:0}
  .rows>div>.rows:last-child{margin-bottom:0}
  p{margin:0;border:1px solid #bbb;padding:6px}
`;
const contract = (budgetMs) => JSON.stringify({
  search: {
    budgetMs,
    populationSize: 10,
    eliteCount: 4,
    mutationAttempts: 4,
    preserveOrder: true,
    seed: 42,
  },
});

function page(body, budgetMs = 0) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head>` +
    `<body><main class="content-area"><h1>Scale</h1>${body}` +
    `<script type="application/json" id="pass3-layout-contract">${contract(budgetMs)}</script>` +
    `</main></body></html>`;
}

function writeSeed(name, sections = 1) {
  const record = {
    version: 1,
    sections: Array.from({ length: sections }, () => ({ topology: [], relations: [] })),
  };
  const file = path.join(work, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(record));
  return file;
}

function optimize(name, html, seedFile) {
  const input = path.join(work, `${name}.html`);
  const output = path.join(work, `${name}-out.html`);
  const report = path.join(work, `${name}-report.json`);
  fs.writeFileSync(input, html);
  const run = spawnSync(exe, [
    "--input", input,
    "--output", output,
    "--report", report,
    "--topology-seed", seedFile,
    "--timeout-ms", "20000",
  ], { encoding: "utf8", timeout: 30000 });
  if (run.status !== 0) {
    console.error(run.stdout);
    console.error(run.stderr);
    throw new Error(`${name}: optimizer exited ${run.status}`);
  }
  const parsed = JSON.parse(fs.readFileSync(report, "utf8"));
  assert.equal(parsed.ok, true, `${name}: native wrapper failed`);
  assert.equal(parsed.result.ok, true, `${name}: ${JSON.stringify(parsed.result.validationErrors)}`);
  const htmlOut = fs.readFileSync(output, "utf8");
  return { result: parsed.result, html: htmlOut };
}

function atomCount(html) {
  return (html.match(/data-lid="n\d+"/g) || []).length;
}

try {
  const atoms = (count, text) => Array.from({ length: count }, (_, i) =>
    `<p data-lid="n${i + 1}">${text}</p>`).join("");
  const tiny = optimize("tiny", page(`<h2>Content</h2>${atoms(400, "word ".repeat(10))}`, 500),
    writeSeed("tiny"));
  const huge = optimize("huge", page(`<h2>Content</h2>${atoms(40, "word ".repeat(100))}`, 500),
    writeSeed("huge"));
  assert.equal(atomCount(tiny.html), 400);
  assert.equal(atomCount(huge.html), 40);
  for (const [name, entry] of [["tiny", tiny], ["huge", huge]]) {
    const section = entry.result.sectionScores[0];
    assert.ok(section, `${name}: missing section metrics`);
    for (const key of ["deadBandMean", "deadBandMax", "textWallUnitsMax", "fragmentMean"]) {
      assert.ok(Number.isFinite(section.metrics[key]), `${name}: ${key} is not finite`);
    }
    assert.ok(section.metrics.deadBandMean >= 0 && section.metrics.deadBandMean <= 1);
  }
  assert.ok(huge.result.sectionScores[0].metrics.textWallUnitsMax >
    tiny.result.sectionScores[0].metrics.textWallUnitsMax,
    "huge text regions should carry the larger text-wall measurement");

  const flat = optimize("flat",
    page('<h2>One</h2><p data-lid="n1">Alpha</p><p data-lid="n2">Beta</p><p data-lid="n3">Gamma</p>'),
    writeSeed("flat"));
  const wrapped = optimize("wrapped",
    page('<h2>One</h2><div class="rows"><div><div class="atom-wrap"><p data-lid="n1">Alpha</p></div></div>' +
      '<div><div class="atom-wrap"><p data-lid="n2">Beta</p></div>' +
      '<div class="atom-wrap"><p data-lid="n3">Gamma</p></div></div></div>'),
    writeSeed("wrapped"));
  assert.equal(flat.result.finalScore, wrapped.result.finalScore);
  assert.deepEqual(
    flat.result.metrics.atoms.map(a => a.rect),
    wrapped.result.metrics.atoms.map(a => a.rect),
    "Pass-2 wrappers and L3 structure must not change measured layout"
  );
  assert.ok(!/class="(section-shell|atom-wrap)"/.test(wrapped.html), "wrappers should be flattened");

  for (const [name, entry] of [["400 tiny", tiny], ["40 huge", huge]]) {
    const section = entry.result.sectionScores[0];
    console.log(`${name}: score=${entry.result.finalScore.toFixed(3)} ` +
      `L1=${section.metrics.l1Rows} L2=${section.metrics.l2Rows} ` +
      `dead=${section.metrics.deadBandMean.toFixed(3)} ` +
      `wall=${section.metrics.textWallUnitsMax.toFixed(1)} ` +
      `fragment=${section.metrics.fragmentMean.toFixed(3)}`);
  }
  console.log("wrapper/L3 invariance: identical score and atom rectangles");
  console.log("optimizer scale checks passed");
}
finally {
  fs.rmSync(work, { recursive: true, force: true });
}