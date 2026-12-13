/**
 * clip.mjs — find, prove, cut and time a video clip.
 *
 * WHICH CLIP. The rules for choosing one live here, above the code that finds and cuts it, because this is
 * where the choice is made. The element registry holds the markup; the roadmap's `Clip:` line is the media brief.
 *
 *   - THE ROADMAP NAMES THE PRIMARY MEDIA BRIEF. Pass 2 may add at most one supplemental media item, with no more
 *     than two clips and two audio files in a lesson. A clip two tracks share is allowed only when it is an
 *     exceptional example of the concept, and then it is ONE file: cut it once with `--shared` into
 *     assets/clips/shared/ and point both roadmaps at it — never two copies of the same footage.
 *   - WHEN A WINDOW FAILS A CAP, THE TWO CAPS ARE FIXED DIFFERENTLY. A vocabulary failure is a lesson-plan
 *     question: the clip already puts those words in context with meaning, so the lesson that uses it teaches
 *     them and records them in its Pass 2 words file, and the window stands. A pace failure is not fixable
 *     from the page — speech cannot be taught slower — so that window is replaced.
 *   - THE LINE THE LESSON PRINTS IS THE LINE THE CLIP SAYS, character for character, as `--finds` found it.
 *   - THE TAUGHT LINE IS FOUND, NEVER TYPED. `--finds` refuses a phrase the captions do not contain, which is
 *     also how a misheard caption is caught before it becomes a lesson's teaching line.
 *   - THE WINDOW IS A WHOLE EXCHANGE. Fifteen seconds is a target, not a limit: a coherent twenty-five keeps
 *     its length, and a clean eight-second exchange stays eight.
 *   - EVERY CUT LEAVES AIR AT BOTH ENDS: two seconds before the first caption and two after the last,
 *     faded in and out over 1.5 seconds. The exchange then starts and ends on purpose instead of at the seek,
 *     and the first word is not half-swallowed by a hard cut.
 *   - PACE IS MEASURED, NOT ASSUMED. The default cap rises from 2.7 words a second in lesson 1 to 3.7 at the
 *     end of the track. Override it with `--pace-cap=<w/s>` when the track's level calls for a different
 *     ceiling; `--pace-cap=0` disables the pace gate.
 *   - NEW WORDS ARE CAPPED AT 30% OF THE WINDOW for English targets, counted against the track's vocabulary
 *     up to that lesson plus a core list (function words, pronouns, classroom language). Override the share
 *     with `--vocab-cap=<0..1>`. The vocabulary gate is skipped for non-English target locales because the
 *     closed-class and inflection lists are English-specific.
 *   - INTELLIGIBLE BEATS CLEAN. Shouted or whispered is fine when the words land; fast and clear is fine;
 *     mumbled or buried under music is not.
 *   - WITHHOLDING THE WORDS IS A LESSON DECISION, NOT A SETTING. `none` belongs to a lesson that is *about*
 *     the clip's sound or delivery. In the introductory lessons a clip always prints its words: a student
 *     with no target-language captions cannot decode a line they have never seen.
 *   - NO BURNED-IN SUBTITLES (they double up with ours). A bleeped word stays as the gap the captions show — a
 *     lesson may ask what was said.
 *   - EVERY TRACK CHECKS THE WHOLE WINDOW, not only the taught line.
 *   - PROVENANCE GOES INTO THE FILE'S OWN TAGS (`-metadata comment=…`), never into a document in the repo.
 *
 * WHAT IT IS FOR. A lesson teaches from a real exchange: 15 seconds of people talking, cut from a long
 * captioned upload, with the words on the page so the student hears it and then reads it aloud with the
 * teacher. The transcript is never written by hand and never typed from memory: it comes from the
 * upload's own captions, and the phrase the lesson teaches is proved to exist before anything is cut.
 *
 * ROUTES
 *   node generation/media/clip.mjs --find-source="Breaking Bad scenes"        candidates, with caption availability
 *   node generation/media/clip.mjs --source=<id|url> --index                  fetch captions, cache them, print the count
 *   node generation/media/clip.mjs --source=<id> --finds="I'm the one who knocks"   locate the line, print context
 *   node generation/media/clip.mjs --source=<id> --line=412 --count=4 --track=tracks/Adult --out=knocks --finds="..."
 *   node generation/media/clip.mjs … --mode=dialog|subs|none                   how the page shows the words
 *   node generation/media/clip.mjs … --lesson=<n>                             measure pace and new words against the
 *                                                               roadmap. `--pace-cap=<w/s>` overrides the
 *                                                               default 2.7→3.7 ramp (0 disables); `--vocab-cap=<0..1>`
 *                                                               overrides the 30% English vocabulary cap. Non-English
 *                                                               locales skip that gate. Over either and nothing is
 *                                                               cut; `--force` ships anyway.
 *   node generation/media/clip.mjs … --sp="Jess,Mike"  --shared               names the speakers (required: dialog mode
 *                                                               refuses a window whose turns have no name);
 *                                                               `--shared` cuts one copy into
 *                                                               assets/clips/shared/ for two tracks
 *   node generation/media/clip.mjs … --link-only                              print the figure, cut nothing
 *   node generation/media/clip.mjs --recut=<slug|all> --track=tracks/Kids --file=<movie.mkv>
 *                                                               cut a shipped clip's own window again
 *                                                               with the current encoder and audit it:
 *                                                               no chapter track, mono at 128 kb/s,
 *                                                               a keyframe a second, the same length
 *
 * COHERENCE BEATS THE SECOND. `--min=15` is a target, not a rule: the window is always a whole line
 * range, and when the exchange runs past 15 seconds the clip keeps the exchange. A cut that ends
 * mid-line teaches a student to expect a sentence that is not there.
 *
 * WHAT COUNTS AS A GOOD WINDOW. The line proves the concept, the exchange is self-contained, no word is
 * blanked out of the taught line unless the lesson wants to ask what was said, and the delivery is
 * intelligible — a shout or a whisper is fine, an unintelligible one is not. Selection is a search over
 * `generation/media/clip-pools.json` with the concept's query from `generation/media/clip-patterns.json`, never a memory of famous
 * scenes; a montage's auto-captions are garbled and are rejected on sight.
 *
 * THE ROUTINE, once per lesson, in this order:
 *   1. read the lesson's entry and the concept it owns; choose a source from `generation/media/clip-pools.json` (or the local
 *      film with `--file` plus its subtitle track with `--subs`);
 *   2. `--finds="the words the concept needs"` to prove the line is really said;
 *   3. `--lesson=<n>` to measure pace and, for English targets, new words — a vocabulary failure means the
 *      lesson must teach those words (record them in its Pass 2 words file) or pick another window; a pace
 *      failure picks another window. Re-run until it passes;
 *   4. cut, then put the returned figure markup in the WIP fragment; leave the roadmap file unchanged. Keep
 *      the clip only for a contrast, a distinct meaning, pragmatic force, register, or discourse role that it
 *      makes visible; never merely label the form or its position in a story. Leave the feature off an
 *      ordinary example, and never add classroom procedure.
 * WHAT IS NOT PRINTED. No credit line, no source URL, no licence note: the owner ships these for private
 * teaching. The upload's id lives in `.cache/clips/<id>.json` (untracked) so a clip can be found and
 * recut, and `generation/media/clips.json` carries only the slug, the track, the length and the timed lines.
 */
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const CACHE = path.join(ROOT, '.cache', 'clips');
const CACHE_V = 5;   /* bump when the parser changes, so a stale index is rebuilt rather than trusted */




const MANIFEST = path.join(ROOT, 'generation', 'media', 'clips.json');
const POOLS = path.join(ROOT, 'generation', 'media', 'clip-pools.json');
const PATTERNS = path.join(ROOT, 'generation', 'media', 'clip-patterns.json');

/* One canonical track identity: the repo-relative folder path. The physical
   directory under assets/clips is a storage detail only; it is not a second
   track name, and legacy slugs are accepted only at the input boundary. */
const LEGACY_TRACKS = {
  'kids': 'tracks/Kids',
  'business': 'tracks/Business',
  'adult': 'tracks/Adult',
  'advanced-stem': 'tracks/Advanced - STEM',
  'advanced-aave': 'tracks/Advanced - AAVE',
  'memelord-mogger': 'tracks/Memelord Mogger',
  'english-basic-portuguese': 'tracks/Basic Portuguese',
  'gramatica-redacao': 'tracks/Gramatica e Redacao',
  'linguagem-figurativa-giria': 'tracks/Linguagem Figurativa e Giria',
};
function canonicalTrack(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw === 'shared') return 'shared';
  const wanted = raw.replace(/^tracks[\\/]/i, '').toLowerCase();
  let hit = '';
  try {
    const dir = path.join(ROOT, 'tracks');
    const found = fs.readdirSync(dir, { withFileTypes: true }).find(d =>
      d.isDirectory() && d.name.toLowerCase() === wanted);
    if (found) hit = 'tracks/' + found.name;
  } catch (e) { /* no tracks folder in a source-only checkout */ }
  if (hit) return hit;
  const legacy = LEGACY_TRACKS[raw.toLowerCase()];
  return legacy || raw;
}
function clipAssetDir(track) {
  if (!track || track === 'shared') return track || '';
  const name = track.split('/').pop();
  const root = path.join(ROOT, 'assets', 'clips');
  try {
    const found = fs.readdirSync(root, { withFileTypes: true }).find(d =>
      d.isDirectory() && d.name.toLowerCase() === name.toLowerCase());
    if (found) return found.name;
  } catch (e) { /* no clips yet: use the canonical folder name */ }
  return name;
}


