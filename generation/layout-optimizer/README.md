# Pass-3 Layout Optimizer

Windows-first standalone layout search for Pass 3. It embeds Chromium through
CEF, loads one page, searches section topology in the renderer process, and
writes an optimized page plus a JSON report. It does not automate an external
Chrome install, use WebDriver, or take screenshots.

The optimizer changes topology only. It never assigns atom widths or heights;
the page CSS and the page's equalizer determine geometry.

Without a seed it preserves the historical contract below. With a Pass-2
topology record (`--topology-seed`), the record supplies section-local
relationships between stable `data-lid` atoms. Those relationships are
constraints to satisfy, not a preferred page tree: the optimizer may choose
which atoms share rows, how row/cell nesting realizes a relation, and how
unconstrained source ordering is rearranged.

## Markup authority

`generation/pass-3-layout-and-verification.md` is the sole markup authority:

- A level-1 row is `.content-area > .rows.rows1`, with one to four direct
  level-1 cells.
- A level-1 cell is a plain `div`, or `div.block` when it has a direct `<h3>`.
  Its direct children are the optional `<h3>` followed by one or more
  `.rows.rows2` rows.
- A level-2 row has one to four level-2 cells. Level-2 cells directly contain
  Pass-2 content elements. There is no third row level.
- A block is a level-1 cell, not a nested wrapper: `class="block"`, one direct
  `<h3>` first, then its level-2 rows.

Atoms may arrive unwrapped. The optimizer assigns temporary ids, builds the
two-level seed, searches, and strips the ids before writing. Direct `h2`
elements are section boundaries; a direct `h3` starts a block group, and
following inline content belongs to that block until the next `h2`/`h3`.

An optional `#pass3-layout-contract` script may provide search settings only:

```html
<script type="application/json" id="pass3-layout-contract">
{
  "search": {
    "budgetMs": 5000,
    "populationSize": 24,
    "eliteCount": 8,
    "mutationAttempts": 6,
    "preserveOrder": true,
    "seed": 7
  }
}
</script>
```

The contract script is removed before atom discovery and never appears in the
output.

## Seeded atom identity and relationship contract

The CLI accepts the generated record:

```powershell
.\build\Release\pass3_layout_optimizer.exe `
  --input .\lesson_wip.html `
  --output .\lesson_optimized.html `
  --report .\lesson.report.json `
  --topology-seed .\lesson_01.pass2.layout.json
```

The seed's `sections` array must match the optimizer's atom-bearing sections in
document order. `data-lid` values are the optimizer's atom IDs. A marked atom is
never decomposed; non-layout wrappers (including section shells and accidental
L3 wrappers) are flattened so wrappers do not alter its identity. `h1`, `h2`,
and `h3` remain structural: `h2` starts a section and an unmarked `h3` starts a
block. Pass 2 must not put `data-atom`/`data-lid` on an `h3`.

The seed does not specify rows, cells, or block markup. The optimizer scores
relative geometry after each candidate passes through the page's settle hook
(`Pass3LayoutOptimizerSettle`, then `EqualizeRows.run()`):

- `row` requires left-to-right separation and a shared horizontal band.
- `stack` requires top-to-bottom separation and a shared vertical band.
- `sequence` accepts either orientation: left-to-right in a band or
  top-to-bottom between bands.
- Nested groups compare the union rectangle of their member atoms. Thus
  `[A | [B / C]]` can be realized at L1, at L2, in an entire row, or in part of
  a row; the bracket tree is not copied into the output DOM.
- `adjacent` and `proximal` are soft proximity costs over their declared pair
  sets. A two-member group is one pair; a larger all-pairs group is evaluated
  as one compact neighborhood (union area relative to member area), not as an
  O(n²) literal contact requirement.
- Atoms omitted from the seed are unconstrained by it. In seeded mode source
  order is free by default because Pass 2 records only the order that matters.
  Set `search.preserveOrder` to `true` to restore hard source order or `false`
  to force reordering in an unseeded run.

Hard markup validity and atom preservation still apply. Relationship costs are
finite scoring terms so the search resolves them where possible instead of
stopping to report a conflict. `sectionScores[].seed.violations` is the number
of nonzero relationship terms left after the search, not a validator verdict.

## Build

```powershell
.\build.ps1
```

Prerequisites: Visual Studio 2022 with Desktop development with C++, CMake
3.21+, and network access on the first configure to fetch the pinned CEF
binary. The CEF sandbox is disabled; input pages must be trusted.

## Run

