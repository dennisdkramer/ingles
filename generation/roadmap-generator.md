# ROADMAP-GENERATOR

## Course design
- Order the course by sentence-making power: how much a form multiplies what the student can say in the target register. The forms carrying the most real sentences go first, whatever level, family, or topic a syllabus would file them under.
- Use contexts and stakes that matter to the student persona. Carrier content must grow in length and complexity as the course advances.
- After a roadmap is generated, a future task (Pass 0) builds a full teaching baseline from only an entry's `Concepts:`. (Pass 1) follows those concepts faithfully and uses the entry's `Vocabulary:` and context when they serve the concepts and the target dialect/register. Write `Concepts:` so they stand alone; treat vocabulary and context as best-bet proposals.

### Level and progression

- Establish the student's entry level, assumed prior knowledge, and completion target from `voice.md` or the prompt; record them in `tracks/<track>/roadmap-spine.md` (overwrite if it exists, create if it does not). If unclear, ask before sequencing. Use only the CEFR scale `A0`–`C2` (absolute beginner = A0; functionally fluent = C1), measuring overall ability in the target dialect and register.

## Spine

1. Read the inputs. `roadmap-spine.md` is temporary course-shape state. Begin it with `Entry CEFR level:`, `Assumed prior knowledge:`, and `Track completion target CEFR level:` then write one line per concept family: `<family> — lessons N–M — why it sits here`. Check that every prerequisite precedes its dependents.
2. When the spine is complete, request that the user read the file and give feedback or sign off. Continue to full roadmap authoring only after full user sign-off on spine contents.

## After User Sign-off

Write entries in ascending order, two or three lessons per write, into `tracks/<track>/roadmap.md`. Use the field contract exactly.

### Field contract

Write one entry per lesson, in ascending lesson order:

`## [NN] - <concept summary> - <context>`
`Focus:` one or two sentences naming what the lesson teaches and what the student will understand or do. This is the human-readable form of `Concepts:`.
`Concepts:` comma-separated slugs in backticks, using `area/thing` with at most three parts. A concept is taught once, in the lesson that owns it. Use as many or as few as the lesson's coherent system requires.
`Deepens:` `none`, or one to four earlier lesson numbers in brackets, comma-separated. Never reference the current or a later lesson. Do not write `Uses:`.
`Vocabulary:` comma-separated words and chunks. Use plain forms; quote chunks containing commas. There is no fixed quota. Do not repeat an item as a new teaching target; deliberate reuse in examples is allowed.
`[CEFR]:` <student CEFR level entering the lesson>

### Traps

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