const argv = process.argv.slice(2);
const arg = (name, dflt = '') => {
  const hit = argv.find(a => a === '--' + name || a.startsWith('--' + name + '='));
  if (!hit) return dflt;
  if (hit === '--' + name) return 'true';
  return hit.slice(name.length + 3);
};
const flag = name => argv.includes('--' + name);
const BROWSER = (argv.find(a => a.startsWith('--browser=')) || '').slice('--browser='.length);
const COOKIES = (argv.find(a => a.startsWith('--cookies=')) || '').slice('--cookies='.length);

/* Existing commands without --track keep their historical English defaults. A track is what makes
   acquisition reproduce the media language its lesson will teach. */
/* Caption platforms and ffmpeg use their own language codes. Keep those aliases here, at the media
   boundary; the track profile carries only the canonical target locale. */
const AUDIO_TAGS = {
  en: ['eng', 'en'],
  pt: ['por', 'pt'],
  es: ['spa', 'es'],
  fr: ['fra', 'fre', 'fr'],
  de: ['deu', 'ger', 'de'],
  it: ['ita', 'it'],
  nl: ['nld', 'dut', 'nl'],
  ja: ['jpn', 'ja'],
  ko: ['kor', 'ko'],
  zh: ['zho', 'chi', 'zh'],
  ru: ['rus', 'ru'],
  ar: ['ara', 'ar'],
  hi: ['hin', 'hi'],
};
const DEFAULT_MEDIA_LANGUAGE = { targetLocale: 'en-US', audioTags: ['eng', 'en'] };
function mediaLanguage() {
  const targetLocale = String(arg('target-locale', 'en-US')).trim() || 'en-US';
  if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(targetLocale)) {
    throw new Error('--target-locale must be a language tag, for example en-US');
  }
  const base = targetLocale.toLowerCase().split('-')[0];
  return { targetLocale, audioTags: AUDIO_TAGS[base] || [base] };
}
function targetCaptionKeys(language) {
  const base = String(language.targetLocale || 'en-US').toLowerCase().split('-')[0];
  const locale = String(language.targetLocale || base);
  const keys = [base];
  if (base === 'en') keys.push('en-orig');
  keys.push(locale, locale.toLowerCase());
  if (base === 'en') keys.push('en-GB', 'en-en');
  return [...new Set(keys)];
}
function captionMatches(lang, language) {
  const value = String(lang || '').toLowerCase();
  const base = String(language.targetLocale || 'en-US').toLowerCase().split('-')[0];
  return value === base || value.startsWith(base + '-');
}


const die = msg => { console.error('clip: ' + msg); process.exit(1); };

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Keep every script's letters and marks. An ASCII-only fold makes accented words collide with
   unrelated words and removes the distinction the lesson is teaching. */