```powershell
.\build\Release\pass3_layout_optimizer.exe `
  --input .\test\fixture.html `
  --output .\build\fixture.optimized.html `
  --report .\build\fixture.report.json
```

Optional flags: `--topology-seed` (also `--seed`), `--width`, `--height`,
`--timeout-ms`, and `--verbose`.

The process exits `0` only when a page was written and internal validation
passed. The report contains per-section candidates/scores, final
`sectionScores`, geometric metrics, validation errors, warnings, and captured
console errors.

## Search and score

- Mutations split/merge level-1 rows and cells, level-2 rows and cells, move
  atoms between cells, swap cells, and reverse atoms inside a cell. The new
  reorder/swap operations let seeded searches resolve sequence constraints;
  validity still requires every atom exactly once and row/cell cardinality
  limits.
- Rows hold one to four cells. Level-1 cells always contain at least one
  level-2 row; level-2 cells directly contain the Pass-2 content.
- Every candidate is measured **after** the page's equalizer/settle hook, so
  height metrics describe the post-equalizer page rather than the pre-solver
  DOM. `metrics.rows[].heightSpread` is raw pixels; `imbalanceExcess` subtracts
  the 30 px `equalizerSlack` dead band.
- `metrics.rows[].deadBand` is one minus the atom/heading area divided by the
  row's cell area, clamped to `[0,1]`. It is a key per-section term, not raw
  page fill: whitespace created by unequal cells and empty rows is visible,
  while normal gutters are excluded by using cell area rather than the full
  row box.
- `metrics.rows[].textWallUnits` is text line-box area divided by median line
  height squared; the score uses the worst L2 cell in each row. The initial
  `textWallUnits` limit is `250`: at a 17 px line box a dense 300x100 region is
  about 104 units and a dense 500x800 region about 1384, so the former is free
  and the latter is strongly penalized. Exact values vary with font metrics;
  the limit and weight are search settings, not correctness constants.
- `metrics.rows[].fragment` combines empty cells with sparse cells. The
  optimizer aggregates row quality per section with mean plus half the worst
  row, so atom-count growth and a single bad region do not disappear into a
  page-wide average.
- The page width is fixed. There is no narrow-page/page-elongation objective;
  only actual horizontal overflow is penalized. Vertical room is real and may
  be spent to avoid dense walls or tight, unbalanced grids.
- Block margins remain measured from computed style, four framed blocks cost
  more than four plain cells of the same content, and the existing solo-row /
  solo-block conventions apply. Solo costs are averaged per section rather than
  summed over atom count.
- Seed relationship costs are weighted separately from geometry (`topology`,
  `adjacency`, `proximal`). They dominate small layout tradeoffs but are not
  hard validity gates.
- The search is stochastic and has no global-optimum or coverage guarantee.

`sectionScores[]` reports per-section `layoutScore`, `seed.score`,
`seed.topology`, `seed.adjacency`, `seed.proximal`, `seed.violations`, and a
`metrics` summary (`l1Rows`, `l2Rows`, dead band, text wall, post-equalizer
spread, and fragmentation). `finalScore` normalizes the mean-plus-half-worst
section aggregate to the same scale as one section, so one weak section is not
hidden by good page-wide averages.
`metrics.atoms` and `metrics.rows` provide the underlying section-indexed
measurements for calibration.

## Verify

```powershell
.\test\run-tests.ps1
```

The fixtures include unwrapped atoms, explicitly wrapped two-level blocks, a
seeded/wrapper stress fixture, and a post-equalizer metric fixture. They check
atom/block preservation, wrapper-invariant atom identity, two-level structure,
resolved row/stack constraints, the 30 px post-equalizer slack, all geometry
metric fields, stripped temporary metadata, and absence of runtime equalizer
state. `npm run test:optimizer-scale` generates 400-tiny-atom and 40-huge-atom
fixtures plus flat-vs-wrapped/L3 invariance checks; it reports the metric
tradeoffs instead of asserting atom-count-scaled scores.

## Limitations

- Level-2 block cells are not modeled; blocks are level-1 cells.
- The initial balanced seed does not preserve the incoming topology.
- Relationship satisfaction is only as good as the stochastic search and its
  budget. Check `sectionScores[].seed.violations`; a record accepted by Pass 2
  does not by itself prove the final page satisfied it.
- A marked atom's internals are not re-flowable: if a single atom is itself a
  large text wall or malformed for the two-level contract, the optimizer can
  move it but cannot split it; repair atom boundaries in Pass 2.
- The ~5 second target is benchmarked on fixtures, not on production pages.