/**
 * tools/patch-cline-prompt.mjs — align the VS Code extension's default system prompt.
 *
 * This targets the VS Code extension only. The separate Cline CLI is driven with the
 * repository-owned `--system` prompt by generation/batch_author.py.
 *
 * The base prompt is a string literal shipped in several copies inside the extension bundle. It cannot
 * be replaced or switched off through extension settings (there is no custom-prompt setting, and
 * `{{CLINE_RULES}}` is interpolated INSIDE it), so the conflicting sentences are deleted from every copy.
 * The exact contents of .clinerules/Parse-Batch.md are also prepended to every copy, making the
 * supreme directive the first text in the system prompt. The file is escaped as template-literal data
 * before insertion. Cline's runtime rule loading is left intact; once the source file is removed, the
 * injected copy is the only one. If the source file is already gone, an existing injected prefix is
 * left intact; a fresh bundle still needs the source file to receive the prefix.
 *
 * What it says that we cannot obey, and why it has to go:
 *   - "Always show your planning process before executing any task" and "present your plan at the
 *     start of your response" — our rule is no plan narration. When planning is required, the plan is
 *     authored or updated directly in PENDING.md as grouped steps, not narrated in the response.
 *   - "be helpful and proactive! Don't ask for permission" — our rule is stop and ask when a request
 *     has more than one plausible reading.
 *   - the paragraph telling it to write up "a summary ... what you did and any relevant information
 *     the user should know" — our rule is the final answer is the result, not a report about it.
 *
 * The opening "AI coding agent" paragraph is also replaced. The repository is not only a coding
 * project, so the shared neutral identity says "an AI agent executing the repository's instructed
 * work" and does not assume every task is a coding task. The tool-use sentence in that paragraph is
 * retained.
 *
 * What is deliberately KEPT: "IMPORTANT: Always include tool calls in your response until the task is
 * completed" — that keeps the agent working to the end instead of stopping early with prose.
 *
 * These strings are hand-maintained prose with typos ("Do not indicates", "will considered"). Match on
 * the typo, not on a corrected form — a corrected form does not exist in the bundle.
 *
 * Every prose replacement is a complete span inside a backtick template literal and contains no
 * backtick, `${` interpolation opener, or backslash. The rules file is injected separately with those
 * characters escaped, so an edit cannot break the literal or the file.
 *
 * Run:  node tools/patch-cline-prompt.mjs --dry      (preview changes only)
 *       node tools/patch-cline-prompt.mjs            (write changes; safe to re-run)
 *       node tools/patch-cline-prompt.mjs --baseline (check version and base/rules size)
 *
 * These are manual, one-shot file edits, not prompt-time hooks: nothing in this repository invokes this
 * script automatically. Reload the VS Code window after applying so the extension host loads the edited
 * files. `--baseline` is the update tripwire: it reports the fixed prompt subtotal and exits nonzero
 * when the installed version differs from the reviewed version. It does not reapply the patch; after an
 * extension update, review the new bundle and run the patch explicitly. Re-run after every update
 * because the new bundle is unpatched.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const DRY = process.argv.includes('--dry');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const signed = n => (n >= 0 ? '+' : '') + n;
/* The first paragraph of the CLI prompt is the shared identity for both targets. */
const IDENTITY = fs.readFileSync(path.join(ROOT, 'generation', 'cline-system.md'), 'utf8')
  .split(/\r?\n\r?\n/, 1)[0].trim();
