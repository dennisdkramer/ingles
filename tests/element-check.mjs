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
assert.ok(index.formatting_policy.comment);
assert.match(index.formatting_policy.consumer_contract, /common_name and usage/);
assert.deepEqual(Object.keys(index).slice(0, 2), ['version', 'formatting_policy']);

const expectedIds = [
  'timeline-sequence', 'tense-axis', 'interactive-time-relation-axis', 'street-map',
  'chart-table', 'comic-strip-panels', 'dialog', 'video-clip', 'song-audio',
  'pair-contrast', 'parts-of-speech', 'inline-gloss', 'ruby-translation',
  'ruby-sound', 'bar-chart', 'percentage-ring', 'fill', 'mc', 'matching',
  'chunks', 'correction', 'translation', 'dictation', 'dialoggap', 'flip',
  'chartanswer', 'strip-panel-gaps', 'gap', 'write', 'choice-option',
  'question-item', 'listen-button', 'state-mark', 'quiz-sections',
  'game-catch-basket', 'game-whack-mole', 'game-stack-drop', 'game-flap-gate',
  'game-skeet-range', 'game-mine-grid', 'game-wordle-board',
  'game-crossword-board', 'game-echo-pads', 'game-bingo-card',
  'game-ladder-run', 'game-boss-raid', 'game-train-order',
];
assert.deepEqual(index.elements.map(entry => entry.id), expectedIds);
assert.equal(index.elements.length, 47);

for (const element of index.elements) {
  assert.deepEqual(Object.keys(element).slice(0, 2), ['common_name', 'usage'], `${element.id} first fields`);
  assert.match(element.usage, /Field map: parent=3-4/);
  assert.ok(element.id && element.entry_type);
  assert.equal(typeof element.inclusion_possibility, 'boolean');
  assert.equal(typeof element.parent.full_inclusion_instructions, 'string');
  assert.equal(typeof element.parent.markup, 'string');
  assert.ok(element.parent.markup.length > 0, `${element.id} has markup`);
  assert.equal('markup_asset' in element.parent, false, `${element.id} markup is inlined`);
  assert.equal(element.parent.marker, '[P]');
  assert.equal(typeof element.number, 'number');
  for (const version of element.versions) {
    assert.equal(typeof version.label, 'string');
    assert.equal('common_name' in version, false);
    assert.equal(version.marker, `[V${version.label}]`);
    assert.equal(version.number, `${element.number}.${version.label}`);
    assert.equal(typeof version.full_instructions, 'string');
    assert.equal(typeof version.markup, 'string');
  }
  for (const subelement of element.optional_subelements) {
    assert.equal(typeof subelement.label, 'string');
    assert.equal('common_name' in subelement, false);
    assert.equal(subelement.marker, `[${subelement.label}]`);
    assert.equal(subelement.number, `${element.number}.${subelement.label}`);
    assert.equal(typeof subelement.instructions, 'string');
    assert.equal(typeof subelement.markup, 'string');
  }
}

const byId = Object.fromEntries(index.elements.map(entry => [entry.id, entry]));
assert.doesNotMatch(byId['quiz-sections'].parent.full_inclusion_instructions, /mirrors Quiz A/);
assert.match(byId['quiz-sections'].parent.full_inclusion_instructions, /intelligently authored unskinned/);
assert.match(byId['quiz-sections'].parent.full_inclusion_instructions, /need not use the same activity type, item count, order, or one-to-one item mapping/);
assert.match(byId['quiz-sections'].parent.markup, /QUIZ_B_UNSKINNED_ACTIVITY_MARKUP/);
assert.equal(byId['parts-of-speech'].active, true);
assert.match(byId['parts-of-speech'].versions[0].markup, /pos-i-arr/);
assert.equal(byId['percentage-ring'].inclusion_possibility, false);
assert.match(byId['percentage-ring'].usage, /^DO NOT USE/);
assert.equal(byId['percentage-ring'].versions[0].label, 'a');
assert.match(byId['percentage-ring'].versions[0].markup, /class="meter"/);
assert.equal(byId['strip-panel-gaps'].entry_type, 'pointer');
assert.equal(byId['strip-panel-gaps'].target, 'comic-strip-panels');
assert.equal(byId['tense-axis'].optional_subelements[0].label, 'E1');
assert.match(byId['tense-axis'].optional_subelements[0].instructions, /cannot be used independently/);
assert.equal(byId['street-map'].parent.markup.includes('<svg'), true);
assert.ok(byId['street-map'].parent.markup.length > 10000);
assert.equal(byId['street-map'].parent.markup.includes('lesson1-The Capability Map'), false);
assert.equal(byId['street-map'].versions.length, 0);
assert.deepEqual(byId['chart-table'].versions.map(version => version.label), ['a']);
assert.deepEqual(byId['chart-table'].optional_subelements.map(subelement => subelement.label), ['E1', 'E2', 'E3', 'E4', 'E5']);
assert.equal(byId['correction'].versions.length, 0);
assert.deepEqual(byId['dictation'].versions.map(version => version.label), ['b']);
assert.equal(byId['chartanswer'].versions.length, 0);
assert.equal(byId['chartanswer'].optional_subelements.length, 0);
assert.match(byId['chartanswer'].parent.markup, /class="listen"/);
assert.equal(byId['game-catch-basket'].versions.length, 0);
assert.equal(byId['game-bingo-card'].versions.length, 0);
assert.match(byId['game-bingo-card'].parent.markup, /class="listen"/);
assert.match(byId['game-bingo-card'].parent.markup, /data-a=/);
assert.match(byId['game-bingo-card'].parent.full_inclusion_instructions, /Fallback: if data-a is omitted/);
assert.equal(byId['matching'].optional_subelements.length, 0);
assert.equal(index.elements.filter(entry => entry.entry_type === 'game').length, 13);
for (const id of ['set-grid', 'plain-numbered-sequence', 'reveal-panel', 'folded-section',
  'image-media-figure', 'map-response', 'level-chip', 'player-transport-controls',
  'recipient', 'time-line-primitive']) {
  assert.equal(id in byId, false, `${id} must not be a top-level entry`);
}

