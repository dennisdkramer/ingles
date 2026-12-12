# Activity and element templates — Pass 2 decision guide

Read this file at the start of Pass 2. It is a **decision guide and pointer index**, not a catalog to read end to end and not a second copy of the Capability Map. Choose the teaching job, choose the element and activity shape, then follow only the pointer for the markup you actually need. Do not read markup for unused elements or unused variants.

Registry-backed elements use `generation/elements/index.json` and `element.mjs`. Other full-markup pointers currently use the Capability Map as their transitional source. A pointer names one `details` box; read only that box or extract it with the targeted recipe. In particular, do not read the map lesson, its layout examples, or its old Pass instructions to get a few lines of markup.

## 1. What Pass 2 writes

Pass 2 writes the lesson fragment and its answer key. Pass 3 owns `rows`, `block`, `qgrid`, cells, looks, and all page layout. Therefore:

- Do not emit `rows`, `row`, `block`, `qgrid`, `page-container`, `content-area`, `itemrow`, `panel`, `card`, `data-look`, `data-span`, `data-fit`, or `data-layout`.
- Do not emit document shell tags (`html`, `head`, `body`, `main`, and the like), scripts, styles, or free-form inline layout styles. The two quiz `<section>` containers are lesson content, not shell. The recipes use a small set of custom properties, including `--gap-w`, `--lines`, `--flip-h`, and `--map-w`; canonical SVG paint styles are content, not layout.
- Do not emit raw game DOM or name a game. Game presentation is not a Pass-2 choice.
- Use the element's own classes and the key attributes below. Pass 3 supplies surrounding formatting; the runtime supplies player, answer, and equalizer behavior.

### Shared item vocabulary

These are the only ordinary key mechanisms:

| Mechanism | Markup contract | Use |
|---|---|---|
| typed answer | `input.gap[data-answer]` or `textarea.write[data-answer]` | exact typed form; alternatives separated by `|` |
| option answer | `.qitem[data-a="value"]` | one correct radio/checkbox value; the value must match an option |
| tick answer | `.qitem[data-a="value"]` with the element's tick labels | the canonical tick surface for that element |
| unkeyed | no `data-answer` or `data-a` | flip cards and other deliberately unkeyed display/practice |

Additional rules:

- One `.qitem` is one item. Number it with `.qnum`, normally restarting at `1.` for each coherent exercise.
- A radio group is one item, so it gets one `name`; give every radio item a distinct name (`q01`, `q02`, ...). Do not encode block addresses that Pass 2 does not know.
- A `.qitem` carries the item, not a wrapper full of unrelated items. For ordinary stems use `.qline`/`.qstem`; options use `.qopts > label.opt`, and keep the option value on the input.
- A gap takes `--gap-w` at roughly 1.3 times the longest accepted answer. A multi-line answer uses `.write` with `--lines` instead of a scrolling gap.
- Never invent answer markup. If a recipe below and its pointer differ, follow the recipe for the current Pass-2/Pass-3 boundary and use the pointer only for the canonical attributes.

## 2. Choose the activity by the student's action

Use this table to decide; then follow only the chosen pointer for full markup.

| Need | Activity | Use it when | Why not another? |
|---|---|---|---|
| produce an exact form in a sentence | `fill` | the blank and its context carry the point | use `mc` if choosing, not producing, is the skill |
| choose one meaning/form/fact | `mc` | recognition under options is the skill | use `fill` when production matters |
| pair items with one shared pool of meanings | `matching` | each answer is a relation between two sets | do not use it as shuffled MC |
| rebuild word order | `chunks` | sentence order is the point | do not use it as ordinary fill |
| find one fault and rewrite the line | `correction` | one marked error is the prompt | two faults make a different exercise |
| hear and write the line | `dictation` | listening is the skill; needs `.listen` or `.vz-play` audio | text on the page must not give the answer away |
| move meaning between languages | `translation` | the two languages are the point | use correction when there is no translation |
| supply conversation turns | `dialoggap` | the answer belongs inside its turn | use ordinary MC/fill for facts about a dialog |
| recall words/short phrases from cards | `flip` | fast unkeyed recognition is the goal | not a quiz; no key and no `data-answer` |

