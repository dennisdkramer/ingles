# ROADMAP-GENERATOR

## Course design

- Let the concepts determine the lesson count. Do not pad or trim the course to a round number, and do not add exams.
- Order the course by sentence-making power: how much a form multiplies what the student can say in the target register. The forms carrying the most real sentences go first, whatever level, family, or topic a syllabus would file them under.
- Prerequisites are a floor, not a timetable: the minimum pieces a form is built from must already exist before it is placed — nothing appears before the pieces it is built from — and they set no position. No item sits "just after" its prerequisite, and none is delayed by low-value material that merely stands earlier in a conventional syllabus. Where two placements are both legitimate, the one that lets the student say more real sentences sooner wins.
- Teach high-utility, cleanly mapped material early. Teach high-utility material maps misleadingly as soon as its prerequisites exist.
- Sequence along systems that span the course — time frames, reference, degree, modality, clause linkage, discourse — instead of blocks that are finished and left. The first pass of every system the course needs is made early; later passes deepen the same system.
- A new form enters against the form it can be substituted for or confused with, in that lesson or its neighbour. A structure differing from a taught structure only by substitution is held back only by a named missing prerequisite.
- Group related concepts into families when they form one system. A lesson's contents are what a student can absorb and practise in one sitting toward one communicative job: the system it introduces, the contrast that makes it visible, the vocabulary that uses it, the register chunks it makes sayable, and the rehearsal of earlier concepts the new material needs. A lesson may contain any number of concepts that belong together; do not split a system to meet a quota. Ownership means first teaching only: an earlier concept is said again wherever new material uses it, and every entry records what it deepens. An entry that introduces a concept and reuses none is not a session.
- High-frequency items of the target register (->[TARGET_REGISTER]) and dialect (->[TARGET_DIALECT]) — phrasal verbs, contractions, reductions, slang, fixed chunks, jargon, taboo language — are core vocabulary, not topics, and are taught, not deferred. Each enters at the lowest construction that carries it: a fixed chunk once it can be repeated, a pattern once its pieces exist, a productive form once its frame is taught. Admission is decided by frequency in the register; a syllabus's topic list or level filing is not evidence about placement. Vocabulary enters through forms the student already builds, never as a list detached from them.
- Use contexts and stakes that matter to the student persona. Carrier content must grow in length and complexity as the course advances.
- After a roadmap is generated, a future task (Pass 0) builds a full teaching baseline from only an entry's `Concepts:`. (Pass 1) follows those concepts faithfully and uses the entry's `Vocabulary:` and context when they serve the concepts and the target dialect/register. Write `Concepts:` so they stand alone; treat vocabulary and context as best-bet proposals.

### Level and progression

- Establish the student's entry level, assumed prior knowledge, and completion target from `voice.md` or the prompt; record them in `tracks/<track>/roadmap-spine.md` (overwrite if it exists, create if it does not). If unclear, ask before sequencing. Use only the CEFR scale `A0`–`C2` (absolute beginner = A0; functionally fluent = C1), measuring overall ability in the target dialect and register.
- Choose topics useful and learnable as the student progresses; begin students just starting the language with high-utility, high-frequency forms, vocabulary, and phrase structure, and students with prior knowledge at the edge of their competence. Do not reteach secure material.
- Assign each entry's `[CEFR]:` as the student's level entering that lesson, recorded from the sequence once the sequence is decided; it never selects, excludes, or delays content. Lesson 1 enters at the entry level. A level is a capability, not a content block: the student is at a level when they can do what that level describes with the forms taught so far; appearing topics conventionally filed under the level does not put them there. The entry band is crossed within the opening handful of lessons, and each level above costs more than the one below it. The course stops at the lesson that completes the target level: no entry is scheduled after it, no entry carries the target level except the one that lands there, and the course must close the distance to the target — if content cannot justify the target, revise the content, not the value. If entry = target, hold that level. If no levels are stated, infer them from the prompt or student information and do not invent a completion target.
- CEFR descriptors for slang, idioms, dialect, and other marked register are reference norms, not prerequisites. Do not raise a level or lesson complexity because content is conventionally associated with a band; keep grammar, sentence complexity, vocabulary volume, and conceptual demand at the student's entering level, and teach register within that scope (smaller sets, more support, recognition-only where needed).