const list = run(['--list']);
for (const id of expectedIds) assert.match(list, new RegExp(id));
assert.doesNotMatch(list, /full_inclusion_instructions|\[\[/);

const timeline = run(['--id=timeline-sequence']);
assert.match(timeline, /data-mode="timeline"/);
assert.match(timeline, /<ol class="seq" data-mode="timeline" data-atom>/);
assert.doesNotMatch(timeline, /<li data-atom>/);
assert.match(timeline, /\[\[DATE_OR_STEP_LABEL\]\]/);
assert.doesNotMatch(timeline, /1990|First event/);

const comic = run(['--id=comic-strip-panels']);
assert.match(comic, /<div data-atom>/);
assert.doesNotMatch(comic, /<svg[^>]*data-atom/);
const stripGaps = run(['--id=strip-panel-gaps']);
assert.match(stripGaps, /\[\[COMIC_STRIP_PANELS_ATOM\]\]/);
const stripGapsA = JSON.parse(run(['--id=strip-panel-gaps', '--version=a', '--json']));
assert.match(stripGapsA.markup, /\[\[COMIC_STRIP_PANELS_ATOM\]\]\n<div class="qitem">/);
const past = JSON.parse(run(['--id=tense-axis', '--tense=simple-past', '--sentence=I wrote it.', '--json']));
assert.match(past.markup, /data-tense="simple-past"/);
assert.match(past.markup, /I wrote it\./);
assert.match(past.markup, /<svg/);
assert.doesNotMatch(past.markup, /\[\[(?:TENSE|SENTENCE_WITH_OPTIONAL_POS_MARKUP|PERFECT_MARK|GLOSSES)\]\]/);

const perfect = JSON.parse(run([
  '--id=tense-axis', '--tense=present-perfect', '--sentence=I have lost my keys.',
  '--gloss-before=started', '--gloss-now=result', '--json',
]));
assert.match(perfect.markup, /tln-span/);
assert.match(perfect.markup, /data-at="before">started</);
assert.match(perfect.markup, /data-at="now">result</);

const pastPerfect = JSON.parse(run([
  '--id=tense-axis', '--tense=past-perfect', '--sentence=I had left.', '--json',
]));
assert.match(pastPerfect.markup, /tln-sweep/);

const bilingual = JSON.parse(run([
  '--id=tense-axis', '--version=a', '--tense=present-perfect',
  '--sentence=I have lost my keys.', '--gloss-before=comecei', '--gloss-now=resultado', '--json',
]));
assert.equal(bilingual.selected_version, 'a');
assert.match(bilingual.markup, /data-at="before">comecei</);
assert.match(bilingual.markup, /data-at="now">resultado</);

const map = JSON.parse(run(['--id=street-map', '--json']));
assert.match(map.markup, /^<div class="vz-map">/);
assert.match(map.markup, /<svg/);
assert.match(map.markup, /<\/svg>/);
assert.equal(map.markup.includes('lesson1-The Capability Map'), false);

const chart = run(['--id=chart-table']);
assert.match(chart, /\[Va\]/);
assert.match(chart, /\[E1\]/);
assert.match(chart, /\[E5\]/);
assert.match(chart, /data-fit="content"/);
assert.match(chart, /figure class="chartwrap"/);

const pos = run(['--id=parts-of-speech', '--version=a']);
assert.match(pos, /pos-i-arr/);
const ring = run(['--id=percentage-ring', '--version=a']);
assert.match(ring, /class="meter"/);
const game = run(['--id=game-skeet-range']);
assert.match(game, /data-game="skeetRange"/);
assert.match(game, /class="game-list"/);
assert.match(game, /class="game-start"/);

const bad = spawnSync(process.execPath, [CLI, '--id=tense-axis', '--tense=not-a-tense', '--sentence=x'], { encoding: 'utf8' });
assert.notEqual(bad.status, 0);
assert.match(bad.stderr, /--tense must be one of/);
const badVersion = spawnSync(process.execPath, [CLI, '--id=timeline-sequence', '--version=a'], { encoding: 'utf8' });
assert.notEqual(badVersion.status, 0);
assert.match(badVersion.stderr, /unknown version/);

console.log('element registry checks: OK');