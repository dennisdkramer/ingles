import fs from 'fs';
import os from 'os';
import path from 'path';
import assert from 'assert/strict';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(ROOT, 'generation', 'media', 'clip.mjs'), 'utf8');
const start = source.indexOf('const arg =');
const end = source.indexOf('/* ---- the source and its captions');
assert.ok(start >= 0 && end > start, 'clip measurement slice is present');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-measure-'));
try {
  fs.mkdirSync(path.join(tmp, 'tracks', 'Test'), { recursive: true });
  fs.writeFileSync(
    path.join(tmp, 'tracks', 'Test', 'roadmap.md'),
    '## [1] - One\n- Vocabulary: alpha, beta, "hello, world"\n## [2] - Two\n- Vocabulary: gamma\n'
  );
  const argv = ['node', 'clip.mjs', '--lesson=1'];
  const factory = new Function(
    'fs', 'path', 'ROOT', 'process', 'argv',
    source.slice(start, end) + '\n;return { measure, reportMeasure };'
  );
  const { measure } = factory(fs, path, tmp, { argv }, argv);

  const english = measure([{ text: 'alpha and beta' }], 2, 'tracks/Test', 1, 'en-US');
  assert.equal(english.words, 3);
  assert.equal(english.paceOk, true);
  assert.equal(english.loadOk, true);
  assert.equal(english.ratio, 0);

  const phrase = measure([{ text: 'alpha hello world' }], 2, 'tracks/Test', 1, 'en-US');
  assert.equal(phrase.ratio, 0, 'quoted multiword vocabulary is known as a phrase and as words');

  const portuguese = measure([{ text: 'ação coração' }], 2, 'tracks/Test', 1, 'pt-BR');
  assert.equal(portuguese.words, 2);
  assert.equal(portuguese.vocabSkipped, true);
  assert.equal(portuguese.loadOk, true);
  assert.equal(portuguese.ratio, null);

  argv.push('--pace-cap=0', '--vocab-cap=0.5');
  const override = measure([{ text: 'alpha unknownword' }], 1, 'tracks/Test', 1, 'en-US');
  assert.equal(override.cap, 0);
  assert.equal(override.vocabCap, 0.5);
  assert.equal(override.paceOk, true);
  assert.equal(override.loadOk, true);

  console.log('clip measurement checks: OK');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}