`gap` is a keyed component used inside these activities, not a separate activity. Option-blanks (`___` in a stem with radio options) are a compact fill/MC shape, not a new type.

### Exercise cohesion is a default, not a law

A coherent exercise normally has one dominant activity type because the directions and the student's mental operation stay stable. **Mixing is allowed when it serves one purpose.** For example, eight MC items followed by two open responses can be one well-designed exercise if the open items consolidate the same point and make a useful bridge to production.

- Mix to deepen or check the same objective, not to sample the catalog.
- Avoid a random alternation that makes the student re-read the task every item.
- Avoid thin exercises in their own block. Two useful open items may belong with the substantial exercise they complete; if a type needs different instructions or a fresh mental set, make it a separate, substantial exercise instead.
- Mixed items still use their canonical markup and independent keys. Do not unify, omit, or disguise keys to make the block look uniform.
- Placement is pedagogical, not spacing: stop teaching when the point is secure, or gather training at the end; neither is required by an element.

### Quiz A and Quiz B

Author two quiz sections in the fragment, using the same canonical activity markup as any other exercise:

- `<section id="quiz-a">` first, then `<section id="quiz-b">`. Quiz B immediately follows Quiz A in normal lesson flow.
- Give each section an `<h2>` and exactly one canonical keyed activity. Quiz B uses the same activity type and item count as Quiz A.
- Mark Quiz B's `<h2>` and every atom inside Quiz B with `data-quiz-b`. Leave Quiz A unmarked.
- Do not add the `hidden` attribute, reveal controls, or persistence logic. Shared CSS and the engine own Quiz B's visibility.
- Mirror the items one-to-one: Question `X` in Quiz B tests the same rule, spaced-review item, and trap as Question `X` in Quiz A, with a different carrier context.

## 3. Choose an element by role, not by novelty

An element earns its place only when it does teaching work that prose alone cannot do as well. Prose before it must say what to notice; prose after it must use what it showed.

| Element | Roles it can play | Choose it when | Pointer |
|---|---|---|---|
| Street map | teaching display; activity referent | places, routes, spatial relations, or directions are being taught | §4 below |
| Chart/table | display/reference; matching answer surface | a set is read as rows/columns; matching needs one shared pool | `CM#markup-chart` |
| Dialog | display turns; referent for meaning/form work; `dialoggap` answer surface | a two-sided exchange carries the point | `CM#markup-dialog`, `CM#markup-dialoggap` |
| Clip | display with `subs`, `dialog`, or `none`; activity referent | the exact recorded exchange supplies what prose cannot | `CM#markup-clip` |
| Song/audio | display with player/link, lyrics, and credit; listening referent | the actual recorded line matters | `CM#markup-audio` |
| Chronological timeline | ordered events or steps with dates/labels | sequence in time is the point | `element:timeline-sequence` |
| Tense/time-relation diagram | a verb form's position relative to now | tense or aspect is the point | `element:tense-axis` |
| Pair/recipient/POS/gloss/ruby | compact visual referent | one contrast, movement, class, pronunciation, or explanation is the point | `CM#markup-pair`, `CM#markup-recipient`, `CM#markup-pos`, `CM#markup-gloss`, `CM#markup-ruby-translation`, `CM#markup-ruby-sound` |

Do not add these as decoration, do not invent a recording/lyric/geography/credit, and do not add a second map or player merely to give another question a copy.

### Pointer protocol

`CM` means `tracks/extra/lesson1-The Capability Map.html`, the current transitional home of the canonical markup. The references are to one `details` box by id, not to the surrounding lesson:

| Need | Pointer |
|---|---|
| shared control rules | `CM#markup-controls` |
| dialog display | `CM#markup-dialog` |
| dialog gaps | `CM#markup-dialoggap` |
| multiple choice | `CM#markup-mc` |
| matching | `CM#markup-matching` |
| correction | `CM#markup-correction` |
| translation | `CM#markup-correction` (the translation variant) |
| dictation | `CM#markup-dictation` |
| chunks | `CM#markup-chunks` |
| fill/option blanks | `CM#markup-fill` |
| gap component | `CM#markup-gap` |
| flip | `CM#markup-flip` |
| map | `CM#markup-map` plus the live `#map` asset noted in §4 |

For elements in `generation/elements/index.json`, run `node generation/elements/element.mjs --id=<id>` and use its metadata and markup instead of a Capability Map box. The command substitutes the decisions it supports; fill any remaining placeholders.

For elements not yet in the registry, read only the chosen box's `<pre>` markup. Leave behind page layout, old Pass instructions, `qgrid` examples, and comments. In particular:

- Copy `.qitem`, controls, keys, and content-level classes; do not copy a `.block` or `.qgrid` wrapper from an older example.
- `CM#markup-fill` shows typed and option blanks; use the shape that matches the item, not both by default.
- `CM#markup-correction` also carries the translation variant: a native-language prompt with the target-language answer in `.gap` or `.write`.
- The `CM#markup-chunks` source shows an unkeyed answer line. Under the current typed-field contract, add the sentence as `data-answer` on that final `.gap` and keep the chip spans as the only visible prompt.
- `CM#markup-flip` is intentionally unkeyed. Copy the `.flip-ask` prompt and `.flip-grid` cards, not a quiz key.
- `CM#markup-dialoggap` is the exception to “one `.qitem` per item”: each turn carries its own `.qnum` and gap inside `.say`; do not wrap each turn in an extra `.qitem`.
- `CM#markup-matching` is one coupled answer surface; do not separate its pool, keys, and target rows into different atoms.

## 4. Street map: three roles and one drawing

The map is not a tenth activity type. It is a canonical referent. Choose its role before copying anything.

### Role A — teaching display

Use a plain `.vz-map` containing only the canonical SVG. It has **no `.qopts` and no key**. Use it when the lesson teaches places, routes, or spatial language, and let nearby prose use what the map shows.

Do not read or retype the SVG. Use the blind insertion recipe in Appendix A. The canonical source is the live `#map` SVG in `tracks/extra/lesson1-The Capability Map.html`; the `CM#markup-map` box explains the wrapper and response-surface variant.

### Role B — shared activity referent

Keep one display map and author ordinary question items that refer to it in their stems. This is the normal way to combine the map with MC, fill, matching, correction, translation, chunks, dictation, or dialog work:

- the item type is still the type of reasoning the student performs;
- the map appears once, with no tick layer;
- each item has its canonical type and key;
- mixed types are acceptable when they serve one teaching purpose and form a substantial, coherent exercise.

Example shape (the map appears once, outside these items):

```html
<div class="qitem" data-atom data-a="b">
  <div class="qline"><span class="qnum">1.</span><span class="qstem">Which place is across Mill Lane from the bank?</span></div>
  <div class="qopts">
    <label class="opt"><input type="radio" name="q01" value="a"><span>the library</span></label>
    <label class="opt"><input type="radio" name="q01" value="b"><span>the market</span></label>
  </div>
</div>
<div class="qitem" data-atom>
  <p><span class="qnum">2.</span> The café is on
    <input class="gap" data-answer="High Street|High" style="--gap-w:7em">.
  </p>
</div>
```

### Role C — keyed response surface (not currently emittable)

Do not author the tick-overlay response surface yet. The canonical tick labels require inline `position` and offsets, which the current Pass-2 audit rejects. Use Role A or Role B instead. Do not strip the positioning and leave unplaced tick labels, and do not invent a substitute tick surface. Restore this role only when the audit accepts the canonical overlay.

### Map atom and relationship rules

