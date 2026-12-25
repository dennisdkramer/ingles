# ROADMAP-GENERATOR

## Course design
- Author a curriculum for a **targeted and unique language course** (here called a 'track' because one learner may choose from multiple parallel courses)


## [INCLUSION] and Order of Contents and Concepts: 

**[Importance]**: 
  - How much is a thing needed to communicate (in this track's register/dialect) in the situations and contexts which are important in that person's life.
  - How much a thing multiplies what the student can say.
**[Difficulty] for a speaker of ->[NATIVE_LANGUAGE]** - Where the item sits on the axes/spectra of (distance X complexity): 
  - Distance (close -> far): Maps onto their native language -> easy -> looks familiar but behaves differently or vice versa -> no mapping at all, a foreign idea to the student
  - Complexity (easy -> hard): Simple to explain, to understand, and to produce -> The student is expected to struggle to understand the concept and/or its use 

- This is an abstract weighting system, do not compare, score, or categorize each item - use your intuition. The most important items for the student's progression must be prioritized in the order regardless of difficulty. 
- Difficulty is a tiebreaker in ordering individual items in the Spine - when the track needs to choose the order of two items of equivalent importance, it puts the item with lower Difficulty first. 
- The combined Difficulty of the items in a lesson is a measure of the cognitive load the lesson is expected to represent for the student.


## Spine

1. Authoring into `tracks/<track>/roadmap-spine.md`, make a list of broad grammatical concepts and language features that the student needs to learn from this track/curriculum ordered by importance as described above.
2. Rigorously deduplicate - items which overlap conceptually get merged into the position of the earliest among them.
3. Group nearby items which can be beneficial or efficient to be learned together into the same lesson.
4. Assess (intuitively and relatively) the Difficulty of the list's lessons at this point:
  - First, lessons which you assess as having a total difficulty that is likely to overload or confuse the student - assessed abstractly and intuitively - may have some of their contents migrated into a nearby & concept-relevant lesson when one exists and would have an acceptable total difficulty after receiving the items. If no such lesson exists to migrate the excessive lesson's items into, divide it into two conceptually coherent standalone lessons.
  - Next, for any lessons which you assess as having too little difficulty/content to be an independent lesson, make a quick intuitive decision to merge them with another nearby, relevant, low-difficulty/content-light lesson, or expand the lesson by adding content which is appropriate and relevant but was omitted by the authoring process until this point.
5. When this difficulty rebalancing is complete, the spine is ready - request that the user read the file and give feedback or sign off. Continue to full roadmap authoring only after full user sign-off on spine contents.

## After User Sign-off

Using the field contract below, write the entries in ascending order into `tracks/<track>/roadmap.md` in sequential steps:

1. <fields>For each lesson, author its number [NN], and a [[Main Topic]] which tersely summarizes what the lesson teaches. Author its Focus and Concepts lines based on the concepts youve chosen for it to hold.</fields>

2. <vocabulary_list>Choosing based on ->[INCLUSION] principles, begin authoring the core vocabulary items that the student needs to understand and/or produce. Append these items to roadmap-spine.md in groups of 10 per line, and number those lines sequentially starting with `"1": `. There is no minimum total vocabulary count for the list, but the number of lines/groups may not exceed the number of lessons.</vocabulary_list>

3. <place_vocabulary>Begin placing items into the Vocabulary lines of the lesson (closest in number to the vocabular item's line number) whose concepts are compatible with those items. If the track starts from A0, prioritize the necessary linguistic and phrase-building elements and put those items in priority order into the earliest lesson possible whose lesson concept and the item are compatible (eg. usable in the same phrase). No single lesson's vocabulary line may contain more than 14 items. </place_vocabulary>

4. <context>Fill in the `<Suggested Context/Situation>` placeholder of each lesson with a suggested social context where the lesson's taught concepts and vocabulary would be naturally used.</context> 

5. <level>Label each entry with a CEFR level along a gradient. This is not a measure of the lesson's content, it is a rough estimate of the level which a student will have achieved at that point in the curriculum. A student with no knowledge of the target language starts at A0. When they can understand and produce a few basic phrases, they are at A1. The levels are assessed relative to the target register and dialect, NOT the standard items owned by each CEFR level. A student at A2 can communicate simple ideas and descriptions. At B1 a student can describe experiences and familiar situations, and understand the main points of a conversation in regular situations. At B2 they can understand more complex topics and produce detailed phrases on a wide range of subjects. At C1 they can express themselves spontaneously and use language flexibly.</level>

### Field contract

Write one entry per lesson, in ascending lesson order:

`## [NN] - [[Main Topic]] - [[Suggested Context/Situation]]`
`Focus:` one or two sentences naming what the lesson teaches and what the student will understand or do. This is the human-readable form of `Concepts:`.
`Concepts:` comma-separated slugs in backticks, using `area/thing` with at most three parts. A concept is taught once, in the lesson that owns it. Use as many or as few as the lesson's coherent system requires.
`Vocabulary:` comma-separated words and chunks. Use plain forms; quote chunks containing commas. 
`[CEFR]:` [[level]]

### Traps

- Make a list of the most common L1 traps which commonly cause difficulty for a speaker of ->[NATIVE_LANGUAGE] who is learning ->[TARGET_LANGUAGE]. Author it using this schema into `l1_traps.json` beside the roadmap file:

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

- Set each trap's `unlock_lesson` to the lesson number (of the final approved sequence) which first teaches the correct use of the item referenced by the trap
- Give every trap a unique `id`, a non-empty `category` and `trap`.

## Output

- `tracks/<track>/roadmap.md`
- `tracks/<track>/l1_traps.json`