const norm = s => s.toLowerCase().replace(/[’']/g, "'").replace(/\[[^\]]*\]/g, ' ').replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();

/* `--allow="Aang,Appa"` — the names the captions mangle. Auto-captions write "Yang" for Aang and "Apple"
   for Appa, and a phrase containing one would otherwise never be found. An allowed word is removed from
   both sides of the comparison, so the words that are actually taught still have to match exactly. */
const allowList = () => arg('allow').split(',').map(w => norm(w)).filter(Boolean);
const withAllowedGone = (s) => {
  let out = ' ' + norm(s) + ' ';
  for (const w of allowList()) out = out.split(' ' + w + ' ').join(' ');
  return out.replace(/\s+/g, ' ').trim();
};
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

async function ytDlp(target, opts) {
  const mod = await import('youtube-dl-exec');
  const base = Object.assign({ noWarnings: true, noUpdate: true }, opts);
  /* SOME SOURCES ARE ONLY THERE WHEN SIGNED IN. `--browser=chrome` hands yt-dlp the session the owner
     already has, which is what makes a gated show reachable at all; without it those uploads answer
     "this video is not available" and the search returns nothing usable. A Chromium browser newer than
     127 encrypts its cookie database beyond yt-dlp's reach (DPAPI), so `--cookies=<file>` takes the
     exported Netscape file instead — same session, no decryption. */
  if (BROWSER) base.cookiesFromBrowser = BROWSER;
  if (COOKIES) base.cookies = COOKIES;

  return mod.default(target, base);
}
async function ffmpegBin() {
  return (await import('ffmpeg-static')).default;
}

/* ---- captions ------------------------------------------------------------------------------- */

function stamp(vtt) {
  const m = vtt.trim().match(/(\d+):(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(\d+):(\d{1,2}):(\d{2})[.,](\d{1,3})/);
  if (!m) return null;
  const a = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
  const b = (+m[5]) * 3600 + (+m[6]) * 60 + (+m[7]) + (+m[8]) / 1000;
  return { start: a, end: b };
}

/**
 * A VTT cue becomes one row of NEW words. Auto-captions scroll: each cue repeats the end of the one
 * before it and adds the next words, so the raw file says "…who you're" / "me no you clearly don't know
 * who you're talking to…". The repeat is found as the longest run where the previous cue's tail is this
 * cue's head, and only the words after it are kept — the line the student reads is what was said at that
 * moment, not the same phrase three times.
 */
function parseVtt(vtt) {
  const cues = [];
  const chunks = vtt.replace(/\r/g, '').split(/\n{2,}/);
  for (const chunk of chunks) {
    const lines = chunk.split('\n').filter(l => l.trim() !== '' && !/^WEBVTT/.test(l) && !/^NOTE/.test(l));
    const at = lines.findIndex(l => l.includes('-->'));
    if (at < 0) continue;
    const span = stamp(lines[at]);
    if (!span) continue;
    let text = lines.slice(at + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
    /* WHO IS TALKING. `>>` marks a change of speaker in YouTube captions, and an official scene's
       caption often names the speaker outright ("Dennis: …"). Both are kept: the first as a turn that
       changes hands, the second as a name. A cue with neither belongs to whoever spoke last. */
    const named = text.match(/^\s*\[?([A-Z][A-Za-z .'-]{1,24})\]?\s*:\s+/) || text.match(/^\s*([A-Z][A-Za-z .'-]{1,24}):\s+/);
    const speaker = /^\s*>>/.test(text) || !!named;
    const name = named ? named[1].trim() : '';
    text = text.replace(/\s*>>\s*/g, ' ').replace(/^\s*\[?[A-Z][A-Za-z .'-]{1,24}\]?\s*:\s+/, '');
    /* Events are not speech. `[music]`, `[applause]`, `[laughter]` and their friends are removed wherever
       they sit in a cue; a blanked word (`[__]`) is kept, because a lesson may want to ask what was said. */
    text = text
      .replace(/\[(music|applause|laughter|laughs|laughing|inaudible|silence|sighs|cheering|noise|clicking|beeping|crosstalk|indistinct)\]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || /^\[[^\]]+\]$/.test(text)) continue;
    cues.push({ start: span.start, end: span.end, text, speaker, name });


  }

  const rows = [];
  let carry = [];
  for (const c of cues) {
    const words = c.text.split(' ');
    let overlap = 0;
    for (let n = Math.min(carry.length, words.length); n > 0; n--) {
      if (carry.slice(-n).join(' ') === words.slice(0, n).join(' ')) { overlap = n; break; }
    }
    const fresh = words.slice(overlap).join(' ').trim();
    carry = words;
    if (!fresh) {
      if (rows.length) {
        const prev = rows[rows.length - 1];
        prev.end = Math.max(prev.end, c.end);
      }
      continue;
    }
    rows.push({
      start: c.start,
      end: c.end,
      text: fresh,
      blank: /\[[^\]]*\]|__/.test(fresh),
      speaker: c.speaker,
      name: c.name,
    });

  }
  return rows.filter(r => r.end - r.start > 0.15);
}


/* ---- the file the page ships ---------------------------------------------------------------- */

/** mp4 length from the moov/mvhd box — the file's own answer, not the browser's estimate. */
function mp4Duration(file) {
  const buf = fs.readFileSync(file);
  const idx = buf.indexOf(Buffer.from('mvhd'));
  if (idx < 0) return 0;
  const version = buf[idx + 4];
  if (version === 1) {
    const timescale = buf.readUInt32BE(idx + 24);
    const duration = Number(buf.readBigUInt64BE(idx + 28));
    return timescale ? duration / timescale : 0;
  }
  const timescale = buf.readUInt32BE(idx + 16);
  const duration = buf.readUInt32BE(idx + 20);
  return timescale ? duration / timescale : 0;
}

/* ---- THE TWO RULES THAT DECIDE WHETHER A WINDOW MAY SHIP, both measured here rather than eyeballed.
   PACE rises with the lesson: 2.7 words a second at lesson 1, 3.7 at the last teaching lesson of the track,
   linear in between — the same ramp in all three tracks. NEW WORDS are at most 30% of the window's words,
   counted against everything the track has taught up to and including this lesson (each entry's
   `Vocabulary:` line). A word the roadmap lists in a phrase counts as its own word too. Both are printed on
   every cut, pass or fail; `--force` ships a window that fails, and says so in its output. */
function roadmapFacts(track, lesson) {
  const file = path.join(ROOT, track, 'roadmap.md');
  const text = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
  const entries = text.split(/^## /m).slice(1).map(chunk => {
    const head = chunk.split('\n')[0].trim();
    const n = +(head.match(/^\[(\d+)\]/) || [])[1];
    const raw = (chunk.match(/^\s*-\s*Vocabulary:(.*)$/m) || [, ''])[1];
    const words = (raw.match(/"[^"]*"|[^,]+/g) || [])
      .map(w => w.trim().replace(/^"|"$/g, '').toLowerCase()).filter(Boolean);
    return { n, head, words };
  }).filter(e => e.n);
  const teaching = entries.filter(e => !/EXAM/i.test(e.head));
  const last = teaching.length ? teaching[teaching.length - 1].n : 1;
  const known = new Set();
  const addKnown = word => {
    const clean = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
    if (clean) known.add(clean);
  };
  entries.filter(e => e.n <= lesson).forEach(e => {
    e.words.forEach(w => { addKnown(w); w.split(/\s+/).forEach(addKnown); });
  });
  return { last, known };
}

/* CLOSED-CLASS WORDS ARE NOT "NEW WORDS". The roadmap's `Vocabulary:` line lists what a lesson teaches as
   vocabulary — its content words. A window is not 100% unfamiliar because it says "this" and "have": those
   are the grammar the course teaches as structure, in a set of about forty words a beginner meets in the
   first lessons. They are counted separately and never against the 30%. */
const CLOSED = new Set(('a an the this that these those some any no not so and or but if because while when ' +
  'i you he she it we they me him her us them my your his its our their mine yours hers ours theirs ' +
  'am is are was were be been being do does did done have has had having ' +
  'will would can could may might must shall should ' +
  'in on at to for of with from by about into over under up down out off ' +
  'there here what who whom which whose how why where ' +
  'very too just also only then than as well all both each every more most much many few little ' +
  'oh yeah ok okay oh hey hi yes right now s t re ll ve d m').split(/\s+/));

/* A WORD COUNTS AS KNOWN IN ANY OF ITS ORDINARY FORMS. `makes` is `make`, `found` is `find`, `trips` is
   `trip`: the roadmap lists lemmas, a clip says inflections, and comparing the two literally would call a
   known word new. So each known word is expanded once into the forms the course will meet, and a window word
   is known if that set holds it. */
function inflect(base) {
  const out = new Set([base]);
  const add = w => { if (w.length > 1) out.add(w); };
  add(base + 's'); add(base + 'es'); add(base + 'ed'); add(base + 'ing');
  if (/e$/.test(base)) { add(base + 'd'); add(base.slice(0, -1) + 'ing'); }
  if (/y$/.test(base)) { add(base.slice(0, -1) + 'ies'); add(base.slice(0, -1) + 'ied'); }
  /* the irregulars the course actually teaches */
  const IRREG = { find: ['found'], take: ['took', 'taken'], keep: ['kept'], leave: ['left'], buy: ['bought'],
    bring: ['brought'], catch: ['caught'], throw: ['threw', 'thrown'], break: ['broke', 'broken'],
    fall: ['fell', 'fallen'], go: ['went', 'gone'], come: ['came'], eat: ['ate', 'eaten'], see: ['saw', 'seen'],
    say: ['said'], tell: ['told'], make: ['made'], get: ['got'], give: ['gave', 'given'], put: ['put'],
    read: ['read'], run: ['ran'], win: ['won'], lose: ['lost'], send: ['sent'], spend: ['spent'],
    sell: ['sold'], hear: ['heard'], feel: ['felt'], write: ['wrote', 'written'], meet: ['met'],
    sit: ['sat'], stand: ['stood'], pay: ['paid'], teach: ['taught'], think: ['thought'], hold: ['held'],
    have: ['had'], do: ['did', 'done'], be: ['was', 'were', 'been'], good: ['better', 'best'],
    bad: ['worse', 'worst'] };
  (IRREG[base] || []).forEach(add);
  return out;
}

function measure(spoken, seconds, track, lesson, locale) {
  const words = spoken.map(l => l.text).join(' ').toLowerCase()
    .replace(/[^\p{L}'’ ]+/gu, ' ').split(/\s+/).filter(Boolean);
  const out = { words: words.length, seconds, pace: seconds > 0 ? words.length / seconds : 0 };
  if (!lesson) return out;
  const { last, known } = roadmapFacts(track, lesson);
  const capArg = arg('pace-cap', '');
  const cap = capArg === '' ? 2.7 + (3.7 - 2.7) * Math.max(0, Math.min(1, (lesson - 1) / Math.max(1, last - 1))) : Number(capArg);
  const vocabArg = arg('vocab-cap', '');
  const vocabCap = Math.max(0, Math.min(1, vocabArg === '' ? 0.30 : Number(vocabArg)));
  out.lesson = lesson;
  out.last = last;
  out.cap = cap;
  out.vocabCap = vocabCap;
  out.locale = locale || 'en-US';
  out.paceOk = cap > 0 ? out.pace <= cap : true;
  /* The closed-class and inflection lists are English-specific. Other target locales still get a pace
     measurement, but not a vocabulary gate that would misread their words as unknown. */
  if (!/^en(?:-|$)/i.test(out.locale)) {
    out.unknown = [];
    out.ratio = null;
    out.loadOk = true;
    out.vocabSkipped = true;
    return out;
  }
  const allowed = new Set(allowList());
  const forms = new Set();
  known.forEach(w => inflect(w).forEach(f => forms.add(f)));
  const unknown = words.filter(w => !CLOSED.has(w) && !allowed.has(w) && !forms.has(w) && w.length > 1);
  out.unknown = unknown;
  out.ratio = words.length ? unknown.length / words.length : 0;
  out.loadOk = out.ratio <= vocabCap;
  return out;
}

function reportMeasure(m, force) {
  const line = 'pace ' + m.pace.toFixed(2) + ' w/s' + (m.cap != null
    ? ' (cap ' + m.cap.toFixed(2) + ' at lesson ' + m.lesson + '/' + m.last + ')' : '');
  if (m.cap == null) { console.log(line); return true; }
  if (m.vocabSkipped) console.log(line + ' · vocabulary gate skipped for ' + m.locale);
  else console.log(line + ' · new words ' + m.unknown.length + ' of ' + m.words + ' (' +
    Math.round(m.ratio * 100) + '%, cap ' + Math.round(m.vocabCap * 100) + '%)');
  if (!m.paceOk) console.log('  over the pace cap: ' + (m.pace - m.cap).toFixed(2) + ' w/s of speech too fast, ' +
    'or a longer window');
  if (!m.loadOk) console.log('  over the vocabulary cap: ' + m.unknown.slice(0, 8).join(', ') +
    (m.unknown.length > 8 ? ' …' : ''));
  if (m.paceOk && m.loadOk) return true;
  if (force) { console.log('  --force: shipped anyway'); return true; }
  return false;
}

/* ---- the source and its captions ------------------------------------------------------------ */

async function findSource(query, language = DEFAULT_MEDIA_LANGUAGE) {
  /* Some uploads answer "this video is not available" and yt-dlp exits non-zero while still printing the
     results it did get. The partial JSON is worth keeping: a show whose videos are mostly blocked usually
     still has a few that are not, and the list is how we find out which. */
  let table;
  try {
    table = await ytDlp('ytsearch8:' + query, { dumpSingleJson: true, skipDownload: true });
  } catch (err) {
    const out = String((err && err.stdout) || '');
    const at = out.indexOf('{');
    if (at < 0) die('every result for "' + query + '" is unavailable from this network');
    table = JSON.parse(out.slice(at));
  }
  const list = (table.entries || []).filter(Boolean);
  if (!list.length) die('no usable result for "' + query + '" — every hit is unavailable or empty');

  console.log('candidates for "' + query + '" (' + language.targetLocale + '):');
  for (const v of list) {
    const human = Object.keys(v.subtitles || {}).filter(k => captionMatches(k, language));
    const auto = Object.keys(v.automatic_captions || {}).filter(k => captionMatches(k, language));
    console.log('  ' + v.id + '  ' + String(clock(v.duration)).padStart(6) +
      '  ' + (human.length ? 'human:' + human.join('/') : auto.length ? 'auto:' + auto.join('/') : 'NO CAPTIONS') +
      '  ' + String(v.title).slice(0, 62));
  }
  console.log('\nA source needs captions: the transcript is its, never ours. Long uploads carry them; a');
  console.log('two-minute scene usually does not, and a blocked upload says so by not appearing here.');
}

/* ---- pools and patterns --------------------------------------------------------------------- */

/**
 * A POOL is a show's indexed sources. Selection is a search over the pool, not a memory of famous
 * scenes: `generation/media/clip-pools.json` names the uploads, and every candidate comes out of their captions.
 */
async function loadPool(name, language = DEFAULT_MEDIA_LANGUAGE) {
  if (!fs.existsSync(POOLS)) die('no ' + path.relative(ROOT, POOLS) + ' — a pool is a list of indexed source ids');
  const table = JSON.parse(fs.readFileSync(POOLS, 'utf8'));
  const ids = table[name];
  if (!ids || !ids.length) die('no pool "' + name + '" in ' + path.relative(ROOT, POOLS));
  const out = [];
  for (const id of ids) {
    try { out.push(await loadSource(id, language)); }
    catch (err) { console.error('pool: skipping ' + id + ' — ' + err.message); }
  }
  if (!out.length) die('pool "' + name + '" yielded no indexed source');
  return out;
}

/**
 * A CONCEPT is a query. `generation/media/clip-patterns.json` maps a roadmap concept slug to the regex that finds it
 * in a transcript, the words that disqualify a window, and — for a lesson that teaches a contrast — the
 * concept that must appear beside it. That file is where selection quality lives.
 */
function loadPattern(slug) {
  if (!fs.existsSync(PATTERNS)) die('no ' + path.relative(ROOT, PATTERNS));
  const table = JSON.parse(fs.readFileSync(PATTERNS, 'utf8'));
  const pat = table[slug];
  if (!pat) die('no pattern for "' + slug + '" — add it to ' + path.relative(ROOT, PATTERNS));
  return pat;
}

function scanFor(src, pat, span) {
  const find = new RegExp(pat.find, 'i');
  const avoid = pat.avoid ? new RegExp(pat.avoid, 'i') : null;
  const withIt = pat.with ? (() => {
    const partner = loadPattern(pat.with);
    return { name: pat.with, re: new RegExp(partner.find, 'i') };
  })() : null;

  const hits = [];
  for (let i = 0; i < src.rows.length; i++) {
    const win = src.rows.slice(i, i + span).map(r => r.text).join(' ');
    if (!find.test(win)) continue;
    if (avoid && avoid.test(win)) continue;
    const wide = src.rows.slice(Math.max(0, i - 1), i + span + 1).map(r => r.text).join(' ');
    const hasPartner = withIt ? withIt.re.test(wide) : true;
    hits.push({ line: i + 1, text: win, partner: withIt ? hasPartner : null });
  }
  /* one candidate per run: rows are cue-sized, so a sentence yields several consecutive hits */
  return hits.filter((h, i) => i === 0 || h.line - hits[i - 1].line > span - 1);
}


async function loadSource(idOrUrl, language = DEFAULT_MEDIA_LANGUAGE) {
  fs.mkdirSync(CACHE, { recursive: true });
  const id = (idOrUrl.match(/[?&]v=([\w-]{11})/) || idOrUrl.match(/^([\w-]{11})$/) || [])[1] || idOrUrl;
  const cached = path.join(CACHE, id + '.json');
  if (fs.existsSync(cached) && !flag('reindex')) {
    const saved = JSON.parse(fs.readFileSync(cached, 'utf8'));
    if (saved.v !== CACHE_V) {
      console.log('index: ' + clock(saved.duration) + ' cached by an older parser — rebuilding');
    } else if (captionMatches(saved.lang, language)) {
      console.log('index: ' + saved.rows.length + ' lines, ' + clock(saved.duration) + ', ' +
        (saved.human ? 'human captions (' + saved.lang + ')' : 'auto captions (' + saved.lang + ')'));
      return saved;
    } else {
      console.log('index: cached ' + saved.lang + ' captions are not ' + language.targetLocale + ' — rebuilding');
    }
  }

  const meta = await ytDlp('https://www.youtube.com/watch?v=' + id, { dumpSingleJson: true, skipDownload: true });
  const pick = (obj) => {
    const keys = Object.keys(obj || {});
    for (const k of targetCaptionKeys(language)) if (obj && obj[k]) return { lang: k, tracks: obj[k] };
    const base = String(language.targetLocale || '').toLowerCase().split('-')[0];
    const any = keys.find(k => k === base || k.toLowerCase().startsWith(base + '-'));
    return any ? { lang: any, tracks: obj[any] } : null;
  };
  const human = pick(meta.subtitles);
  const auto = pick(meta.automatic_captions);
  const chosen = human || auto;
  if (!chosen) die('this upload has no ' + language.targetLocale + ' captions — pick another source');

  const track = chosen.tracks.find(t => t.ext === 'vtt') || chosen.tracks[0];
  const res = await fetch(track.url);
  if (!res.ok) die('captions could not be fetched (' + res.status + ')');
  const rows = parseVtt(await res.text());
  if (!rows.length) die('the caption file parsed to nothing');

  const saved = {
    v: CACHE_V,
    id,
    title: meta.title,
    duration: meta.duration,
    human: !!human,
    lang: chosen.lang,
    rows,
  };
  fs.writeFileSync(cached, JSON.stringify(saved, null, 1));
  console.log('index: ' + rows.length + ' lines, ' + clock(meta.duration) + ', ' +
    (human ? 'human captions (' + chosen.lang + ')' : 'auto captions (' + chosen.lang + ')'));
  return saved;
}

/* THE FILE'S OWN ANSWER, ASKED OF THE DECODER. `mp4Duration` reads `mvhd`, and a file cut with a seek can
   carry a header written from the source's position — a 7.8-second clip whose header claimed 1:37, which
   put a lie in `data-duration` and made the page's clock wrong. ffmpeg reports what it will actually play,
   so that is what the page ships; the box read stays as the fallback for a build without ffmpeg. */
/* what a shipped file says about itself: the source, not a table in the repo */
function clipSource(src) {
  if (src.file) return path.basename(src.file);
  if (src.id) return 'https://www.youtube.com/watch?v=' + src.id;
  return String(src.title || 'unknown source');
}

async function durationOf(file) {
  const ff = await ffmpegBin();
  let err = '';
  try { await run(ff, ['-hide_banner', '-i', file], { maxBuffer: 1024 * 1024 * 16 }); }
  catch (e) { err = String((e && e.stderr) || ''); }
  const m = err.match(/Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/);
  if (m) return (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
  return mp4Duration(file);
}


/**
 * An SRT cue is the same thing a VTT cue is: a start, an end and some words. The differences that
 * matter are the comma before the milliseconds, the `<i>` tags and the ASS override blocks (`{\an8}`),
 * and the dash a file uses to put two speakers inside one cue — that dash is a change of turn, which
 * is exactly what `speaker` records.
 */
function parseSrt(text) {
  const rows = [];
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').filter(l => l.trim() !== '');
    const at = lines.findIndex(l => l.includes('-->'));
    if (at < 0) continue;
    const m = lines[at].match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
    if (!m) continue;
    const start = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
    const end = (+m[5]) * 3600 + (+m[6]) * 60 + (+m[7]) + (+m[8]) / 1000;
    const body = lines.slice(at + 1);
    let speaker = false;
    const words = body.map(l => {
      let t = l.replace(/\{\\[^}]*\}/g, '').replace(/<[^>]+>/g, '').trim();
      if (/^[-–—]\s?/.test(t)) { speaker = true; t = t.replace(/^[-–—]\s?/, ''); }
      return t;
    }).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    if (!words) continue;
    const row = { start, end, text: words };
    if (speaker) row.speaker = true;
    const named = words.match(/^([A-Z][A-Za-z.'\- ]{1,20}):\s+(.*)$/);
    if (named) { row.name = named[1].trim(); row.text = named[2]; }
    if (/\[[^\]]*\]|\([^)]*(?:music|laughs|sighs|breath)[^)]*\)/i.test(row.text) && !/[a-z]{3}/i.test(row.text.replace(/\[[^\]]*\]|\([^)]*\)/g, '')))
      continue;                                    /* a cue that is only a sound tag is not speech */
    rows.push(row);
  }
  return rows.filter(r => r.end - r.start > 0.15);
}

/**
 * A SOURCE CAN BE A FILE. Downloading a season with its subtitle track gives clean, punctuated text
 * and a cut that costs a seek: the same transcript rules apply, and `file` is what `cut()` cuts from.
 * The parsed track is cached beside the YouTube indexes so a scan over it is instant.
 */
async function loadSubsSource(subsPath, moviePath, language = DEFAULT_MEDIA_LANGUAGE) {
  const abs = path.resolve(ROOT, subsPath);
  if (!fs.existsSync(abs)) die('no subtitle file at ' + subsPath);
  fs.mkdirSync(CACHE, { recursive: true });
  /* Captions and audio must be the same language; the profile is the single source of truth. */
  const sourceLang = String(language.targetLocale || 'en-US').split('-')[0];
  const id = 'file-' + path.basename(abs).replace(/[^\w-]+/g, '-');
  const cached = path.join(CACHE, id + '.json');
  const stamp = fs.statSync(abs).mtimeMs;
  if (fs.existsSync(cached) && !flag('reindex')) {
    const saved = JSON.parse(fs.readFileSync(cached, 'utf8'));
    if (saved.stamp === stamp && saved.lang === sourceLang) {
      saved.file = moviePath ? path.resolve(ROOT, moviePath) : saved.file;
      console.log('index: ' + saved.rows.length + ' lines from ' + subsPath +
        (saved.duration ? ', ' + clock(saved.duration) : ''));
      return saved;
    }
  }
  const text = fs.readFileSync(abs, 'utf8');
  const rows = /-->/.test(text) && text.includes(',') && !/^WEBVTT/m.test(text) ? parseSrt(text) : parseVtt(text);
  if (!rows.length) die('the subtitle file parsed to nothing');
  const saved = {
    v: CACHE_V,
    id, title: path.basename(abs), duration: rows[rows.length - 1].end,
    human: true, lang: sourceLang, rows, stamp,
    file: moviePath ? path.resolve(ROOT, moviePath) : '',
  };
  fs.writeFileSync(cached, JSON.stringify(saved, null, 1));
  console.log('index: ' + rows.length + ' lines from ' + subsPath + ', ' + clock(saved.duration));
  return saved;
}

function printList(src, from, to) {
  const a = Math.max(1, from), b = Math.min(src.rows.length, to);
  for (let i = a; i <= b; i++) {
    const r = src.rows[i - 1];
    console.log(String(i).padStart(4) + '  ' + clock(r.start) + '–' + clock(r.end) + '  ' +
      (r.blank ? '· ' : '  ') + r.text);
  }
  console.log('  · = the caption has a gap where a word was bleeped. Allowed: transcribe the word when the');
  console.log('      clip is cut, or leave the gap and let the lesson ask what was said.');

}


function printFinds(src, phrase) {
  const want = withAllowedGone(phrase);
  if (!want) die('--finds needs the words of the line');
  /* A sentence does not respect a cue boundary: "I am the one who knocks" is split across two caption
     rows, so the search joins up to three rows before testing. The hit is reported at the first row of
     the run, which is where a window has to start. */
  const hits = [];
  for (let i = 0; i < src.rows.length; i++) {
    const win = withAllowedGone(src.rows.slice(i, i + 3).map(r => r.text).join(' '));
    if (win.includes(want)) hits.push(i + 1);
  }
  const first = hits.filter((n, i) => i === 0 || n - hits[i - 1] > 2);
  if (!first.length) {
    /* The guard: a phrase the captions do not contain is not a clip. It is also how a misheard caption is
       caught before it becomes a lesson's teaching line. */
    die('"' + phrase + '" is not in this source\'s captions — the line is not there to teach');
  }
  console.log('"' + phrase + '" is at line ' + first.join(', ') + ' of ' + src.rows.length);
  for (const n of first.slice(0, 4)) printList(src, n - 2, n + 3);
  return first;
}

/* ---- the window, the cut, the file --------------------------------------------------------- */

/**
 * The window is whole caption lines, and it grows until the target length is reached — but only into
 * lines that belong to the same exchange (a gap under 2.5 s). A pause that long means the scene moved
 * on, and cutting across it would teach a sentence the clip does not contain.
 */
function windowFor(src, anchor, count, min) {
  let a = Math.max(1, anchor);
  let b = Math.min(src.rows.length, anchor + Math.max(1, count) - 1);
  const span = () => src.rows[b - 1].end - src.rows[a - 1].start;
  let guard = 0;
  while (span() < min && guard++ < 40) {
    const forward = b < src.rows.length ? src.rows[b].start - src.rows[b - 1].end : Infinity;
    const backward = a > 1 ? src.rows[a - 1].start - src.rows[a - 2].end : Infinity;
    if (forward < 2.5 && forward <= backward) { b++; continue; }
    if (backward < 2.5) { a--; continue; }
    break;
  }
  return { a, b };
}

/**
 * THE SOUND CHAIN. A film source is a 5.1 mix with the dialogue in the centre channel, so the mono copy the
 * page ships is a downmix of a downmix unless it is normalised: `loudnorm` puts every clip at the same
 * loudness, so the teacher never moves the volume between two lessons, and the fades keep the cut from
 * clicking in and out.
 */
function soundChain(dur, fadeSec) {
  const fade = Math.min(fadeSec, dur / 3);
  return 'loudnorm=I=-16:TP=-1.5:LRA=11,' +
    'afade=t=in:st=0:d=' + fade.toFixed(2) +
    ',afade=t=out:st=' + (dur - fade).toFixed(2) + ':d=' + fade.toFixed(2);
}

/* WHAT A SHIPPED CLIP IS ENCODED WITH, in one place for both routes. ONE MONO VOICE AT 128 kb/s: the same
   budget spread over six channels is 11 kb/s a channel, which is what a lesson was listening to. A KEYFRAME
   A SECOND, so a drag on the bar has somewhere to start decoding — x264's default 250-frame GOP leaves a
   five-second clip with one and the picture lags the knob. `-crf 20` keeps a 240p cut clean without the
   `veryfast` shortcuts that smear a face at this size. */
const ENCODER = () => ['-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p',
  '-g', '24', '-keyint_min', '24', '-sc_threshold', '0',
  '-c:a', 'aac', '-ac', '1', '-b:a', '128k', '-ar', '48000',
  '-movflags', '+faststart'];

async function cut(src, a, b, outAbs, lead, tail, height, audio, slug, fadeSec = 0.35, language = DEFAULT_MEDIA_LANGUAGE) {
  const start = Math.max(0, src.rows[a - 1].start - lead);
  const end = Math.min(src.duration || src.rows[b - 1].end + tail, src.rows[b - 1].end + tail);
  return cutSpan(src, start, end, outAbs, height, audio, slug, fadeSec, language);
}

/* THE CUT ITSELF TAKES A SPAN, not a line range. `--recut` rebuilds a shipped clip from the window in its
   own `comment`, which is a pair of seconds and not a pair of caption lines. */
async function cutSpan(src, start, end, outAbs, height, audio, slug, fadeSec = 0.35, language = DEFAULT_MEDIA_LANGUAGE) {
  const ff = await ffmpegBin();
  const dur = Math.max(0.5, end - start);
  const fade = Math.min(fadeSec, dur / 3);
  const afade = ['-af', soundChain(dur, fadeSec)];

  /* THE VOICE IS FOUND BEFORE THE CUT. A dubbed film's first audio stream is the dub, and `--audio` used to
     default to it. The picker reads the file's stream tags, so the default is the track's target language
     and an explicit `--audio` still wins. */
  const aIdx = src.file ? await pickAudio(src.file, audio, language) : (audio || 0);

  if (src.file) {
    /* A LOCAL FILE IS CUT WHERE IT SITS. `-ss` before `-i` seeks by index, so twenty seconds of a 4.9 GB
       film costs a seek and not a transcode: the same cut that pulls four minutes off a download finishes
       here in a second. A Bluray master is HDR, so the tonemap chain runs first — without it the clip
       ships washed out and grey, and a lesson's picture looks broken for a reason nobody can see. */
    const base = ['-y', '-ss', start.toFixed(2), '-t', dur.toFixed(2), '-i', src.file,
      '-map', '0:v:0', '-map', '0:a:' + aIdx, '-sn', '-dn',
      /* THE CLIP CARRIES NO CHAPTERS. The film's chapter list is rebased into the cut, and a chapter track
         reaching 3:39 inside a five-second file leaves the element's seek range disagreeing with its own
         end — the bar moves and the picture does not. `-map_chapters -1` is the whole fix. */
      '-map_chapters', '-1',
      /* THE CLOCK STARTS AT ZERO. Seeking the input leaves its timestamps in the offset, and the muxer then
         writes `mvhd` from the source's position rather than the clip's length — a seven-second clip whose
         header claimed 1:37. `make_zero` rebases the timestamps, so the duration the page ships is the
         duration the file plays. */
      '-avoid_negative_ts', 'make_zero'];
    const tonemap = 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,' +
      'tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,';
    const tailFx = 'scale=-2:' + height + ',setsar=1' +
      ',fade=t=in:st=0:d=' + fade.toFixed(2) + ',fade=t=out:st=' + (dur - fade).toFixed(2) + ':d=' + fade.toFixed(2);
    const enc = ENCODER().concat([
      /* THE FILE CARRIES ITS PROVENANCE: which source, which part of it, which line was taught. A clip
         copied out of the repository still says what it is, and `--recut` reads it back. */
      '-metadata', 'title=' + (slug || path.basename(outAbs, '.mp4')),
      '-metadata', 'comment=' + clipSource(src) + '; ' + start.toFixed(2) + '–' + end.toFixed(2) + ' s',
      outAbs]);
    try {
      await run(ff, base.concat(['-vf', tonemap + tailFx], afade, enc), { maxBuffer: 1024 * 1024 * 32 });
    } catch (e) {
      /* a build without zimg cannot tonemap; the picture is flatter but the clip still ships */
      await run(ff, base.concat(['-vf', tailFx], afade, enc), { maxBuffer: 1024 * 1024 * 32 });
      console.error('note: this ffmpeg has no zscale — the clip is cut without the HDR tonemap');
    }
    const measuredLocal = await durationOf(outAbs);
    if (!measuredLocal) die('the shipped file has no readable duration');
    return { start, end, measured: measuredLocal };
  }

  const raw = path.join(os.tmpdir(), 'clip-raw-' + src.id + '-' + Date.now() + '.mp4');

  /* yt-dlp downloads only the section, and forces the cut onto keyframes so the section starts where
     ffmpeg can decode it. The whole upload is never pulled for fifteen seconds of it. */
  await ytDlp('https://www.youtube.com/watch?v=' + src.id, {
    downloadSections: '*' + start.toFixed(2) + '-' + end.toFixed(2),
    forceKeyframesAtCuts: true,
    format: 'bv*[height<=360]+ba/b[height<=360]',
    mergeOutputFormat: 'mp4',
    ffmpegLocation: ff,
    output: raw,
    noPart: true,
  });
  if (!fs.existsSync(raw)) die('the section download produced no file');

  await run(ff, [
    '-y', '-i', raw,
    '-vf', 'scale=-2:' + height + ',fade=t=in:st=0:d=' + fade.toFixed(2) +
      ',fade=t=out:st=' + (dur - fade).toFixed(2) + ':d=' + fade.toFixed(2),
    afade[0], afade[1],
    '-map_chapters', '-1',
  ].concat(ENCODER(), [
    '-metadata', 'title=' + (slug || path.basename(outAbs, '.mp4')),
    '-metadata', 'comment=' + clipSource(src) + '; ' + start.toFixed(2) + '–' + end.toFixed(2) + ' s',
    outAbs,
  ]), { maxBuffer: 1024 * 1024 * 32 });
  fs.rmSync(raw, { force: true });

  const measured = await durationOf(outAbs);
  if (!measured) die('the shipped file has no readable duration');
  return { start, end, measured };
}

/* ---- the markup the page gets --------------------------------------------------------------- */

function figure(track, slug, mode, meta, lines, opts) {
  const dur = meta.measured ? meta.measured.toFixed(2) : (meta.end - meta.start).toFixed(2);
  const dir = opts.dir || track;
  const id = 'clip-' + slug;
  const out = [];
  out.push('<figure class="vz-play viz" id="' + id + '">');
  if (opts.linkOnly) {
    out.push('  <!-- no file ships: the link opens the source at the start of the clip -->');
    out.push('  <p><a class="vz-link" href="https://www.youtube.com/watch?v=' + opts.id + '&amp;t=' +
      Math.round(meta.start) + 's">Watch the clip</a></p>');
  } else {
    /* THE PICTURE AND ITS CONTROLS ARE ONE BOX. `.vz-frame` is what the bar is positioned against, so the
       words — printed outside the figure, below — are never under it. */
    out.push('  <div class="vz-frame">');
    out.push('  <video class="vz-video" src="../../../assets/clips/' + dir + '/' + slug + '.mp4" data-duration="' +
      dur + '" playsinline preload="metadata"></video>');
  }
  if (!opts.linkOnly) {
    out.push('  <div class="vz-controls"><button class="vz-btn">▶</button>');
    out.push('    <span class="vz-time" data-now>0:00</span>');
    out.push('    <div class="vz-bar" role="slider" tabindex="0" aria-label="seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="vz-fill"></span><span class="vz-knob"></span></div>');
    out.push('    <span class="vz-time" data-dur>0:00</span></div>');
    /* SUBTITLES GO INSIDE THE FRAME, where they can be laid over the picture. One `li` per line, each with
       the moment it is said; the player shows only the line the clock is inside. */
    if (mode === 'subs' || mode === 'lines') {
      out.push('  <ol class="vz-sub">');
      for (const l of lines) out.push('    <li data-t="' + l.t + '">' + esc(l.text) + '</li>');
      out.push('  </ol>');
    }
    out.push('  </div>');
  }
  out.push('</figure>');

  /* THE WORDS ARE A SEPARATE ELEMENT, AFTER THE PLAYER. They name the player they belong to with
     `data-play="clip-<slug>"`, so a lesson can put the exchange in a cell of its own — beside the paragraph
     that reads it, or under the picture in the same cell — and pass 2 never has to guess where they go.
     THE DIALOG FORM IS THE HOUSE DIALOG BOX, drawn by the same markup as a lesson's own conversation:
     `.seq` with `li[data-side]`, `.who` naming the speaker and `.say` for the words. THE SIDE IS THE
     SPEAKER'S, never the line's place in the list — the speaker who opens takes the left, the second takes
     the right, and any third joins the first on the left. A line whose speaker is unknown keeps its words
     and carries no side, rather than being given a label nobody said. */
  if (mode === 'dialog' || mode === 'subs' || mode === 'lines') {
    /* THE DIALOG FORM: the house `.seq` box, INERT. One `li` per turn, `data-side` for the speaker's side
       and `.who` for the name; no `data-t`, no keys, no highlight — this is a transcript to read, and the
       transport is the picture's. THE SIDE IS THE SPEAKER'S, never the line's place in the list: the speaker
       who opens takes the left, the second the right, any third joins the first on the left. A line whose
       speaker is unknown keeps its words and carries no side, rather than being given a label nobody said. */
    if (mode === 'dialog') {
      const voices = [];
      for (const l of lines) if (l.sp && !voices.includes(l.sp)) voices.push(l.sp);
      const sideOf = sp => (voices.indexOf(sp) === 1 ? 'right' : 'left');
      out.push('<!-- one <li> per turn; `data-side` is the speaker\'s side and `.who` the speaker as the');
      out.push('     captions named it or as --sp declared it. The box is inert: no data-t, nothing to press -->');
      out.push('<ol class="seq" data-mode="turns" data-play="' + id + '">');
      for (const l of lines) {
        const side = l.sp ? ' data-side="' + sideOf(l.sp) + '"' : '';
        const who = l.sp ? '<span class="who">' + esc(l.sp) + '</span>' : '';
        out.push('  <li' + side + '>' + who + '<span class="say">' + esc(l.text) + '</span></li>');
      }
      out.push('</ol>');
    } else {
      /* the subtitle list was printed inside the frame above; nothing to add here */
    }
  } else {
    out.push('<!-- transcript withheld: the lesson asks about these words in its own activity -->');
  }
  return out.join('\n');
}

function remember(entry) {
  let data = { clips: [] };
  if (fs.existsSync(MANIFEST)) {
    try { data = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { data = { clips: [] }; }
  }
  if (!Array.isArray(data.clips)) data.clips = [];
  const i = data.clips.findIndex(c => c.slug === entry.slug && c.track === entry.track);
  if (i >= 0) data.clips[i] = entry; else data.clips.push(entry);
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify({ clips: data.clips }, null, 1) + '\n');
}

/**
 * WHICH VOICE. A film with five dubs lists them in the container, and the only one a lesson may hear is the
 * one the captions were read in. `--audio=<n>` still wins when a source keeps its target-language audio
 * somewhere else, but the default is now found, not assumed: the first stream in the profile's audio-tag
 * list is taken, and the choice is printed so the cut says which voice it used.
 */
async function pickAudio(file, requested, language = DEFAULT_MEDIA_LANGUAGE) {
  if (requested !== '' && requested != null && Number.isFinite(+requested)) return +requested;
  const ff = await ffmpegBin();
  let text = '';
  try { await run(ff, ['-hide_banner', '-i', file], { maxBuffer: 1024 * 1024 * 16 }); }
  catch (e) { text = String((e && e.stderr) || ''); }
  const tracks = [];
  const re = /Stream #0:(\d+)(?:\[[^\]]*\])?(?:\(([a-zA-Z]{2,3})\))?[^:]*:\s*Audio:/g;
  let m;
  while ((m = re.exec(text))) tracks.push({ stream: +m[1], lang: (m[2] || '').toLowerCase() });
  if (!tracks.length) die('no audio stream in ' + path.basename(file));
  const wanted = (language.audioTags || []).map(t => String(t).toLowerCase());
  const hit = tracks.findIndex(t => wanted.includes(t.lang));
  if (hit < 0) {
    die('no ' + language.targetLocale + ' audio in ' + path.basename(file) + ' (has ' +
      tracks.map(t => t.lang || '?').join(', ') + ') — pick one with --audio=<n>');
  }
  console.log('audio: stream #0:' + tracks[hit].stream + ' (' + tracks[hit].lang + ') of ' +
    tracks.length + ' tracks');
  return hit;
}

/* ---- the same window, cut again ---------------------------------------------------------------- */

/**
 * ASK THE FILE WHAT IT IS. Streams, chapters and the two tags the cut wrote: `title` is the slug, and
 * `comment` is `<source>; <start>–<end> s`. A recut needs nothing else, so nothing else is stored.
 */
async function probe(file) {
  const ff = await ffmpegBin();
  let text = '';
  try { await run(ff, ['-hide_banner', '-i', file], { maxBuffer: 1024 * 1024 * 16 }); }
  catch (e) { text = String((e && e.stderr) || ''); }
  const d = text.match(/Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/);
  const a = text.match(/Audio:\s*([\w-]+)[^,]*,\s*(\d+) Hz,\s*([^,]+?),\s*\w+,\s*(\d+) kb\/s/);
  /* THE VOICE ON THE FILE SAYS WHICH LANGUAGE IT IS. A film ships five, and the one a lesson hears has to
     be the language the captions were read in — `(eng)` on the audio stream is the only proof inside the cut. */
  const lang = (text.match(/Stream #0:\d+(?:\[[^\]]*\])?\(([a-zA-Z]{2,3})\)[^:]*:\s*Audio:/) || [])[1] || '';
  return {
    duration: d ? (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]) : 0,
    title: (text.match(/\n\s+title\s+:\s*(.+)/) || [])[1] || '',
    comment: (text.match(/\n\s+comment\s+:\s*(.+)/) || [])[1] || '',
    audio: a ? { codec: a[1], rate: +a[2], layout: a[3].trim(), kbps: +a[4], lang } : null,
    chapters: /Chapters:/.test(text),
    /* a chapter track left in an mp4 reads as a data stream, and its cues are what breaks seeking */
    dataTrack: /#0:\d+[^:]*:\s*Data:/.test(text),
  };
}

/** the longest run between keyframes: a drag on the bar can only start where one sits */
async function keyframeGap(file) {
  const ff = await ffmpegBin();
  const { stderr } = await run(ff, ['-hide_banner', '-i', file, '-vf',
    'select=eq(pict_type\\,I),showinfo', '-vsync', '0', '-f', 'null', '-'],
    { maxBuffer: 1024 * 1024 * 16 });
  const t = [...String(stderr).matchAll(/pts_time:([\d.]+)/g)].map(m => +m[1]);
  let gap = 0;
  for (let i = 1; i < t.length; i++) gap = Math.max(gap, t[i] - t[i - 1]);
  return gap;
}

/**
 * TWO NAMES FOR ONE FILM. A clip cut before the film was renamed says `Avatar.Aang…(2026) 1080p Bluray mkv`
 * where today's file says the release name; the release name opens with the same title, so the first
 * thirty letters — letters and digits only, case aside — have to agree before a recut trusts the file.
 */
function sameFilm(named, film) {
  const key = s => s.toLowerCase().replace(/^source\s*:?\s*/, '').replace(/[^a-z0-9]/g, '');
  const a = key(named), b = key(path.basename(film, path.extname(film)));
  const head = a.slice(0, 30);
  return head.length >= 20 && (b.startsWith(head) || a.startsWith(b.slice(0, 30)));
}

/**
 * REBUILD A CLIP FROM ITSELF. The window is already in the file, so there is nothing to seek: the sound is
 * normalised and summed to mono, the picture is re-encoded at the same height with a keyframe a second, and
 * the source's comment is carried over so the file still says where it came from.
 */
async function reencode(abs, height, audio, slug) {
  const ff = await ffmpegBin();
  const before = await probe(abs);
  const tmp = abs + '.tmp.mp4';
  await run(ff, ['-y', '-i', abs,
    '-map', '0:v:0', '-map', '0:a:' + (audio || 0), '-sn', '-dn', '-map_chapters', '-1',
    '-vf', 'scale=-2:' + height + ',setsar=1',
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
  ].concat(ENCODER(), [
    '-metadata', 'title=' + slug,
    '-metadata', 'comment=' + (before.comment || 'rebuilt from itself'),
    tmp]), { maxBuffer: 1024 * 1024 * 32 });
  fs.rmSync(abs, { force: true });
  fs.renameSync(tmp, abs);
  return before.duration;
}

/**
 * RECUT A SHIPPED CLIP FROM ITS OWN TAGS. The window is the one the lesson already prints and the manifest
 * already times, so it is not decided again: the file's `comment` names the source and the span, and the
 * span is cut again with the encoder the tool ships today. `--recut=<slug>` does one, `--recut=all` with
 * `--track=` walks the folder. A local source is re-read from `--file=<that movie>`.
 */
async function recut(what, language = DEFAULT_MEDIA_LANGUAGE) {
  const track = canonicalTrack(arg('track'));
  if (!track) die('--recut needs --track=tracks/Kids|tracks/Business|tracks/Adult|shared');
  if (track !== 'shared' && !fs.existsSync(path.join(ROOT, track))) {
    die('--recut needs a track folder, for example --track=tracks/Kids');
  }
  const dir = path.join(ROOT, 'assets', 'clips', clipAssetDir(track));
  const files = what === 'all'
    ? fs.readdirSync(dir).filter(f => f.endsWith('.mp4')).sort()
    : [what + '.mp4'];
  if (!files.length) die('no clips in assets/clips/' + clipAssetDir(track));
  const height = +arg('height', 240);
  const audio = arg('audio');
  const film = arg('file') ? path.resolve(ROOT, arg('file')) : '';
  const ok = [], bad = [];

  for (const f of files) {
    const abs = path.join(dir, f);
    const slug = path.basename(f, '.mp4');
    if (!fs.existsSync(abs)) { bad.push(slug + ': no such file'); continue; }
    const before = await probe(abs);
    const m = before.comment.match(/^(.*);\s*([\d.]+)–([\d.]+)\s*s/);
    /* NO SPAN IN THE COMMENT (an older cut, or one made from an upload whose window was never written
       down) is not a reason to leave the file alone: the clip is rebuilt from itself. The window is the
       whole file, the encoder is today's, and the length does not move. */
    if (!m) {
      if (!before.comment) { bad.push(slug + ': no provenance in the file comment'); continue; }
      await reencode(abs, height, audio, slug);
      const afterSelf = await probe(abs);
      const gapSelf = await keyframeGap(abs);
      const failsSelf = [];
      if (afterSelf.chapters || afterSelf.dataTrack) failsSelf.push('chapter track survived');
      if (!afterSelf.audio) failsSelf.push('no audio stream');
      else {
        if (afterSelf.audio.kbps < 120) failsSelf.push('audio ' + afterSelf.audio.kbps + ' kb/s');
        if (!/mono/i.test(afterSelf.audio.layout)) failsSelf.push('not mono (' + afterSelf.audio.layout + ')');
      }
      if (gapSelf > 1.5) failsSelf.push('keyframes ' + gapSelf.toFixed(2) + ' s apart');
      if (Math.abs(afterSelf.duration - before.duration) > 0.15)
        failsSelf.push('length moved ' + (afterSelf.duration - before.duration).toFixed(2) + ' s');
      const saidSelf = (slug + ' ').padEnd(30) + afterSelf.duration.toFixed(2) + 's  ' +
        (afterSelf.audio ? afterSelf.audio.layout + ', ' + afterSelf.audio.kbps + ' kb/s' : 'no audio') +
        '  ' + (afterSelf.chapters || afterSelf.dataTrack ? 'CHAPTERS' : 'no chapters') +
        '  keyframe<=' + gapSelf.toFixed(2) + 's  ' + Math.round(fs.statSync(abs).size / 1024) + ' KB';
      if (failsSelf.length) { bad.push(slug + ': ' + failsSelf.join(', ')); console.log(saidSelf + '  ✗'); }
      else { ok.push(slug); console.log(saidSelf + '  (rebuilt from itself)  ✓'); }
      continue;
    }

    let src;
    const yt = m[1].match(/youtube\.com\/watch\?v=([\w-]+)/);
    if (yt) src = { id: yt[1] };
    else if (!film) { bad.push(slug + ': cut from ' + m[1] + ' — pass --file=<that movie>'); continue; }
    else if (!sameFilm(m[1], film)) {
      bad.push(slug + ': comment says ' + m[1] + ', --file is ' + path.basename(film)); continue;
    } else src = { file: film };

    /* THE FILE HOLDS THE WINDOW, not the tag alone. An older cut's comment can be a few tenths short of the
       file it produced; the file is what the lesson's page already prints a length for, so the span is
       re-cut from its start for exactly the length that shipped. The length check below then proves it. */
    const spanEnd = before.duration ? +m[2] + before.duration : +m[3];
    await cutSpan(src, +m[2], spanEnd, abs, height, audio, slug, 0.35, language);

    /* THE CHECK NAMES THE FAULT IT CLOSES. Chapters and the keyframe spacing broke seeking; the channel
       count and the bitrate are what a lesson was listening to; the length must not drift, or the page's
       clock disagrees with the file. The bitrate floor is 120, not 128: the encoder's nominal 128 kb/s
       lands a little under it, and the number is read back from the file, not from the request. */
    const after = await probe(abs);
    const gap = await keyframeGap(abs);
    const fails = [];
    if (after.chapters || after.dataTrack) fails.push('chapter track survived');
    if (!after.audio) fails.push('no audio stream');
    else {
      if (after.audio.kbps < 120) fails.push('audio ' + after.audio.kbps + ' kb/s');
      if (!/mono/i.test(after.audio.layout)) fails.push('not mono (' + after.audio.layout + ')');
      /* THE VOICE MUST BE THE LANGUAGE THE CAPTIONS WERE READ IN. A clip carrying the wrong dub under the
         transcript is a fault no length, bitrate or keyframe check finds. */
      if (after.audio.lang && !(language.audioTags || []).includes(after.audio.lang) && src.file)
        fails.push('voice is ' + after.audio.lang + ', not ' + language.targetLocale);
    }
    if (gap > 1.5) fails.push('keyframes ' + gap.toFixed(2) + ' s apart');
    if (before.duration && Math.abs(after.duration - before.duration) > 0.15)
      fails.push('length moved ' + (after.duration - before.duration).toFixed(2) + ' s');

    const said = (slug + ' ').padEnd(30) + after.duration.toFixed(2) + 's  ' +
      (after.audio ? (after.audio.lang || '?') + ', ' + after.audio.layout + ', ' + after.audio.kbps + ' kb/s'
        : 'no audio') + '  ' +
      (after.chapters || after.dataTrack ? 'CHAPTERS' : 'no chapters') + '  keyframe<=' +
      gap.toFixed(2) + 's  ' + Math.round(fs.statSync(abs).size / 1024) + ' KB';
    if (fails.length) { bad.push(slug + ': ' + fails.join(', ')); console.log(said + '  ✗'); }
    else { ok.push(slug); console.log(said + '  ✓'); }
  }

  console.log('\nrecut: ' + ok.length + '/' + files.length + ' pass');
  if (bad.length) {
    console.log(bad.map(b => '  ' + b).join('\n'));
    process.exit(1);
  }
}

/* ---- routes --------------------------------------------------------------------------------- */

const USAGE = [
  'node generation/media/clip.mjs --find-source="<query>"                      candidates and their captions',
  'node generation/media/clip.mjs --pool=<show> --concept=<slug>               search a show\'s captions for a concept',
  '      pools: generation/media/clip-pools.json      one list of long captioned uploads per show',
  '      patterns: generation/media/clip-patterns.json   one query per roadmap concept slug',
  'node generation/media/clip.mjs --source=<id> --index                        fetch and cache the captions',
  '      --target-locale=en-US                                        caption/audio language for acquisition or recut (default en-US)',
  'node generation/media/clip.mjs --subs=<file.srt> --list --from=1 --to=40     read a subtitle track out of a local file',
  'node generation/media/clip.mjs --subs=<file.srt> --concept=<slug>            scan that track for a roadmap concept',
  'node generation/media/clip.mjs --subs=<file.srt> --file=<movie.mkv> --finds="<words>" --track=tracks/Kids --out=<slug>',
  '      a local source needs no download: the cut seeks the file, and --audio=<n> picks the track',
  'node generation/media/clip.mjs --source=<id> --list --from=1 --to=40        read the transcript by line',
  'node generation/media/clip.mjs --source=<id> --finds="<words>"              prove the line exists',
  'node generation/media/clip.mjs --source=<id> --finds="<words>" --track=tracks/Adult --out=<slug> --mode=subs',
  '      --count=3  lines in the first window (grows to --min=15 s, never across a pause over 2.5 s)',
  '      --from=<line>  where the exchange starts, when the anchor sits inside a spoken run',
  '      --mode=subs (one line at a time, on the picture) | dialog (inert dialog box, speakers named) | none',
  '      --link-only ships no file; --shared puts the file in assets/clips/shared/',
  '      --allow="Aang,Appa" names the words auto-captions mangle, so --finds still finds the phrase',
  '      --fill="word,word" puts back the words the captions blanked, in the order the blanks appear',
  '      --height=240; --lead=2; --tail=2; --fade=1.5',
  'node generation/media/clip.mjs --recut=<slug|all> --track=tracks/Kids --file=<movie.mkv>',
  '      cut the same window again from the file\'s own tags, and check what came out: no chapter',
  '      track, mono at 128 kb/s, a keyframe a second, the same length',
].join('\n');

(async function main() {
  const language = mediaLanguage();
  if (arg('find-source')) { await findSource(arg('find-source'), language); return; }

  /* A SHIPPED CLIP IS REBUILT FROM ITSELF. The window stays; only the encoder changes. */
  if (arg('recut')) { await recut(arg('recut'), language); return; }

  /* SELECTION IS A SEARCH. --pool names the show's indexed sources, --concept names the roadmap slug whose
     pattern lives in generation/media/clip-patterns.json, and every candidate printed here comes out of captions. */
  if (arg('pool') && !arg('concept')) die('--pool needs --concept=<slug>');
  if (arg('concept')) {
    const poolName = arg('pool'), concept = arg('concept');
    /* A FILE IN THE LIBRARY IS A POOL OF ONE. `--subs` may stand where `--pool` would, so a downloaded
       season is scanned for a concept exactly like a show's captions are. */
    const pool = arg('subs')
      ? [await loadSubsSource(arg('subs'), arg('file'), language)]
      : await loadPool(poolName, language);
    const pat = loadPattern(concept);
    const span = +arg('span', 3);
    const limit = +arg('limit', 12);
    console.log('\nconcept ' + concept);
    console.log('  find:  ' + pat.find);
    if (pat.avoid) console.log('  avoid: ' + pat.avoid);
    if (pat.with) console.log('  with:  ' + pat.with + ' (a contrast lesson needs both forms in one exchange)');
    console.log('');
    let shown = 0;
    for (const src of pool) {
      for (const hit of scanFor(src, pat, span)) {
        if (shown >= limit) break;
        shown++;
        console.log(src.id + '  line ' + hit.line + '  ' + clock(src.rows[hit.line - 1].start) +
          (hit.partner === false ? '  [contrast missing]' : ''));
        printList(src, Math.max(1, hit.line - 1), Math.min(src.rows.length, hit.line + span + 1));
        console.log('');
      }
      if (shown >= limit) break;
    }
    if (!shown) console.log('nothing in this pool matches — widen the pattern, or add sources to the pool');
    else console.log('cut one with: --source=<id> --line=<n> --track=tracks/Kids --out=<slug> --mode=<subs|dialog|none>');
    return;
  }


  const source = arg('source');
  const subsArg = arg('subs');
  if (!source && !subsArg) { console.log(USAGE); process.exit(2); }

  const loaded = subsArg ? await loadSubsSource(subsArg, arg('file'), language) : await loadSource(source, language);
  if (argv.some(a => a === '--list' || a.startsWith('--list='))) {
    printList(loaded, +arg('from', 1), +arg('to', 40));
    return;
  }

  const phrase = arg('finds');
  let anchor = +arg('line', 0);
  if (phrase) {
    const hits = printFinds(loaded, phrase);
    if (!anchor) anchor = hits[0];
  }
  if (!arg('out')) {
    if (anchor) printList(loaded, Math.max(1, anchor - 2), anchor + 6);
    console.log('\ngive --out=<slug> --track=tracks/Kids to cut');
    return;
  }
  if (!anchor) die('give --line=<n> or --finds="..."');

  const track = canonicalTrack(arg('track'));
  if (!track || track === 'shared' || !fs.existsSync(path.join(ROOT, track))) {
    die('--track must name a track folder, for example --track=tracks/Kids');
  }
  const slug = arg('out').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const count = +arg('count', 3);
  const min = +arg('min', 15);
  const height = +arg('height', 240);
  const mode = arg('mode', 'subs');
  const lead = +arg('lead', 2);
  const tail = +arg('tail', 2);
  const fade = +arg('fade', 1.5);

  const { a: grewFrom, b } = windowFor(loaded, anchor, count, min);
  /* `--from` overrides where the exchange starts: the captions have no sentence marks, so the window is
     set by ear, and a start that lands inside a spoken run is reported rather than quietly shipped. */
  const asked = +arg('from', 0);
  const a = asked ? Math.max(1, Math.min(asked, b)) : grewFrom;
  if (a > 1 && loaded.rows[a - 1].start - loaded.rows[a - 2].end < 0.4) {
    console.error('note: this window starts inside a spoken run — line ' + (a - 1) + ' is "' +
      loaded.rows[a - 2].text + '"; use --from=<line> to start earlier');
  }
  /* WHO SPEAKS. A caption names a speaker sometimes ("Dennis: …") and that name is kept. Otherwise the
     captions only say a turn changed, which is not an identity — so nothing is invented. When the author
     knows the voices, `--sp="Roma,Diana"` declares them and each marked change takes the next name in the
     list, cycling; a declared list of two never alternates a speaker who keeps talking, because only a
     mark moves the pointer. A window with one name in it carries that name once, on the list, not on
     every line. */
  const declared = (arg('sp', '') || '').split(',').map(s => s.trim()).filter(Boolean);
  const spoken = [];
  let who = null;
  let turn = 0;
  for (let i = a; i <= b; i++) {
    const r = loaded.rows[i - 1];
    if (r.name) who = r.name;
    else if (declared.length && (r.speaker || !who)) who = declared[turn++ % declared.length];
    spoken.push({ start: r.start, text: r.text, sp: who });
  }
  const distinctSp = [...new Set(spoken.map(l => l.sp).filter(Boolean))];
  const oneVoice = distinctSp.length === 1 ? distinctSp[0] : '';
  const lines = oneVoice
    ? spoken.map(l => ({ start: l.start, text: l.text }))
    : spoken;

  const dir = flag('shared') ? 'shared' : clipAssetDir(track);
  const rel = 'assets/clips/' + dir + '/' + slug + '.mp4';
  const abs = path.join(ROOT, rel);

  /* THE DIALOG FORM NEEDS NAMES. A caption that names nobody leaves `A` and `B`, and a lesson does not read
     a roman-letter script: so the mode is refused before anything is cut, with the two ways to fix it. */
  if (mode === 'dialog') {
    const nameless = lines.filter(l => !l.sp || /^[A-Z]$/.test(l.sp));
    if (nameless.length) {
      die('--mode=dialog needs a name on every turn, and this window has ' + nameless.length + ' without one.\n' +
        '  name them with --sp="Jess,Mike" (the speakers in the order they first talk), or let the captions name\n' +
        '  them, or ship it as --mode=subs. A clip with no names never becomes a dialog.');
    }
  }

  /* MEASURE FIRST, CUT SECOND. The window's length is known from the rows before a single frame is
     downloaded, so a window that breaks the pace or the vocabulary rule stops here instead of after the
     work. `--lesson=<n>` is what makes the caps computable; without it the numbers are printed for the
     record and nothing is refused. */
  const estStart = Math.max(0, loaded.rows[a - 1].start - lead);
  const estEnd = loaded.rows[b - 1].end + tail;
  const m = measure(lines.map(l => ({ text: l.text })), estEnd - estStart, track, +arg('lesson', 0), language.targetLocale);
  if (!reportMeasure(m, flag('force'))) {
    die('this window breaks a rule that decides whether a clip may ship (above). Pick another window, or\n' +
      '  pass --force to ship it anyway.');
  }

  let meta;
  if (flag('link-only')) {
    meta = { start: Math.max(0, loaded.rows[a - 1].start - lead), end: loaded.rows[b - 1].end + tail, measured: 0 };
  } else {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    meta = await cut(loaded, a, b, abs, lead, tail, height, arg('audio'), slug, fade, language);
  }

  const clipLines = lines.map(l => ({ t: +(l.start - meta.start).toFixed(2), text: l.text, sp: l.sp }));
  if (arg('fill')) {
    /* `--fill="word,word"` puts back the words the captions blanked, in the order the blanks appear in the
       window. The recording is unchanged: only the printed line is transcribed, because a bleeped word the
       lesson asked about is still a word the class should be able to read afterwards. */
    const fillWords = arg('fill').split(',').map(w => w.trim()).filter(Boolean);
    let k = 0;
    for (const l of clipLines) {
      l.text = l.text.replace(/\[__\]|\[bleep\]|_{2,}|·/g, () => (k < fillWords.length ? fillWords[k++] : '___'));
    }
    if (k < fillWords.length) console.log('note: ' + (fillWords.length - k) + ' fill word(s) unused — no blank left to put them in');
    if (k) console.log('filled ' + k + ' blank(s) in the printed transcript');
  }

  const shown = meta.measured ? meta.measured.toFixed(2) : (meta.end - meta.start).toFixed(2);
  console.log('\nclip: lines ' + a + '-' + b + ' of the transcript, ' + shown + 's' +
    (meta.measured ? '' : ' (not cut)'));
  if (!flag('link-only')) console.log('file: ' + rel + ' (' + Math.round(fs.statSync(abs).size / 1024) + ' KB)');
  console.log('\n' + figure(track, slug, mode, meta, clipLines,
    { linkOnly: flag('link-only'), id: loaded.id, dir, oneVoice }));


  if (!flag('link-only')) {
    remember({ slug, track, dir, duration: +meta.measured.toFixed(2), lines: clipLines });
    console.log('\nmanifest: generation/media/clips.json updated');
  }

})().catch(err => { console.error('clip: ' + (err && err.stderr ? err.stderr : err)); process.exit(1); });



