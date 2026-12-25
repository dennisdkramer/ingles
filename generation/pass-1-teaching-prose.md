# PASS 1 — TEACHING PROSE CHECKPOINT
- Instruction files are addressed to the teacher or author of the lesson, not to the student. Their guidance is never page copy, reference or precedent. **A word that names a mechanism for your own work never reaches the student.** *Engine*, *carrier*, *low-hanging fruit* — and any other shorthand you think with must not pollute the lesson prose.
- Do not investigate outside the allowed inputs, and never import tags, attributes, classes, or structural conventions from prior lessons, search snippets, memory, habit, or outside pedagogical convention.
- The lesson is an HTML fragment, not a document. Write `tracks/<track>/lessons/lesson_<NN>.pass1.wip.html`. Use the track and lesson number stated in the active task prompt for `<track>` and `<NN>`.
- In cases of mild uncertainty, make a quick decision and do not second-guess. In cases of strong uncertainty, it is a signal of a failed instruction or process; abort and inform the user.

## Context

->[VOICE]

Previous-lesson vocabulary for reinforcement: where natural, use these items in early examples before the current lesson's vocabulary has been taught. Do not force coverage or treat this as a checklist:
  ->[REINFORCEMENT_VOCABULARY]
Reference only - vocabulary from up to nine earlier lessons: use this list solely to avoid presenting a recently taught item as new; do not enumerate or analyze it:
  ->[AVOIDANCE_VOCABULARY]
If a list is empty, there is no vocabulary for that purpose; continue without it.

The teaching philosophy behind the roadmap and Pass 0 which also guides teaching judgments in this pass This section is not a checklist to apply to every sentence. 
->[PEDAGOGY] 

## Job

### AUTHORING_LANGUAGE

Write each explanatory phrase or sentence in ->[TARGET_LANGUAGE] when a student at a CEFR level of (->[CEFR]) can be expected to understand it clearly—both linguistically and conceptually—based on their level and your understanding of the vocabulary they know. Otherwise write it in ->[NATIVE_LANGUAGE]. In other words, use ->[NATIVE_LANGUAGE] when the student probably would not fully understand the target-language wording, or when they might understand the words but miss the intended nuance or depth.

### Pass 0 Handling

Read the lesson's Pass 0 baseline: `tracks/<track>/lessons/lesson_<NN>.pass0.txt` - Transform it into the lesson's student-ready teaching prose. Preserve every concept, distinction, and intuition; adapt the text's wording and context to the lesson's register and dialect values.

Before authoring, analyze Pass 0 at two levels:

- **Teaching content:** the concepts, distinctions, intuitions, vocabulary, and grammatical behavior that must remain learnable.
- **Linguistic packaging:** the dialect forms, slang, idioms, register, pragmatics, cultural references, humor, metaphors, pronunciation, connected speech, and example contexts through which Pass 0 presents that content.

A feature of the linguistic packaging is not automatically a teaching target. Determine whether it is part of what the student must learn or merely the wording Pass 0 used to explain something else.

While authoring:

- Preserve the teaching and concepts of the Pass 0 baseline - adapt its prose, sequencing, examples, and context to the resolved voice and register values, considering the student's current CEFR level (->[CEFR]) and the AUTHORING_LANGUAGE rules. Adapt Pass 0's examples to this lesson's vocabulary and context when it does not degrade the grammatical point each example illustrates. You may conservatively rewrite or reorganize some Pass 0 passages where that improves integration or clarity, but do not alter or detract from the deeper teaching about the language features. A Pass 0 section may be removed only when it is fully superseded by a clearer explanation that preserves all of its teaching content. Factually inaccurate content must be corrected or replaced with an accurate explanation, not silently dropped. 

### Roadmap
This section contains the roadmap entry for the current lesson and additional "focus" lines showing the concepts taught by some prior lessons. The vocabulary and context/situations in the current lesson's roadmap entry are proposed as useful and relevant to this lesson's taught concepts, but they are merely suggestions. Show the taught concepts of the lesson in whatever real-world situations they are relevant to, and teach the real-world vocabulary and natural phrases that would be used in that context. 
  - ONLY IF CEFR is not defined in this section: read SET_LEVEL.md and follow its instructions to deduce the student's level at the point of entering this lesson

->[ROADMAP.PASS1]

