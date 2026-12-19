# ROADMAP-GENERATOR

## Output

Write a draft roadmap and trap map for one track:

- `tracks/<track>/roadmap-work/roadmap.md`
- `tracks/<track>/roadmap-work/l1_traps.json`

After user approval, promote them to `tracks/<track>/roadmap.md` and `tracks/<track>/l1_traps.json`. Never replace an existing roadmap without approval.

## Inputs

Read only:

- `generation/language-rules.md`
- `generation/pass-0-grammar.md`
- `generation/pass-1-teaching-prose.md`
- `tracks/<track>/voice.md`
- when the task names existing entries as exemplars, only those entries from `tracks/<track>/roadmap.md`.

Do not read other tracks, lessons, or roadmap content. Do not search the repository for precedent.

## Field contract

Write one entry per lesson, in ascending lesson order:

- `## [NN] - <concept summary> - <context>`
- `Focus:` one or two sentences naming what the lesson teaches and what the student will understand or do. This is the human-readable form of `Concepts:`.
- `Concepts:` comma-separated slugs in backticks, using `area/thing` with at most three parts. A concept is taught once, in the lesson that owns it. Use as many or as few as the lesson's coherent system requires.
- `Deepens:` `none`, or one to four earlier lesson numbers in brackets, comma-separated. Never reference the current or a later lesson. Do not write `Uses:`.
- `Vocabulary:` comma-separated words and chunks. Use plain forms; quote chunks containing commas. There is no fixed quota. Do not repeat an item as a new teaching target; deliberate reuse in examples is allowed.
- `Examples:` optional, zero to three realistic phrases in the track's voice and context. Add one only when it teaches something the prose cannot. Never pad to a quota or give every vocabulary item an example.
- `Clip:` a media brief for Pass 2, not an acquired asset: `<tag to fetch media> · <none|subs|dialog> · <primary lesson-relevant subtitle line>`. Write `Clip: —` when no clip is needed.
- `Also carries:` `—`, or cross-cutting features integrated into the lesson, such as negation, question formation, connected speech, or politeness. These are practiced here, not owned as separate concepts.

Do not write `Uses:`, `Teaches:`, exam entries, or per-lesson register fields.

## Course design

- Let the concepts determine the lesson count. Do not pad or trim the course to a round number, and do not add exams.
- Order by **utility** for the student described by `voice.md`, **distance from [NATIVE_LANGUAGE]** (transparent, partial, opaque), and **prerequisites**. Nothing appears before the pieces it is built from; teach a contrast beside the form it contrasts with.
- Teach high-utility, cleanly mapped material early. Teach high-utility material that [NATIVE_LANGUAGE] maps misleadingly as soon as its prerequisites exist. Cut low-utility material and carry its useful words into a lesson that needs them.
- Group related concepts into families when they form one system. A lesson may contain any number of concepts that belong together; do not split a system to meet a quota.
- Teach the language named by `voice.md`, not a generic substitute. Required slang, jargon, taboo language, and dialect features are taught, not deferred. Never tag a lesson with a register label; carry register through contexts, examples, and vocabulary.
- Use contexts and stakes that matter to the student persona. Carrier content must grow in length and complexity as the course advances.

### Starting point and difficulty

<!-- REVIEW INVARIANT KEY: ROADMAP_ENTRY_LEVEL / ROADMAP_PRIOR_KNOWLEDGE — resolved entry baseline referenced by topic selection and sequencing; currently persisted in roadmap-work/spine.md. -->
- Establish the track's entry level and assumed prior knowledge from the task prompt, `voice.md`, or the user. Record both in `roadmap-work/spine.md`. If they are unclear, ask before sequencing.
- Choose topics that are useful and learnable at that level. Build on what the student already knows, and do not spend lessons on material already secure unless the track explicitly remediates it.
- For a student just starting the language, prioritize high-utility, high-frequency forms and the vocabulary needed to build basic meaning. Useful categories include connectors and function words, negation and question words, quantifiers and degree words, spatial and temporal relations, pronouns and demonstratives, and high-frequency verbs. Treat these as categories, not a fixed list: omit categories the target language lacks, and prefer the forms students actually hear. In English, examples include *and, but, or, more, less*, position words, and *be, have, do, go, want, like*.
- For a student with prior knowledge, begin at the edge of their competence: the highest-utility gaps, distinctions, and contexts that the track exists to teach. Do not reteach a basic inventory unless the track calls for it.
- Spread concepts by prerequisite depth, conceptual load, and utility, not by lesson position or a fixed lessons-per-concept ratio. Revisit and integrate them in richer contexts as the course advances.

### Language systems

- Teach real, day-to-day forms first; use formal variants to map meaning or context.
- Where the target language uses auxiliaries or particles to carry tense, agreement, negation, or questions, teach the division of labor as one mechanism rather than as unrelated rules.
- Introduce verbs with their required particles or adpositions where the language has them, and contrast related pairs when the contrast prevents an error.
- Teach high-frequency function words and adpositions by meaning early, especially where one [NATIVE_LANGUAGE] form splits into several [TARGET_LANGUAGE] forms. Integrate them into routine contexts instead of parking them in one late lesson.

## Traps

Write `l1_traps.json` as part of the roadmap. Use the syllabus and linguistic intuition about [NATIVE_LANGUAGE]→[TARGET_LANGUAGE] interference to identify a focused set of high-impact, recurring traps. A full course typically has 15–30; a shorter course may have fewer.

Use this schema:

```json
[
  {
    "id": "snake_case_identifier",
    "category": "short_category_label",
    "trap": "Concise description of the interference and the correct target",
    "unlock_lesson": 4
  }
]
```

- Give every trap a unique `id`, a non-empty `category` and `trap`, and an `unlock_lesson` that exists in the roadmap.
- Set `unlock_lesson` to the first lesson in which the trap may be trained. It must not precede the lesson that teaches its prerequisites.
- Teach a trap in the entry where it belongs when that helps the student. The trap map is the source for when it may be trained; Pass 2 uses entries whose `unlock_lesson` is less than or equal to the current lesson number.

## Working files

- `roadmap-work/spine.md` is temporary course-shape state. Begin it with `Entry level:` and `Assumed prior knowledge:`, then write one line per concept family: `<family> — lessons N–M — why it sits here`. Do not ship it.
- Do not create label or item ledgers.
- Keep drafts in `roadmap-work/`. Promote only after user approval.

## Process

1. Read the inputs. Record the entry level, assumed prior knowledge, voice, register, dialect, persona, and required language that the course must teach.
2. Draft `roadmap-work/spine.md`. Place concept families, determine the lesson count, and check that every prerequisite precedes its dependents.
3. Build the concept inventory and `l1_traps.json`. Assign each concept to exactly one lesson; set each trap's `unlock_lesson` from that sequence.
4. Write entries in ascending order, two or three lessons per write, into `roadmap-work/roadmap.md`. Use the field contract exactly.
5. Run `python generation/checks/roadmap_check.py tracks/<track> --draft`. Fix every error.
6. Audit the draft manually: prerequisites, early-vocabulary utility, register fit, concept coverage, trap timing, and example quality.
7. After approval, copy the drafts to `tracks/<track>/roadmap.md` and `tracks/<track>/l1_traps.json`, then run `python generation/checks/roadmap_check.py tracks/<track>`.