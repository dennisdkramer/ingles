# PASS 3 — LAYOUT, RENDER & VERIFY

## Job

Turn the Pass-2 checkpoint into the final lesson page. Own the shell, the section/block structure, the rows and cells, the visual looks, and verification. Do not rewrite the teaching to solve a layout problem - ONLY if your intuition would have been to do so, add a note in PENDING.md briefly describing what part of which page you are referencing, what the issue is, and what you think should have been different about the page you received, then forget about it and go back to your task.
Do not modify the Pass-1 or Pass-2 checkpoints. Do not read other lessons, engines, or search the repository for precedent.

## Read/write boundary

- WITHHELD:`style.css` a need to read the stylesheet is a sign of workflow failure that needs to be reported immediately - stop and tell the user what information you are missing that you had intended to find on the stylesheet;

Read as needed:
- the lesson's `*.pass2.html` checkpoint, `*.pass2.layout` seed, and `*.pass2.layout.json` record;
- `generation/layout-topology.md` for the seed notation and the ID rules;
- this file;
- `_shell.html`;
- `tracks/<track>/voice.md` to get `[TARGET LOCALE]` when filling `TARGET_LOCALE` in the shell;

## Shell and placeholders

Pass 2 hands you an HTML fragment. If its content itself is defective, return it to the pass which owns the defect only if you have reason to believe the defect is a one-off and/or easily fixable, else swap "wip" for "defective" in the filename then stop and report your understanding of the problem to the user.
Use the shell's `<h1>{{LESSON_TITLE}}</h1>` as the only lesson title: remove the Pass-1 fragment's leading `<h1>`, then put the remaining Pass-2 fragment into `.content-area` after the shell's `<h1>` and write it into `lesson_<NN>_wip.html` in the task's lesson folder:
- fill `TRACK_LABEL` placeholders with `<track>`, `TRACK` with the `tracks/<track>`, `L` with the lesson number, and `LESSON_TITLE` with the Pass-1 title;
- fill `TARGET_LOCALE` from `voice.md`'s `[TARGET LOCALE]` value, keeping the shell's `lang` and `data-native-role` attributes intact;
- confirm that the file has its shared scripts and stylesheet references intact;

## [OPTIMIZER] Fixture - [TOPOLOGY] and [STRUCTURE] sections below describe the behavior and context of the Optimizer and any updates to one must be reflected in the other. By default, their instructions are ignored and the optimizer executes autonomously. Only if explicitly prompted, the model may perform the topology interpretation and structural pass. 

Run the optimizer from the repository root with the wrapped WIP page and the Pass-2 record:

```powershell
generation/layout-optimizer/build/Release/pass3_layout_optimizer.exe `
  --input tracks/<track>/lessons/lesson_<NN>_wip.html `
  --output tracks/<track>/lessons/lesson_<NN>_optimized.html `
  --report tracks/<track>/lessons/lesson_<NN>.report.json `
  --topology-seed tracks/<track>/lessons/lesson_<NN>.pass2.layout.json
```

### [TOPOLOGY] Seed

Pass 2 supplies atom IDs in the HTML and a human seed plus generated JSON record.
Use `data-lid` as the identity that travels with an atom while it is wrapped or
moved. Do not split an atom.

The seed's `section`s correspond, in order, to the sections that contain
atoms. A section with no atom has no block. Atom section membership is not stored
in the record.

To read the JSON in the same bracket/group notation as the human seed, run:

```
python generation/topology_seed.py show --json <lesson>.pass2.layout.json
```

`finalize_pass3.py` refuses a WIP page when the Pass-2 seed is missing, malformed,
or does not match the current HTML and human seed. This identity check does not by
itself establish that the page satisfies the relationships.

The optimizer consumes the generated JSON with `--topology-seed` and uses
`data-lid` as atom identity. It treats a bracket tree as local relative
constraints, not a page topology to copy. The same `[A | [B / C]]` relationship
may be satisfied at level 1 or level 2, as a whole row or part of one. The
optimizer searches row/stack/order choices and reports the residual in
`sectionScores[].seed.violations`; a nonzero count is unresolved content, not a
validation success. Do not describe a relationship as enforced just because the
record passed Pass-2 validation.

Seeded atoms are atomic: wrapping and non-layout wrapper/L3 flattening are the
optimizer's job, but splitting an atom is not allowed. Atoms omitted from the
seed are unconstrained; seeded runs let the optimizer reorder those atoms.
Source order is the default only without a seed unless `search.preserveOrder` is
set explicitly.

### [STRUCTURE] and Grouping

