# TOPOLOGY SEED — PASS 2 → PASS 3

This file defines the Pass-2 topology files and the authoring notation that
`generation/topology_seed.py` reads and writes. It does not define the optimizer's
search, scoring, or final page markup. Those consumers must interpret the record
without changing the atom identities it references.

## Files

A Pass-2 WIP HTML is completed together with its human seed. Successful completion
promotes the HTML and seed and writes the JSON record.

| file | contents |
|---|---|
| `lesson_<NN>.pass2.wip.html` | WIP fragment with stable `data-lid` atom IDs |
| `lesson_<NN>.pass2.layout.wip` | human-authored seed for the WIP fragment |
| `lesson_<NN>.pass2.html` | promoted fragment |
| `lesson_<NN>.pass2.layout` | promoted human seed |
| `lesson_<NN>.pass2.layout.json` | generated machine record |

The JSON file is generated. Do not edit it by hand and then use it as the source of
truth; edit the `.layout` file and rebuild it.

## Atoms and IDs

An atom is the smallest content unit that the seed treats as indivisible. Pass 3 may
move or wrap an atom, but it must not divide one. If content needs different
boundaries, return to Pass 2 and reseed it.

An atom belongs to the element carrying `data-lid`. A `data-atom` attribute marks an
element whose ID has not yet been assigned. The `ids` command replaces an empty
`data-atom` attribute with `data-lid="n<number>"`.

- IDs are assigned in document order from the lowest positive integers not already
  used in that document. Existing valid IDs are preserved.
- The helper rejects duplicate IDs, an atom inside another atom, and an atom on or
  around an `h1`/`h2`/`h3`.
- The helper rejects unclosed or mismatched non-void tags. Attribute values and
  surrounding markup are kept; the helper does not serialize the parsed document.
- Text outside `h1`/`h2`/`h3` must be inside an atom. A set of media and form
  elements must also be inside an atom; see `CONTENT_TAGS` in the helper.
- An atom with neither text nor one of those content elements is rejected.

### Registry atom boundaries

Use these boundaries unless the registry entry itself says otherwise. They keep
answer controls and composite elements intact while leaving layout free to arrange
whole atoms.

| content | atom boundary |
|---|---|
| Timeline | the whole `ol.seq[data-mode="timeline"]`; individual `li` elements are not atoms |
| Comic/strip panels | one wrapper containing all four SVGs; individual SVGs are not atoms |
| Game | the whole `.game` wrapper, including `.game-how`, `.game-list`, and `.game-start`; individual `.qitem` elements are not atoms |
| Pair contrast | the whole `.pair-stack` or `.sides` |
| Matching, chart-answer, chart/table | the whole table |
| Dialog and dialog-gap | the whole `.seq` conversation |
| Flip cards | the whole `[data-activity="flip"]` wrapper |
| Tense/time-relation figure | the whole `.tlw` or `.tlx` figure |
| Street map | the whole `.vz-map` wrapper |
| Bar chart | each complete `.bar-row` |
| Media and transcript/lyrics | follow the entry: one atom when they must travel together, or separate atoms with a `proximal` relation when they must stay together |
| Ordinary `.qitem` activities | one atom per `.qitem`, including its prompt and answer surface |
| Inline gloss | the button and its card share one atom |
| Prose with ruby or inline marks | the containing prose element |

Do not mark individual game qitems, comic SVGs, or other internals of a composite
atom. Do not nest atoms.

`h2` starts a section; `h3` starts a block within the current section. Neither is
an atom.

`data-lid` identifies content. It does not encode section, order, role, or visual
appearance.

## Section blocks

A seed must contain one `section` block for each section of the HTML **that contains
at least one atom**, in document order. A section with no atoms needs no block.

The first section starts at the beginning of the fragment. The next section starts at
the next `h2` in source order. Sections that contain no atom do not receive a seed
block, so later seed blocks still line up with their original HTML sections.

The helper derives the section boundary from the source position of `h2` elements;
it does not inspect classes, section wrappers, row wrappers, or level classes.
Section membership is not written on individual atoms.

An atom may be referenced only in the seed block for its own section. The helper
checks that boundary while it builds the record.

## Seed notation

Blank lines and full-line `#` comments are ignored. A section starts with `section`.
It may have any number of `topology:` lines and any number of relationship lines.

### Topology groups

`topology:` takes one atom or a group. Atoms use their `data-lid` value. Square
brackets and parentheses group members around one operator; a group may have two
or more members. Every operator inside one group must be the same, so a mixed
relationship gets its own nested group:

