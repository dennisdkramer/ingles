import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const engine2 = fs.readFileSync(path.join(ROOT, 'engines', 'engine2.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

function page({ rows = [], student = 'student@example' } = {}) {
  const dom = new JSDOM(`<!doctype html><html><head><style>${css}</style></head><body>
    <div id="toast"></div><div id="controlbar"></div>
    <main><div class="page-container"><div class="content-area">
      <h1>Test</h1>
      <section id="quiz-a"><div class="block">
        <p><input class="gap" data-answer="A"></p>
        <div class="qitem" data-a="x"><div class="qopts"><label><input type="radio" value="x"></label></div></div>
      </div></section>
      <section id="quiz-b"><h2 data-quiz-b>Quiz B</h2><div class="rows1"><div><div class="rows2"><div><div class="block" data-quiz-b>
        <p><input class="gap" data-answer="B"></p>
        <div class="qitem" data-a="y"><div class="qopts"><label><input type="radio" value="y"></label></div></div>
      </div></div></div></div></section>
    </div>
    <h2>Remarks</h2><textarea id="feed" rows="8"></textarea>
    </div></main>
  </body></html>`, {
    runScripts: 'dangerously',
    url: 'https://example.test/tracks/Test/lessons/lesson_01.html'
  });
  const w = dom.window;
  w.GUEST = false;
  w.gate = { email: 'teacher@example', teacher: true, teacherName: 'Teacher', track: 'Test', sig: '' };
  w.STUDENT = student;
  w.TRACK = 'Test';
  w.L = 1;
  w.SECRET = 'test';
  w.BACKPACK = 'https://example.test/backpack';
  w.layer = rows;
  w.sig = '';
  w.__sent = [];
  w.send = o => { w.__sent.push(o); };
  w.pendingFor = () => null;
  w.h = () => 'sig';
  w.who = () => 'aluno';
  w.toast = () => {};
  w.eodConfirm = async () => true;
  w.fetch = () => new Promise(() => {});
  w.eval(engine2);
  return { dom, w };
}

// Initial state: Quiz B is hidden by CSS and the reveal button is available.
{
  const { w } = page();
  const doc = w.document;
  assert.equal(doc.body.classList.contains('quiz-b-revealed'), false);
  assert.equal(w.getComputedStyle(doc.querySelector('h2[data-quiz-b]')).display, 'none');
  assert.equal(w.getComputedStyle(doc.querySelector('.rows1:has([data-quiz-b])')).display, 'none');
  const btn = doc.getElementById('quizbbtn');
  assert.ok(btn, 'reveal button exists beside Complete');
  assert.equal(btn.hidden, false);
  assert.equal(doc.getElementById('completebtn').nextSibling, btn, 'button is immediately after Complete');
}

// Reveal is one-way and writes a per-student/lesson row.
{
  const { w } = page();
  const doc = w.document;
  const btn = doc.getElementById('quizbbtn');
  btn.click();
  assert.equal(doc.body.classList.contains('quiz-b-revealed'), true);
  assert.equal(w.getComputedStyle(doc.querySelector('h2[data-quiz-b]')).display, 'block');
  assert.equal(w.getComputedStyle(doc.querySelector('.rows1:has([data-quiz-b])')).display, 'flex');
  assert.equal(btn.hidden, true);
  assert.equal(w.__sent.length, 1);
  assert.deepEqual(
    { action: w.__sent[0].action, type: w.__sent[0].type, id: w.__sent[0].id, data: w.__sent[0].data },
    { action: 'add', type: 'quiz_b', id: 'quiz_b_student@example_Test_1', data: '1' }
  );
  w.revealQuizB();
  assert.equal(w.__sent.length, 1, 'second reveal is a no-op');
}

// A stored row restores the revealed state for that student.
{
  const row = { id: 'quiz_b_student@example_Test_1', type: 'quiz_b', anchor: '', data: '1' };
  const { w } = page({ rows: [row] });
  assert.equal(w.document.body.classList.contains('quiz-b-revealed'), true);
  assert.equal(w.document.getElementById('quizbbtn').hidden, true);
}

// Complete reveals/locks Quiz A only; Quiz B remains independent.
{
  const { w } = page({ rows: [{ id: 'quiz_b_student@example_Test_1', type: 'quiz_b', anchor: '', data: '1' }] });
  const doc = w.document;
  doc.getElementById('completebtn').click();
  const a = doc.querySelector('#quiz-a input.gap');
  const b = doc.querySelector('#quiz-b input.gap');
  assert.equal(a.readOnly, true, 'Quiz A is locked by Complete');
  assert.ok(a.parentElement.querySelector('.ans'), 'Quiz A shows its key');
  assert.equal(b.readOnly, false, 'Quiz B is not locked by Complete');
  assert.equal(b.parentElement.querySelector('.ans'), null, 'Quiz B does not show its key');
  assert.equal(doc.querySelector('#quiz-b input[type="radio"]').disabled, false);
  assert.equal(doc.querySelector('#quiz-b .qitem').classList.contains('correct'), false);
  assert.equal(doc.body.classList.contains('quiz-b-revealed'), true, 'Complete does not re-hide Quiz B');
}

// Reveal state belongs to the current student only.
{
  const other = { id: 'quiz_b_other@example_Test_1', type: 'quiz_b', anchor: '', data: '1' };
  const { w } = page({ rows: [other] });
  assert.equal(w.document.body.classList.contains('quiz-b-revealed'), false);
  w.STUDENT = 'other@example';
  w.layer = [other];
  w.renderCompleteBtn();
  assert.equal(w.document.body.classList.contains('quiz-b-revealed'), true);
}

// Quiz B answers use the ordinary answer path, with their own anchors.
{
  const { w } = page();
  w.ansSet('quiz-b prompt', 'B answer', null);
  w.ansSet('quiz-a prompt', 'A answer', null);
  const answers = w.layer.filter(r => r.type === 'answer');
  assert.equal(answers.length, 2);
  assert.deepEqual(answers.map(r => r.anchor).sort(), ['quiz-a prompt', 'quiz-b prompt']);
}

// Shared CSS hides the markers until reveal and keeps Complete's style off Quiz B.
assert.match(css, /h2\[data-quiz-b\]\{display:none\}/);
assert.match(css, /\.rows1:has\(\[data-quiz-b\]\)\{display:none\}/);
assert.match(css, /body\.quiz-b-revealed h2\[data-quiz-b\]\{display:block\}/);
assert.match(css, /body\.quiz-b-revealed \.rows1:has\(\[data-quiz-b\]\)\{display:flex\}/);
assert.match(css, /body\.is-completed \[data-quiz-b\] \.gap\{background:transparent\}/);

console.log('quiz-b checks: OK');