Use the Pass-2 file's `h2` section headings and `h3` block headings as the structural starting point — the lesson ordered as successive elements from the top to the bottom of the page. Do not think too hard about this. If the content of a cell, block, row, or specific element(s) call for sequentiality (eg training that must come after its items are taught), left to right is just as good as top to bottom. If they compare or contrast each other and call for only adjascency, that adjascency is just as good in any direction..  and many times only broad proximity is called for.  A block may hold one paragraph or an entire lesson . You may merge, split, or move content within (but not between) sections if it optimizes formatting without degrading lesson continuity.

- A section has no intrinsic markup or wrapping; it is a naming convention. 'Section 0' is everything in `.content-area` after the `<h1>` up to the first `<h2>`. Each subsequent section consists of an `<h2>` and everything that follows it up to the next `<h2>` or the end of `.content-area`; these sections are numbered sequentially. A section may contain any number of rows, including zero.
- Level is a semantic convention, not an attribute. `L<N>` is just another name for `level <N>` when applied within this context.
- A level 1 row is a `.rows.rows1` flex row that is a direct child of `.content-area`.
- A level `N` row has one to four direct children. Each direct child is, and may only be, a 'level `N` cell': a container `div` with `class="block"` when it has an `<h3>` as a direct child, and plain/unstyled otherwise.

- A block has exactly one `<h3>` as its own direct-child heading. If more than one direct-child `<h3>` exists, keep the first and delete the rest. If that `<h3>` is not the first child, or there is doubt about which to keep, author a new, super-concise `<h3>` as the first child, whose text is the simplest, most literal reference to the block’s contents—the first thing you think of, with no second-guessing—and delete every other direct-child `<h3>`.

- The only allowed direct children of a level 1 cell are its `<h3>`, if it has one, followed by one or more level 2 rows, as needed according to Pass 3 judgement, each a successive `.rows.rows2` flex row. A level 1 cell with no direct-child level 2 row is an error.

- Level 2 cells cannot contain `.rows1` or `.rows2`. They directly contain the Pass-2 content elements. Further division/wrapping/organization of those contents with `<div>`,flexbox,grid etc. is allowed in edge cases but is not part of this authoring process.

## [BLOCK] Styling and Sanity Checkpoint

After the fixture wraps and lays out the page it is passed back to the model which does a final read of the page which:
	- is a quick, one-shot sanity check; if:
		- MINOR issues are found, describe them in 1-3 sentences and author those sentences onto the page itself as a `<p>` directly under the `<h1>` for the user to read later and do not otherwise worry about them, continue with the task.
		- the page is found to be broken, add a batch to PENDING.md explaining what you found and a quick recommendation for a solution to the underlying problem that caused the break, then stop all processing and report to the user.

Now that block contents are finalized, based on your read, style the blocks accordingly in one pass. Do not overthink this - an error here is mostly inconsequential. A block with no `data-look` is the standard teaching block. Where appropriate, declare the look (`data-look="<look>"`)on the block according to the table:

| look | use |
| `outline` | important or stand-out content |
| `tape` | casual note, tip, aside, or reminder|
| `tint` | content **about** the register or its use of the language or teaching/training content that is unique to this track's register|
| `dark` | optional block that contains content/situation/context of/about night time or night life|
| `stripes` | Primarily training/quiz contant and/or keyed controls |
| `float` | for a block whos content is less discrete, or occasionally to reduce the repetitiveness of a page with too many similar blocks |

No additional authoring or styling is permitted unless explicitly prompted - author no `flex` or width on a cell.

Registry-owned composite elements (pair contrast and games) arrive complete from Pass 2. Do not add, remove, or rebuild their internal markup, and never change a game skin. Only surrounding block styling, including the `data-look` decisions above, is permitted.

## Finalization
Before finalizing, check that `ok`/`validationErrors` pass and inspect
`sectionScores` for the final page: dead-band, post-equalizer height spread
(30 px slack), text-wall load, fragmentation, and residual relationship
violations. The measure is taken after `engines/content-equalizer.js` has run
inside the optimizer's settle hook, not from the pre-equalizer DOM.

Run the completion helper:
```
python generation/checks/finalize_pass3.py tracks/<track> NN
```
Pass 3 only formats the page; the optimizer validates its own output. The helper requires the current `lesson_<NN>_optimized.html` and `lesson_<NN>.report.json`, rejects a failed report or unresolved seed violations, and renames the optimized page to `lesson_<NN>.html`. It then runs the index build, commits the page with the derived indexes, track ledger, and referenced media, and pushes the commit. A failure before commit leaves the WIP file in place and commits nothing; a push failure returns the page to the optimized artifact and leaves the local commit in place.

`engines/content-equalizer.js` remains the live runtime solver and is not edited here.

## Handoff

The finalized `lesson_<NN>.html` is committed and pushed with the derived `lessons.json`/`tracks.json` indexes, the track ledger, and the media it references. The `*.pass1.html` and `*.pass2.html` checkpoints stay in the lesson folder as ignored local recovery points. The index build is part of the same Pass-3 step because each page is pushed when its pass finishes.