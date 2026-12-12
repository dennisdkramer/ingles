import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'generation', 'elements', 'element.mjs');
const INDEX = path.join(ROOT, 'generation', 'elements', 'index.json');

const run = args => execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });

const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
assert.equal(index.version, 1);
assert.ok(Array.isArray(index.elements) && index.elements.length >= 2);
for (const element of index.elements) {
  assert.ok(element.id && element.name && element.markup, 'element has id/name/markup');
  assert.ok(fs.existsSync(path.join(ROOT, 'generation', 'elements', element.markup)), `${element.id} markup exists`);
}

const list = run(['--list']);
assert.match(list, /timeline-sequence/);
assert.match(list, /tense-axis/);

const timeline = run(['--id=timeline-sequence']);
assert.match(timeline, /data-mode="timeline"/);
assert.match(timeline, /<li data-atom><span class="at">/);
assert.doesNotMatch(timeline, /\[\[/);

const past = run(['--id=tense-axis', '--tense=simple-past', '--sentence=I wrote it.']);
assert.match(past, /data-tense="simple-past"/);
assert.match(past, /I wrote it\./);
assert.match(past, /<svg/);
assert.doesNotMatch(past, /\[\[|\.\.\./);

const perfect = run([
  '--id=tense-axis', '--tense=present-perfect', '--sentence=I have lost my keys.',
  '--gloss-before=started', '--gloss-now=result'
]);
assert.match(perfect, /tln-span/);
assert.match(perfect, /data-at="before">started</);
assert.match(perfect, /data-at="now">result</);

const pastPerfect = run(['--id=tense-axis', '--tense=past-perfect', '--sentence=I had left.']);
assert.match(pastPerfect, /tln-sweep/);

const json = JSON.parse(run(['--id=timeline-sequence', '--json']));
assert.equal(json.id, 'timeline-sequence');
assert.match(json.markup, /data-mode="timeline"/);

const bad = spawnSync(process.execPath, [CLI, '--id=tense-axis', '--tense=not-a-tense', '--sentence=x'], { encoding: 'utf8' });
assert.notEqual(bad.status, 0);
assert.match(bad.stderr, /--tense must be one of/);

console.log('element registry checks: OK');