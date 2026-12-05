#!/usr/bin/env node
/**
 * Resolve the language profile for a track from its voice.md.
 *
 *   node generation/language_profile.mjs tracks/Kids
 *
 * The voice file owns the human-readable language identity, the exact locale
 * used by speech/pronunciation behaviour, and the short markup language used
 * in HTML. This module is the single implementation of that contract for the
 * Node tools. It prints JSON so a generation pass can fill shell placeholders
 * without reading or interpreting voice.md itself.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const FIELDS = {
  'target language': 'targetLanguage',
  'target locale': 'targetLocale',
  'target markup language': 'targetMarkup',
  'native language': 'nativeLanguage',
  'native locale': 'nativeLocale',
  'native markup language': 'nativeMarkup',
};

/* ffmpeg records ISO 639-2 where it can. Keep this explicit: an unsupported
 * language should fail visibly rather than select a dub by accident. */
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

function resolveTrackDir(track) {
  const raw = String(track || '').trim();
  if (!raw) throw new Error('track is required');
  const normalized = raw.replace(/\\/g, '/').replace(/\/+$/, '');
  const candidates = [];
  if (path.isAbsolute(raw)) candidates.push(raw);
  candidates.push(path.join(ROOT, normalized));
  const bare = normalized.replace(/^tracks\//i, '');
  candidates.push(path.join(ROOT, 'tracks', bare));

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'voice.md'))) return candidate;
  }
  const tracksDir = path.join(ROOT, 'tracks');
  if (fs.existsSync(tracksDir)) {
    const wanted = bare.toLowerCase();
    const hit = fs.readdirSync(tracksDir, { withFileTypes: true }).find(entry =>
      entry.isDirectory() && entry.name.toLowerCase() === wanted
      && fs.existsSync(path.join(tracksDir, entry.name, 'voice.md')));
    if (hit) return path.join(tracksDir, hit.name);
  }
  throw new Error(`no voice.md for track "${track}"`);
}

function pronunciationFor(targetLocale, nativeLocale) {
  if (targetLocale.toLowerCase() === 'en-us' && nativeLocale.toLowerCase() === 'pt-br') {
    return 'generation/pronunciation-rules.md';
  }
  const candidate = `generation/pronunciation/${targetLocale}--${nativeLocale}.md`;
  return fs.existsSync(path.join(ROOT, candidate)) ? candidate : null;
}

export function readLanguageProfile(track) {
  const dir = resolveTrackDir(track);
  const filename = path.join(dir, 'voice.md');
  const text = fs.readFileSync(filename, 'utf8');
  const profile = {
    track: path.relative(ROOT, dir).replace(/\\/g, '/'),
    targetLanguage: '',
    targetLocale: '',
    targetMarkup: '',
    nativeLanguage: '',
    nativeLocale: '',
    nativeMarkup: '',
  };

  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*-\s+\*\*([^*]+?):\*\*\s*(.*?)\s*$/);
    if (!match) continue;
    const key = FIELDS[match[1].trim().toLowerCase()];
    if (key) profile[key] = match[2];
  }
  for (const key of Object.values(FIELDS)) {
    if (!profile[key]) throw new Error(`${filename}: missing "${key}" in the Language profile`);
  }
  if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(profile.targetLocale)
    || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(profile.nativeLocale)
    || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(profile.targetMarkup)
    || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(profile.nativeMarkup)) {
    throw new Error(`${filename}: language locales and markup tags must be valid language tags`);
  }

  const audioBase = profile.targetMarkup.toLowerCase().split('-')[0];
  const pronunciation = pronunciationFor(profile.targetLocale, profile.nativeLocale);
  return {
    ...profile,
    audioTags: AUDIO_TAGS[audioBase] || [audioBase],
    pronunciationPath: pronunciation,
    pronunciationFullPath: pronunciation ? path.join(ROOT, pronunciation) : null,
  };
}

export function profileFromTrackArg(track) {
  return readLanguageProfile(track);
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry && entry === path.resolve(fileURLToPath(import.meta.url))) {
  try {
    const track = process.argv.slice(2).find(arg => !arg.startsWith('--'));
    if (!track) throw new Error('usage: node generation/language_profile.mjs <track> [--json]');
    process.stdout.write(JSON.stringify(readLanguageProfile(track), null, 2) + '\n');
  } catch (error) {
    console.error('language profile: ' + error.message);
    process.exitCode = 1;
  }
}