## Spine

1. Read the inputs. `roadmap-spine.md` is temporary course-shape state. Begin it with `Entry CEFR level:`, `Assumed prior knowledge:`, and `Track completion target CEFR level:` then write one line per concept family: `<family> — lessons N–M — why it sits here`. Check that every prerequisite precedes its dependents.
2. Build the lesson inventory from the concepts in the spine, and integrate/interleave any necessary items (like pronouns or a critical vocabulary set) which may not have earned a spot as a part of a 'concept family' but nonetheless merit a lesson. Assign each item to exactly one lesson. Each lesson may contain one or more concepts, if they are related and/or beneficial to teach together. Lessons have no minimum or maximum length, but the totality of their contents should be plausible for a student at the specified level to understand and absorb in a coherent teaching session. Write this inventory below the existing items in the spine as a single line per proposed lesson. 
3. When the spine is complete, request that the user read the file and give feedback or sign off. Continue to full roadmap authoring only after full user sign-off on spine contents.

## After User Sign-off

Write entries in ascending order, two or three lessons per write, into `tracks/<track>/roadmap.md`. Use the field contract exactly.

### Field contract

Write one entry per lesson, in ascending lesson order:

`## [NN] - <concept summary> - <context>`
`Focus:` one or two sentences naming what the lesson teaches and what the student will understand or do. This is the human-readable form of `Concepts:`.
`Concepts:` comma-separated slugs in backticks, using `area/thing` with at most three parts. A concept is taught once, in the lesson that owns it. Use as many or as few as the lesson's coherent system requires.
`Deepens:` `none`, or one to four earlier lesson numbers in brackets, comma-separated. Never reference the current or a later lesson. Do not write `Uses:`.
`Vocabulary:` comma-separated words and chunks. Use plain forms; quote chunks containing commas. There is no fixed quota. Do not repeat an item as a new teaching target; deliberate reuse in examples is allowed.
`Also carries:` `—`, or cross-cutting features integrated into the lesson, such as negation, question formation, connected speech, or politeness. These are practiced here, not owned as separate concepts.
`[CEFR]:` <student CEFR level entering the lesson>

### Traps

- Write `l1_traps.json` alongside the roadmap. Use the syllabus and linguistic intuition about [NATIVE_LANGUAGE]→[TARGET_LANGUAGE] interference to identify a focused set of high-impact, recurring traps. A full course typically has 15–30; a shorter course may have fewer.
- Set each trap's `unlock_lesson` from the final lesson sequence.
- Use this schema:

```json
[
  {
    "id": "[[snake_case_identifier]]",
    "category": "[[short_category_label]]",
    "trap": "[[Concise description of the interference and the correct target]]",
    "unlock_lesson": <NN>
  }
]
```

- Give every trap a unique `id`, a non-empty `category` and `trap`, and an `unlock_lesson` that exists in the roadmap.
- Set `unlock_lesson` to the first lesson in which the trap may be trained. It must not precede the lesson that teaches its prerequisites.
- Include a trap as a taught concept in the entry where it belongs when that helps the student. Subsequent authoring steps include review training for entries whose `unlock_lesson` is less than or equal to the current lesson number.


## Audit

1. Audit the draft manually:
  - For any item that requires prerequisite knowledge, was the student taught the prerequisite prior to the item?
  - Is included vocabulary appropriate to the level and relevant to the student and concepts in the lesson?
  - How is the overall register fit, concept coverage, trap timing, etc..

2. Make any obviously beneficial changes, corrections, and/or enhancements. Any items that remain in question may remain - continue to output and include those items a concise report to the user. 

## Output

A curriculum roadmap and trap map for one track:

- `tracks/<track>/roadmap.md`
- `tracks/<track>/l1_traps.json`