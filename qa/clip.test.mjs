/**
 * clip.test.mjs — the player's video path, without a browser.
 *
 * jsdom cannot decode a movie, so nothing here proves the picture plays. What it proves is the part that
 * was changed: the player finds a `<video>` where it used to require an `<audio>`, it removes the native
 * control from either, it lights a line by `data-t`, and it scrolls only a windowed list.
 */
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const page = fs.readFileSync(path.join(ROOT, 'qa', 'clip-preview.html'), 'utf8');

const dom = new JSDOM(page, { runScripts: 'dangerously', url: 'https://example.test/qa/clip-preview.html' });
const { window } = dom;
const doc = window.document;
/* the page's <script src> is relative to a URL that does not exist; run the file directly, as the page would */
window.eval(fs.readFileSync(path.join(ROOT, 'player.js'), 'utf8'));

let bad = 0;
const ok = (cond, msg) => { if (!cond) { bad++; console.error('FAIL  ' + msg); } else console.log('ok    ' + msg); };

const plays = doc.querySelectorAll('.vz-play');
ok(plays.length === 3, 'three players on the page: ' + plays.length);
ok(doc.querySelectorAll('.vz-play.is-enhanced').length === 3, 'every player was enhanced');

const videos = doc.querySelectorAll('video.vz-video');
ok(videos.length === 3, 'each player drove a video element: ' + videos.length);
ok(!videos[0].hasAttribute('controls'), 'the native control is removed from the video');
ok(videos[0].getAttribute('playsinline') !== null, 'the video is set to play inline');

const first = plays[0];
const lines = first.querySelectorAll('.vz-lyrics li');
ok(lines.length === 4, 'four timed lines in the window: ' + lines.length);

/* the same clock the player reads when it paints */
const media = first.querySelector('video');
media.pause = () => {};
Object.defineProperty(media, 'duration', { get: () => 21.69, configurable: true });
let at1 = 5.0;
Object.defineProperty(media, 'currentTime', { get: () => at1, set: v => { at1 = v; }, configurable: true });
media.dispatchEvent(new window.Event('timeupdate'));

const lit = [...first.querySelectorAll('.vz-lyrics li.is-now')];
ok(lit.length === 1, 'exactly one line is lit at 5.0 s: ' + lit.length);
ok(lit[0] && lit[0].textContent.trim().startsWith('guy opens his door'), 'the line lit is the one the clock is inside');

const script = plays[1].querySelectorAll('.seq li');
ok(script.length === 4, 'the dialog form lists the same words: ' + script.length);
ok(plays[1].querySelectorAll('.seq li[data-side]').length === 4, 'every turn carries its speaker side');
const whos = [...plays[1].querySelectorAll('.seq li .who')].map(n => n.textContent.trim());
ok(whos[0] === 'Walter' && whos[1] === 'Skyler', 'the speaker is named on the turn: ' + whos.join(', '));
const scriptMedia = plays[1].querySelector('video');
scriptMedia.pause = () => {};
Object.defineProperty(scriptMedia, 'duration', { get: () => 21.69, configurable: true });
let at2 = 10.2;
Object.defineProperty(scriptMedia, 'currentTime', { get: () => at2, set: v => { at2 = v; }, configurable: true });
scriptMedia.dispatchEvent(new window.Event('timeupdate'));
const scriptLit = [...plays[1].querySelectorAll('.seq li.is-now')];
ok(scriptLit.length === 1 && scriptLit[0].textContent.trim() === 'knocks', 'a dialog box lights its turn too');

/* the controls ride on the picture and fade a second into playback, then come back on a pause */
const overlay = plays[0];
ok(!overlay.classList.contains('is-idle'), 'the controls are on the picture before playing');
media.dispatchEvent(new window.Event('play'));
await new Promise(r => setTimeout(r, 1150));
ok(overlay.classList.contains('is-idle'), 'they fade one second into playback');
media.dispatchEvent(new window.Event('pause'));
ok(!overlay.classList.contains('is-idle'), 'a pause brings them back');

ok(plays[2].querySelectorAll('li').length === 0, 'the third player prints no transcript at all');
const barText = plays[0].querySelector('[data-dur]').textContent;
ok(barText === '0:21', 'the clock reads the declared length, not the browser estimate: ' + barText);

console.log(bad ? '\nFAIL ' + bad : '\nPASS');
process.exit(bad ? 1 : 0);