/* Stable discovery text: it survives the identity rewrite, so a rerun still finds patched files. */
const MARKER = 'Given the user\'s prompt, you should use the tools available to you to answer user\'s question.';
/* The rules file is data, not source: escape it before putting it in a template literal. */
const PREFIX_FILE = path.join(ROOT, '.clinerules', 'Parse-Batch.md');
const PREFIX = fs.existsSync(PREFIX_FILE) ? fs.readFileSync(PREFIX_FILE, 'utf8') : null;
/* Cooked template literals normalize CRLF to LF, so line breaks must be escaped to stay verbatim. */
const PREFIX_LITERAL = PREFIX === null ? null : PREFIX
  .replace(/\\/g, '\\\\')
  .replace(/`/g, '\\`')
  .replace(/\$\{/g, '\\${')
  .replace(/\r/g, '\\r')
  .replace(/\n/g, '\\n');
const BASE_START = 'You are Cline, an AI coding agent. Your primary goal';
const PATCHED_START = IDENTITY + ' Given the user\'s prompt';

/* Find the unescaped backtick that opens the literal containing the base prompt. */
function openingBacktickBefore(text, index) {
  let i = text.lastIndexOf('`', index - 1);
  while (i !== -1) {
    let backslashes = 0;
    for (let j = i - 1; j >= 0 && text[j] === '\\'; j--) backslashes++;
    if (backslashes % 2 === 0) return i;
    i = text.lastIndexOf('`', i - 1);
  }
  return -1;
}

/* The base prompt starts after the optional rules prefix. Its first paragraph starts with
   "You are ", which keeps this working when the identity text changes or the rules file is gone. */
function findBaseAnchor(text, markerIndex) {
  const open = openingBacktickBefore(text, markerIndex);
  if (open === -1) return -1;
  const start = open + 1;
  if (PREFIX_LITERAL !== null && text.startsWith(PREFIX_LITERAL, start)) {
    return start + PREFIX_LITERAL.length;
  }
  const youAre = text.indexOf('You are ', start);
  if (youAre !== -1 && youAre < markerIndex) return youAre;
  return Math.max(
    text.lastIndexOf(BASE_START, markerIndex),
    text.lastIndexOf(PATCHED_START, markerIndex),
  );
}

const IDENTITY_END = ' ' + MARKER;

/* Replace the whole first paragraph, so identity edits work on already-patched bundles too. */
function applyIdentity(text) {
  const marker = text.indexOf(MARKER);
  if (marker === -1) return { text, changed: false, ok: false, reason: 'prompt marker missing' };
  const anchor = findBaseAnchor(text, marker);
  if (anchor === -1) return { text, changed: false, ok: false, reason: 'base prompt anchor missing' };
  const end = text.indexOf(IDENTITY_END, anchor);
  if (end === -1) return { text, changed: false, ok: false, reason: 'identity tail missing' };
  const after = end + IDENTITY_END.length;
  const desired = IDENTITY + IDENTITY_END;
  if (text.slice(anchor, after) === desired) return { text, changed: false, ok: true };
  return { text: text.slice(0, anchor) + desired + text.slice(after), changed: true, ok: true };
}

/* Prepend/update the rules at index 0 of the base prompt, before any other edit runs. */
function injectPrefix(text) {
  const marker = text.indexOf(MARKER);
  if (marker === -1) return { text, changed: false, ok: false, reason: 'prompt marker missing' };
  const anchor = findBaseAnchor(text, marker);
  if (anchor === -1) return { text, changed: false, ok: false, reason: 'base prompt anchor missing' };
  const open = openingBacktickBefore(text, anchor);
  if (open === -1) return { text, changed: false, ok: false, reason: 'base prompt literal missing' };
  const start = open + 1;
  const existing = text.slice(start, anchor);
  if (PREFIX_LITERAL === null) {
    /* The source file was deleted after injection; keep the existing prefix, but never invent one. */
    return existing
      ? { text, changed: false, ok: true }
      : { text, changed: false, ok: false, reason: 'rules source missing and no injected prefix' };
  }
  if (existing === PREFIX_LITERAL) return { text, changed: false, ok: true };
  return { text: text.slice(0, start) + PREFIX_LITERAL + text.slice(anchor), changed: true, ok: true };
}

/* old -> new. `new` is empty for every deletion; the final-summary entry is a rewrite. The last two
   entries restore the rules lookup/placeholder if an earlier experimental patch removed them. */
const EDITS = [
  ['- Always show your planning process before executing any task. This will help ensure that you have a clear understanding of the requirements and that your approach aligns with the user\'s needs.\n', ''],
  [' Then, present your plan at the start of your response along with tool calls before proceeding with the task. It\'s OK for this section to be quite long.', ''],
  ['REMEMBER, be helpful and proactive! Don\'t ask for permission to do something when you can do it! Do not indicates you will be using a tool unless you are actually going to use it.\n\n', ''],
  ['When you have completed the task, please provide a summary of what you did and any relevant information that the user should know. This will help ensure that the user understands the changes made and can easily follow up if they have any questions or need further assistance. Do not indicate that you will perform an action without actually doing it. Always provide the final result in your response. Always validate your answer with checking the code and running it if possible. ',
    'When you have completed the task, provide the final result in your response. Do not indicate that you will perform an action without actually doing it. Validate the result by checking the code and running it if possible. '],
  ['"{{CLINE_RULES_DISABLED}}"', '"{{CLINE_RULES}}"'],
  ['\n\n{{CLINE_METADATA}}', '\n{{CLINE_RULES}}\n{{CLINE_METADATA}}'],
];

/* the extension ships one folder per version; patch them all, newest first, so an update cannot leave
   a stale patched copy behind that the loader might still reach */
const roots = path.join(os.homedir(), '.vscode', 'extensions');
const dirs = fs.readdirSync(roots)
  .filter(n => n.startsWith('saoudrizwan.claude-dev-'))
  .map(n => ({ n, v: (n.match(/(\d+)\.(\d+)\.(\d+)/) || [, 0, 0, 0]).slice(1).map(Number) }))
  .sort((a, b) => (b.v[0] - a.v[0]) || (b.v[1] - a.v[1]) || (b.v[2] - a.v[2]))
  .map(o => path.join(roots, o.n));
if (!dirs.length) { console.error('patch-prompt: no saoudrizwan.claude-dev-* extension found'); process.exit(1); }

const walk = d => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : (/\.(js|mjs|cjs)$/.test(e.name) ? [path.join(d, e.name)] : []));

/* --- the baseline ------------------------------------------------------------
   The stable, measurable halves are the base literal (including the injected rules) and
   .clinerules/Parse-Batch.md. Cline also interpolates runtime metadata (Plan/Act instructions) and
   environment values; those are deliberately excluded from this fixed subtotal. The base half is a
   moving target: an extension update replaces the bundle with a fresh, unpatched one. One command
   prints both halves and refuses to be quiet about a version change, so the number cannot drift
   unremarked. Update EXPECTED only after re-running the patch and confirming the new bundle still
   carries all EDITS.length edit strings plus the rules prefix. */
const EXPECTED = '4.1.28';
const newest = dirs[0];
const version = (path.basename(newest).match(/(\d+\.\d+\.\d+)/) || [, 'unknown'])[1];

/** the base template: from the opening backtick to the backtick closing {{CLINE_METADATA}}'s literal */
function basePromptChars() {
  for (const f of walk(newest)) {
    const t = fs.readFileSync(f, 'utf8');
    const i = t.indexOf(MARKER);
    if (i === -1) continue;
    const open = openingBacktickBefore(t, i);
    if (open === -1) continue;
    const j = t.indexOf('{{CLINE_METADATA}}', i);
    const k = j === -1 ? -1 : t.indexOf('`', j);
    if (k === -1) continue;
    const raw = t.slice(open + 1, k);
    /* Escaped backticks/interpolation add source characters that are not in the runtime prompt. */
    const injected = PREFIX_LITERAL !== null
      ? raw.startsWith(PREFIX_LITERAL)
      : !(raw.startsWith(BASE_START) || raw.startsWith(PATCHED_START));
    const escapeOverhead = injected && PREFIX_LITERAL !== null
      ? PREFIX_LITERAL.length - PREFIX.length
      : 0;
    return { chars: raw.length - escapeOverhead, injected };
  }
  return { chars: 0, injected: false };
}

if (process.argv.includes('--baseline')) {
  /* measure characters, not UTF-8 bytes, so the subtotal uses one unit throughout */
  const rules = PREFIX === null ? 0 : PREFIX.length;
  const baseInfo = basePromptChars();
  const base = baseInfo.chars;
  const rulesLabel = PREFIX === null
    ? (baseInfo.injected ? 'missing (existing prefix retained)' : 'missing')
    : rules + ' chars' + (baseInfo.injected ? ' (injected)' : ' (not yet injected)');
  console.log('extension      ' + version + '   (' + path.basename(newest) + ')');
  console.log('base literal   ' + base + ' chars' + (baseInfo.injected ? ' (includes rules)' : ''));
  console.log('Parse-Batch.md ' + rulesLabel);
  console.log('fixed subtotal ' + (base + rules) + ' chars  ~' + Math.round((base + rules) / 4) + ' tokens');
  console.log('               (excludes runtime metadata and environment values)');
  if (version !== EXPECTED) {
    console.log('\nFAIL version changed: the edits were authored against ' + EXPECTED + '.');
    console.log('  A new version ships a fresh, unpatched bundle. Run --dry, confirm it still carries the');
    console.log('  ' + EDITS.length + ' edit strings, patch it, then set EXPECTED to ' + version + '.');
    process.exit(1);
  }
  process.exit(0);
}

let files = 0, changed = 0, before = 0, after = 0, partial = [];
const TOTAL_EDITS = EDITS.length + 2;
for (const root of dirs) {
  for (const f of walk(root)) {
    const text = fs.readFileSync(f, 'utf8');
    if (!text.includes(MARKER)) continue;          // only the copies that carry the prompt
    files++;
    const rel = path.relative(root, f);
    const prefix = injectPrefix(text);
    if (!prefix.ok) {
      partial.push(rel + ' — ' + (prefix.reason || 'rules prefix unavailable'));
      continue;
    }
    const identity = applyIdentity(prefix.text);
    if (!identity.ok) {
      partial.push(rel + ' — ' + (identity.reason || 'identity update failed'));
      continue;
    }
    let next = identity.text, applied = 0;
    const missing = [];
    for (const [oldStr, newStr] of EDITS) {
      if (next.includes(oldStr)) { next = next.split(oldStr).join(newStr); applied++; }
      /* A rewrite is already applied when its new text is present; a deletion is already applied
         when its old text is gone. Only a rewrite with neither form present is genuinely missing. */
      else if (newStr && !next.includes(newStr)) missing.push(oldStr.slice(0, 34));
    }
    const edits = applied + (prefix.changed ? 1 : 0) + (identity.changed ? 1 : 0);
    /* some strings gone and some still here = an interrupted or hand-edited patch; report it loudly */
    if (applied && missing.length) partial.push(rel + ' — missing ' + missing.length + '/' + EDITS.length);
    if (edits) {
      console.log((DRY ? 'would patch ' : 'patched ') + rel + '  ' + edits + '/' + TOTAL_EDITS + ' edit(s)  ' +
        text.length + ' -> ' + next.length + ' chars  (' + signed(next.length - text.length) + ')');
      before += text.length; after += next.length; changed++;
      if (!DRY) fs.writeFileSync(f, next, 'utf8');
    } else {
      console.log('already clean ' + rel);
    }
  }
}

console.log('\nfiles carrying the prompt: ' + files + ' · changed: ' + changed +
  ' · chars ' + before + ' -> ' + after + (before ? ' (' + signed(after - before) + ')' : ''));
if (partial.length) { console.log('PARTIAL PATCHES: ' + partial.join('; ')); process.exitCode = 1; }
if (!changed && !partial.length) console.log('nothing to do: every copy is already patched');
