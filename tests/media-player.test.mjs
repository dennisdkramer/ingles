/**
 * clip.test.mjs — the player's video path and the three forms the words can take, without a browser.
 *
 * jsdom cannot decode a movie, so nothing here proves the picture plays. What it proves is what a lesson
 * depends on: the player finds a `<video>`, removes the native control, shows ONE subtitle line at a time
 * as the clock moves, and leaves an inert dialog untouched — no highlight, no keys, no seeking.
 */
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const page = fs.readFileSync(path.join(ROOT, 'tests', 'media-player-preview.html'), 'utf8');

const dom = new JSDOM(page, { runScripts: 'dangerously', url: 'https://example.test/tests/media-player-preview.html' });
const { window } = dom;
const doc = window.document;
window.eval(fs.readFileSync(path.join(ROOT, 'engines', 'media-player.js'), 'utf8'));

let bad = 0;
const ok = (cond, msg) => { if (!cond) { bad++; console.error('FAIL  ' + msg); } else console.log('ok    ' + msg); };

const plays = doc.querySelectorAll('.vz-play');
ok(plays.length === 3, 'three players on the page: ' + plays.length);
ok(doc.querySelectorAll('.vz-play.is-enhanced').length === 3, 'every player was enhanced');

const videos = doc.querySelectorAll('video.vz-video');
ok(videos.length === 3, 'each player drove a video element: ' + videos.length);
ok(!videos[0].hasAttribute('controls'), 'the native control is removed from the video');
ok(videos[0].getAttribute('playsinline') !== null, 'the video is set to play inline');

/* ---- 1 · subtitles: one line at a time, inside the frame ---- */
const subs = plays[0].querySelectorAll('.vz-sub li');
ok(subs.length === 4, 'the subtitle track holds one li per line: ' + subs.length);
ok(plays[0].querySelector('.vz-frame .vz-sub') !== null, 'the subtitles sit inside the frame, over the picture');

const media = plays[0].querySelector('video');
media.pause = () => {};
Object.defineProperty(media, 'duration', { get: () => 21.69, configurable: true });
let at1 = 5.0;
Object.defineProperty(media, 'currentTime', { get: () => at1, set: v => { at1 = v; }, configurable: true });
media.dispatchEvent(new window.Event('timeupdate'));

const lit = [...plays[0].querySelectorAll('.vz-sub li.is-now')];
ok(lit.length === 1, 'exactly one subtitle line is lit at 5.0 s: ' + lit.length);
ok(lit[0] && lit[0].textContent.trim().startsWith('guy opens his door'), 'the line lit is the one the clock is inside');

/* ---- 2 · the dialog is inert ---- */
const seq = doc.querySelector('.seq[data-play="clip-dialog"]');
ok(seq !== null, 'the dialog box is on the page, naming its player');
ok(seq.querySelectorAll('li[data-t]').length === 0, 'no dialog line carries a timestamp to seek to');
const dialogMedia = plays[1].querySelector('video');
dialogMedia.pause = () => {};
Object.defineProperty(dialogMedia, 'duration', { get: () => 21.69, configurable: true });
let at2 = 10.2;
Object.defineProperty(dialogMedia, 'currentTime', { get: () => at2, set: v => { at2 = v; }, configurable: true });
dialogMedia.dispatchEvent(new window.Event('timeupdate'));
ok(seq.querySelectorAll('li.is-now').length === 0, 'the dialog never lights a line, even as the clock moves');
ok(seq.querySelectorAll('li[role="button"]').length === 0, 'no dialog line became a button');
ok([...seq.querySelectorAll('li')].every(li => !li.hasAttribute('tabindex')), 'no dialog line is focusable');

/* ---- 3 · no words ---- */
ok(plays[2].querySelectorAll('li').length === 0, 'the third player prints no words at all');

const barText = plays[0].querySelector('[data-dur]').textContent;
ok(barText === '0:21', 'the clock reads the declared length, not the browser estimate: ' + barText);

console.log(bad ? '\nFAIL ' + bad : '\nPASS');
process.exit(bad ? 1 : 0);