- A display/reference map is one atom, whether or not it is used by several exercises.
- A keyed response-surface map, its tick layer, and its key are one atom; never separate them.
- Do not put `data-atom` on a wrapper and then expect Pass 3 to redistribute its children. Under the current contract, an atom is indivisible.
- For a reference paragraph, player, lyric box, or question group that must stay together but may be rearranged internally, use **separate child atoms in an unmarked grouping wrapper** and express the needed proximity/order in the seed. Do not mark the wrapper itself as an atom. For example:

```html
<div>
  <p data-atom>The reference paragraph.</p>
  <div data-atom>Question one.</div>
  <div data-atom>Question two.</div>
</div>
```

After `ids`, the seed can say `relation proximal all-pairs: n1, n2, n3`. That preserves a neighborhood while Pass 3 may put the three atoms into different cells. Use `sequence` only when teaching order matters and `row`/`stack` only when the relative direction itself matters. If a group truly must travel as one object, wrap it as one atom and accept that its internals are fixed.

### Canonical media and visual elements

For clips and songs, the media tool supplies the file, transcript, timing, and provenance. `clip.mjs` records clips in `generation/media/clips.json`; `audio.mjs` embeds provenance in the audio file's own tags. Never invent them. A `subs`/`dialog`/`none` clip is chosen for what the student should read; a song with no usable recording keeps the same figure shape with a link and untimed lyrics. When a `vz-play` figure and its lyric list must stay together, wrap them in one `data-atom` container; do not split their internals into independent atoms.

Charts, `pair`, `recipient`, POS, gloss, ruby, chronological timelines, and tense-axis displays are references first. Add keyed items only when the teaching requires an answer; do not turn every display property into a question.

## Appendix A — insert the display map without reading the SVG

This recipe copies the live canonical SVG from the current transitional source and replaces one marker in the WIP. It writes only the WIP and prints no SVG. It must be run from the repository root.

1. Put `@@MAP_DISPLAY@@` at the insertion point in the WIP.
2. Run:

```powershell
node --input-type=module -e 'import fs from "node:fs"; const [wip, token] = process.argv.slice(1); const src = fs.readFileSync("tracks/extra/lesson1-The Capability Map.html", "utf8"); const start = src.indexOf("<div class=\"vz-map\" id=\"map\">"); const svgStart = src.indexOf("<svg", start); const svgEnd = src.indexOf("</svg>", svgStart) + 6; if (start < 0 || svgStart < 0 || svgEnd < 6) throw new Error("canonical map not found"); const asset = `<div class="vz-map" data-atom>${src.slice(svgStart, svgEnd)}</div>`; const doc = fs.readFileSync(wip, "utf8"); const parts = doc.split(token); if (parts.length !== 2) throw new Error("expected exactly one " + token); fs.writeFileSync(wip, parts.join(asset)); console.log(`inserted ${asset.length} chars; SVG not printed`);' <WIP_PATH> '@@MAP_DISPLAY@@'
```

3. Replace `<WIP_PATH>` with the WIP file path; quote paths if needed. The marker must be present exactly once. After extraction, the wrapper is one atom; use the ID crosswalk and seed relationship rules above.

Do not use this display recipe for the keyed tick surface: its layout is different and is subject to the gate limitation in §4.

## Appendix B — quick mechanical checks before handoff

- Every typed/radio/checkbox answer is keyed, except intentional flip/display content.
- Every item is numbered where the item grammar uses `.qnum`.
- Radio names are unique; keys match an existing value or accepted answer.
- No layout classes/`data-look`/free-form layout styles, shell, scripts, or game DOM.
- Canonical map/chart/player/keyed controls are not duplicated for a question's convenience.
- Grouping wrappers needed only for readability have no `data-atom`; atoms are independent only where motion is allowed.
- Seed relations are only those needed for teaching order/positionality; the ID helper and seed build pass.
- Exercise types and item counts are defensible as one coherent learning task; no isolated thin block was created only to hold an item.
- Quiz A and Quiz B are present in that order, each with one canonical keyed activity; Quiz B's `<h2>` and atoms carry `data-quiz-b`, and neither quiz uses the `hidden` attribute.
- Registry elements were emitted with `element.mjs`; no `[[...]]` placeholders remain.