```text
section
  topology: [n1 | [n2 / n3]]
  topology: [n4 | n5 | n6]
  topology: [n7 + [n8 ~ n9]]
```

The helper accepts at most two nested group levels along any path from the outside
of a topology tree to an atom. `[n1 | [n2 / n3]]` has two levels. A third nested
group is rejected.

A topology group has at least two members. Its operator names a relationship:

| operator | name in JSON | recorded relationship |
|---|---|---|
| `|` | `row` | members in left-to-right order |
| `/` | `stack` | members in top-to-bottom order |
| `>` | `sequence` | members in order, with either orientation |
| `+` | `adjacent` | members adjacent in either orientation |
| `~` | `proximal` | members in the same proximity without adjacency |

For `adjacent` and `proximal`, the relationship applies to every unordered pair in
the group. For `row`, `stack`, and `sequence`, the listed order applies to the
whole member list.

An atom may occur once in a given topology tree, and at most once across all
`topology:` lines in the same section. The helper rejects a second occurrence. A
relationship line may still mention an atom already present in a topology.

### Relationship groups

A relationship line names three fields in order: kind, mode, and atom IDs.

```text
  relation adjacent all-pairs: n1, n2, n3
  relation sequence consecutive: n4, n5, n6
  relation proximal all-pairs: n1, n7
```

For `adjacent` and `proximal`:

- `all-pairs` applies the named relationship to every unordered pair in the list.
- `consecutive` applies it to each neighboring pair in the listed order.
- The listed order does not make either mode directional.

`sequence` requires `consecutive`. Each earlier atom precedes the next atom; the
orientation is not fixed.

A relationship group needs at least two distinct IDs, and an ID cannot repeat
within the same group. Groups may overlap: one atom can appear in several groups.
The membership list is written once; the helper does not require pairwise duplicate
marks on every atom.

There is no `free` marker. An atom omitted from the seed has no relationship
recorded for it. The helper does not require every atom to appear. Pass 2
constrains only pedagogically necessary relationships: linguistic relationships
and referential language whose meaning depends on relative position. Do not add
relationships merely to preserve source order or fill the seed. Numbered
sequences and any order the student must read must be expressed.

## Pass-3 interpretation

The optimizer consumes this record as local constraints over `data-lid` atoms.
The bracket tree is not a page template: the optimizer may choose the row/cell
arrangement, split or merge blocks, and reorder atoms as needed while resolving
the relationships. A relation is satisfiable at L1 or L2, in a whole row or
only part of a row, and nested member groups act as composite boxes:

- `row` and `stack` require separated members in the named order (left before
  right, or above before below) with enough shared band to read as that
  relation.
- `sequence` accepts a left-to-right or top-to-bottom reading order, whichever
  the chosen layout provides.
- `adjacent` and `proximal` are soft costs over their declared pair sets, not a
  demand that arbitrary numbers of rectangles all touch. A two-member group is
  one pair; a larger all-pairs group is scored as one compact neighborhood, not
  expanded quadratically.

An atom omitted from the seed carries no ordering promise from Pass 2; the
optimizer may move it to improve density, dead bands, balance, and
fragmentation. When source order itself is pedagogically necessary, express it
with `sequence` (or row/stack where the direction is part of the teaching).

## Commands

### Assign or check IDs

```powershell
python generation/topology_seed.py ids tracks/Kids/lessons/lesson_01.pass2.wip.html
python generation/topology_seed.py ids --check tracks/Kids/lessons/lesson_01.pass2.wip.html
```

Without `--check`, a successful run replaces empty `data-atom` attributes and
prints a tab-separated ID/text crosswalk. With `--check`, it writes nothing and
returns a failure for any atom-rule violation, including a remaining `data-atom`.

### Build the machine record

```powershell
python generation/topology_seed.py build `
  --html tracks/Kids/lessons/lesson_01.pass2.wip.html `
  --seed tracks/Kids/lessons/lesson_01.pass2.layout.wip `
  --json tracks/Kids/lessons/lesson_01.pass2.layout.json

python generation/topology_seed.py build --check `
  --html tracks/Kids/lessons/lesson_01.pass2.wip.html `
  --seed tracks/Kids/lessons/lesson_01.pass2.layout.wip
```

`build` requires existing IDs, validates the seed, and writes no JSON when
`--check` is present. The completion helper runs the same validation before it
promotes the checkpoint.

### Read a record in the notation

```powershell
python generation/topology_seed.py show --json tracks/Kids/lessons/lesson_01.pass2.layout.json
```

`show` validates the JSON record's shape and prints its notation. It does not compare
the record with an HTML file; `build` and the completion/finalization helpers check
the IDs against the HTML.