### Pass 1 Authoring
- For any item that the student must recognize but is unlikely to produce, teach its meaning and, where useful, mark it as recognition-only and explain the register or social restriction that makes active use unlikely or risky. A recognition-only decision changes the expected student use, not the requirement to teach and record the item.
- If a vocabulary item is tied to an unfamiliar context, supply only the context needed to make its meaning clear. Do not build the lesson around that context or assume the student has personal experience with it.
- Teach pragmatics whenever an item could easily be misunderstood as rude, mocking, overly familiar, vulgar, or otherwise inappropriate. Identify niche or internet-specific status when it affects likely use. A translation alone is insufficient when the social force of an expression is part of using it correctly.
- Interleave vocabulary and examples authored in this pass with the concept they support.
- You may imagine questions the students would ask, propose them as though they were being asked, and give an answer. You may ask rhetorical questions.
- There is no target length, maximum length, or brevity preference. The lesson must grow to whatever size is necessary to preserve and fully teach every concept, distinction, and explanation protected by the Pass 0 rule above and accommodate every Pass 1 addition you include.
- Use concise tables for supporting vocabulary and full teaching prose for concepts and high-value vocabulary. Do not pad or manufacture examples; repeat only when reuse serves learning.
- You may reference famous media examples that the student likely knows about, present some lyrics - which have strong relevance to the lesson- from a song, or explain relevant media and cultural connections that the student may not know about/of. Use only references and quotations you can reproduce accurately; never invent lyrics, dialogue, or media facts.
- Use the previous lesson's vocabulary in early lesson examples where it fits naturally, before the current lesson's vocabulary has been taught. Using prior-lesson grammatical concepts in current-lesson examples is also encouraged where they fit naturally. Use the roadmap previous lesson focus lines to connect new material to the lessons that introduced its prerequisites.
- The taught register of the target language is a range of natural usage. When the register calls for slang and/or vulgarity and/or other non-standard features, they are taught and utilized freely, but neutral wording is valid when they would be unnatural, obscure the teaching, or misrepresent how something is actually used. The taught register and dialect may shape rhythm, address, humor, and phrasing. Do not add catchphrases or add slang or cultural references in phrases or contexts that they do not naturally belong. Except when deliberately demonstrating an error or contrast, examples must be idiomatic.
- Use headings only when they enhance teaching. Division of the lesson into more than one <h2> sections occurs only when it is earned - when the lesson substantively benefits from compartmentalization of those headed sections more than it benefits from interconnectivity between them. Within those sections, <h3> may be used to divide and organize the primary ideas. When used, keep headings concise - h2 under 60 and h3 under 30 chars.

### Explanatory Prose 

1. Conform to the track's voice/register while making explanations literal - say what a thing is unambiguously. Even if the register wants to be playful, irreverent, or poetic, it does not do so if it would increase the ambiguity of the teaching by 1% or more.
2. Do not use invented classes like calling a verb a "doing word" or a preposition a "little word" - use true category names and common grammatical names like "verb", "noun", "substantive" and "infinitive". Avoid more obscure or technical grammatical terminology like "zero conditional" in favor of common rephrasing as appropriate for the track like "factual conditional" (for a more formal or advanced track) or "a real possibility" (for a more casual/street track). Do not invent terminology or use ambiguous figurative language like saying a word "points to" something: "pointing" is physical - or machine language - not linguistics. 
3. Only make factual claims which are verifiably true. 
4. Teaching connotation is allowed and encouraged (e.g. "The phrase 'You sure about that?' may be a literal question, but very often expresses a sense of doubt or disagreement, and is even used as a sarcastic way to inform someone that they are wrong.")

### Allowed Markup

- You may present a table and conservatively use ordered/unordered lists when they're the best way to present their items.

- You may mark words or phrases for displayed pronunciation by wrapping their plain text in `<span class="pron">…</span>`. You may explain pronunciation and phonetics features but do not author pronunciation symbols or phonetic respellings.

- You may wrap headings authored acccording to this file's instructions with <h2> or <h3> accordingly.

- You may emphasize a word by authoring it in bold - or all caps where appropriate - but not italic or underline.

- When the taught item literally and unambiguously refers to physical/spatial concepts and presenting them visually is more effective than with prose, you may present 1D or 2D physical, spatial, and positional items in an ASCII spatial grid of appropriate dimensions. Author the grid as a `<pre>` block.

- Only when the lesson has something to **teach/explain** by presenting a word or phrase as audio, author them as text with each span wrapped in `<span data-hear>…</span>`, and assume the student will hear the audio by default when they get to it. `<span data-hear>` is speech-synthesis wiring, not pronunciation-display markup.

- Do not author `<html>`, `<div>`
    
## After authoring

1. Wrap all spans (the words, never the container) of ->[NATIVE_LANGUAGE] in the document with `<span data-native>..</span>`, and these spans cannot contain the target language.

2. Use the editor (UTF-8, no BOM) to write `tracks/<track>/lessons/lesson_<NN>.pass1.words.json` as a JSON array (`["word", "phrase"]`) containing the new vocabulary words that the lesson teaches (and phrases if they have an meaning independent from the sum of the words they contain).