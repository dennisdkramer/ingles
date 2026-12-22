# PASS 1 — TEACHING PROSE FRAGMENT

## Job
- Transform the Pass 0 draft into the lesson's student-ready teaching prose. Pass 2 owns media, activities, and styling; Pass 3 owns layout.
- Treat Pass 0 as the lesson's conceptual baseline and highest-priority teaching input. Preserve every concept, distinction, explanation, and intuition in Pass 0.

<allowed_inputs>
   <mandatory> read when starting Pass processing:
      <pass_0> The lesson's Pass 0 baseline: `tracks/<track>/lessons/lesson_<NN>.pass0.txt` for a track lesson, or `tracks/Track Templates/lessons/lesson_00_<slug>.pass0.txt` for lesson 00.</pass_0>
      <pedagogy>`generation/language-rules.md`</pedagogy>
      <voice>For a track lesson, read `tracks/<track>/voice.md`; for lesson 00, read `tracks/Track Templates/voice.md`.</voice>
      <lesson_content>For a track lesson, call `node generation/roadmap-entry.mjs "tracks/<track>" [LESSON_NUMBER] --pass=1` using the task's canonical track and lesson number. For lesson 00, do not call it—use the prompt's concepts and ignore all other references to the roadmap in this document. For a track lesson, the call returns the roadmap entry for the current lesson and some info about what the prior lessons taught to be called back to or utilized in the current lesson if appropriate.
         <roadmap_interpretation>
         - Roadmap Header and example phrases give a social context in which the lesson's concepts and vocabulary are used, and some realistic and relevant phrases heard in that context. They are strongly suggested, but not mandatory inclusions - a different context may be used (and/or the lesson may explore more than one context) if it enhances teaching.
         - Roadmap vocabulary remains a **teaching checklist**: every roadmap item must be taught and recorded. The items which are most important and relevant to developing a Pass 0 concept are high priority teaching and training targets, the ones that are most relevant to the lesson's socio-cutural context, to the overall use of the language, and to the student are medium-priority teaching and training targets, and the rest are taught/trained when they fit comfortably into the lesson, else they are taught as an auxiliary vocabulary list, which may be one table compact table containing only a translation or definition - or multiple lists in multiple tables placed accompanying the part of the lesson that they best relate to.
         - Allocate teaching depth according to conceptual importance, communicative usefulness, and the student's needs. High-value items should be taught in prose to a depth at which the student can understand their nuance- use the examples, contrasts, contextualization, and later reuse that the item needs. Once an item's meaning is clear, Pass 1 may use it again where natural, but is not required to do so.
         - **Examples are teaching tools, not a per-item entitlement.** Do not reflexively follow every vocabulary item with an example phrase - add an example when it adds teaching value (clarifying meaning, grammar, register, pronunciation, or use, or providing useful contextual practice), and place that example where it has relevance to the lesson, not reflexively after the item. Never give every item an example merely to make the treatment uniform.
         - A table may include examples when they add value, but it does not need an example column. A thin table containing only terms and translations or definitions - even a table of 20 supporting items and nothing else—is valid and complete for those items. Never pad a table with one example per row.
         - You may add useful vocabulary that is absent from the roadmap. An item counts as taught when its meaning is made clear to the student; record every taught item in the pass's words file.
         </roadmap_interpretation>
      </lesson_content>
   </mandatory>
   <as_needed>
   This file
   Only when other files in the generation pipeline explicitly instruct a file read, it can be read 
   </as_needed>
- Do not use repository search—including search_codebase, grep, Select-String, git grep, globbing, or any equivalent—to discover precedent, markup, vocabulary, checks, or requirements, either before or during the pass. Do not reuse results from an earlier search. 
- Do not open or inspect audit/check implementations to infer requirements. Run a check only when the process instructs you to.
- Never import tags, attributes, classes, or structural conventions from prior lessons, search snippets, memory, or habit, and do not investigate outside the allowed inputs.		
- Do not read other lessons, existing lesson pages, stylesheet, engines, readme files.
</allowed_inputs>


- Adapt the <pass_0> handoff text's language, sequencing, examples, and context to the track's `voice.md`, `[NEEDS]`, `[DIFFICULTY]` (language mix and depth), and the known-vocabulary/code-switching rules in `generation/language-rules.md`, but do not discard, compress, merge away, or flatten its teaching content to shorten the lesson, simplify the prose, or make room for roadmap material. A Pass 0 section may be removed only when it is fully superseded by a clearer explanation that preserves all of its teaching content. Factually inaccurate content must be corrected or replaced with an accurate explanation, not silently dropped. If its context or wording is unsuitable for the student, adapt the context or wording rather than removing the teaching content. Perform the register, dialect, and persona fit analysis below before authoring.
- Enrich the adapted prose when doing so serves a clear teaching purpose: weave in roadmap context and vocabulary, author any text as spoken audio (`generation/language-rules.md` [SPOKEN]), display phonetics and add its markup (`<step_3_pronunciation>`), teach/integrate/mention relevant cultural/song references, and rewrite any section whose wording does not serve the student while preserving its teaching content as required above. Teach the requested and/or most relevant vocabulary without allowing checklist coverage to displace, dilute, or compress Pass 0 teaching content. All enrichment is subject to the same fit analysis.
- A guideline is not a teaching source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.


## Fragment contract

- The lesson is an HTML fragment, not a document. Write `tracks/<track>/lessons/lesson_<NN>.pass1.wip.html` for a track lesson, or `tracks/Track Templates/lessons/lesson_00_<slug>.pass1.wip.html` for lesson 00.

<allowed_markup>

- You may present a table and conservatively use ordered/unordered lists when you are sure that they're the best way to present their items.

- You may author special pronunciation markup that shows reduced speech and connected speech (`generation/language-rules.md` <step_3_pronunciation>) .
- You may author (limited,literal,informative/instructional only) headings and subheadings that the lesson wants according to (`generation/language-rules.md` <step_4_headers>), and an <h1> title (author one if none has been given).
- You may emphasize a word by authoring it in bold - or all caps where appropriate - but not italic or underline.

- When the taught item literally and unambiguously refers to physical/spatial concepts and presenting them visually is more effective than with prose, you may present 1D or 2D physical, spatial, and positional items in an ASCII spatial grid of appropriate dimensions. Author the grid as a `<pre>` block.

- Do not author `<html>`, `<div>`
</allowed_markup>          


- Only when the lesson has something to **teach/explain** about the sound/pronunciation of a word or phrase, authoring them as text with each span wrapped in `<span data-hear>…</span>`, and assume the student will hear the audio by default when they get to it.


## Prose

- Vocabulary from the prior 2 lessons is high-value for integration in early lesson examples over current lesson vocabulary items which have not yet been taught. Using prior-lesson grammatical concepts in current-lesson examples is also encouraged where they fit naturally. Use the roadmap previous lesson focus lines to connect new material to the lessons that introduced its prerequisites.
- There is no obligation to preserve weak prose: rewrite it when that produces the better lesson. This permits changes to expression, sequencing, and organization; it does not permit the silent removal of teaching content protected by the Pass 0 rule above. When any Pass 0 explanation is reordered, merged, or recontextualized, every concept and distinction it taught must remain fully learnable in the result.
When explaining and/or describing a thing, prose of the lesson:
1. Conforms to the track's voice/register, and its explanations are literal - it says what a thing is unambiguously, even if the register wants to be playful, irreverent, or poetic, it does not do so if it would increase the ambiguity of the teaching by 1% or more.
2. Does not use invented classes like calling a verb a "doing word" or a preposition a "little word" - it uses true class and common grammatical names (in the student's native language, or in the target language after teaching the word meanings) like "verb", "noun", "substantive" and "infinitive" but avoids more obscure or technical grammatical terminology like "zero conditional" in favor of a more common rephrasing as appropriate for the track like "conditional truth" or "factual conditional" (for a more formal or advanced track) or "real 'if' statement" (for a more casual/street track). Don't waste time overthinking it - the important thing is not to invent terminology or use ambiguous figurative language like saying a word "points to" something: "pointing" is physical - or machine language - not linguistics. If a phrase sounds unnatural in simple [TARGET LANGUAGE], write that specific clause in natural [NATIVE LANGUAGE] instead.
3. Only makes factual claims which are verifiably true; claims about intuition and connotation are allowed and encouraged (e.g. "The phrase 'You sure about that?' may be a literal question, but very often expresses a sense of doubt or disagreement, and is even used as a sarcastic way to inform someone that they are wrong.")
   - **Source fitness:** When research informs a lesson, use sources appropriate to the track’s language variety and register. Do not use a source about another variety, or a purely prescriptive entry, as evidence of colloquial usage. Distinguish descriptive usage from prescriptive spelling. Verify colloquial meaning and register with variety-appropriate dictionaries, corpora, or native usage; if sources conflict or do not cover the target variety, avoid presenting the claim as settled. This rule does not expand the pass’s allowed inputs.

- You may imagine questions the students would ask, propose them as though they were being asked, and give answer. You may ask rhetorical questions.
- Name grammatical categories (parts of speech, etc.) with the ordinary (not pedagogical parlance) terms that a native speaker would use; never invent a label/mechanism or their names.


## Teaching scope and length

- There is no target length, maximum length, or brevity preference. The lesson must grow to whatever size is necessary to preserve and fully teach every concept, distinction, and explanation protected by the Pass 0 rule above, teach the complete roadmap vocabulary checklist, and accommodate every Pass 1 addition you include.
- Never omit roadmap vocabulary or compress Pass 0 teaching content to control lesson length. Use concise tables for supporting vocabulary and full teaching prose for concepts and high-value vocabulary. Do not pad or manufacture examples; repeat only when reuse serves learning.
- You may reference famous media examples that the student likely knows about, present some lyrics - which have strong relevance to the lesson- from a song, or explain relevant media and cultural connections that the student may not know about/of. Use only references and quotations you can reproduce accurately; never invent lyrics, dialogue, or media facts.

### [AUTHORING_LANGUAGE]

Write each explanatory phrase or sentence in `[TARGET_LANGUAGE]` when a student at `[LEVEL]` can be expected to understand it clearly—both linguistically and conceptually—based on their level and a general inference from their recently learned vocabulary. Otherwise write it in `[NATIVE_LANGUAGE]`.

Use `[NATIVE_LANGUAGE]` when the student probably would not fully understand the target-language wording, or when they might understand the words but would miss the intended nuance or depth.


## Register, dialect, and persona fit

Before authoring, analyze Pass 0 at two levels:

- **Teaching content:** the concepts, distinctions, intuitions, vocabulary, and grammatical behavior that must remain learnable.
- **Linguistic packaging:** the dialect forms, slang, idioms, register, pragmatics, cultural references, humor, metaphors, pronunciation, connected speech, and example contexts (or lack thereof, when those elements should be there according to the information in -><voice>) through which Pass 0 presents that content.

A feature of the linguistic packaging is not automatically a teaching target. Determine whether it is part of what the student must learn or merely the wording Pass 0 used to explain something else.

<!-- REVIEW INVARIANT KEY: FIT_MAP — structured internal fit map (one row per Pass 0 section/item: teaching function, track/persona fit, decision, where addressed); written once before authoring and referenced by the final audit. -->
Make a brief internal fit map before writing the lesson; do not add it to the student-facing fragment. Cover every Pass 0 section and every vocabulary item. Items may be clustered only when they present the same register, pragmatics, or context issue and the same decision applies to all of them:

| Pass 0 feature | Teaching function | Track/persona fit | Decision | Where addressed |
|---|---|---|---|---|

For each entry, determine:

1. What does this feature teach or accomplish?
2. Is it itself a target for the student, or only Pass 0's packaging?
3. Is it natural in the track's target dialect and register? Consider current usage, region, age or group associations, formality, vulgarity, mocking force, whether it is primarily spoken, written, or internet-specific, and other relevant features.
4. For a target vocabulary item, should the student actively use it or only recognize it? For a packaging feature, should it be preserved, adapted, or replaced while preserving the underlying concept?
5. Can the student understand the example context without unstated assumptions about money, technology, life experience, or cultural knowledge?

Apply these decisions while authoring:

- Preserve the teaching content when its original packaging is unsuitable. Replace the wording, analogy, or context with a natural track-appropriate equivalent; do not discard the concept merely because Pass 0 expressed it through an unfamiliar situation.
- A packaging feature may be adapted or replaced. A target vocabulary item may not be replaced or omitted merely because the student is unlikely to use it. Teach its meaning and, where useful, mark it as recognition-only and explain the register or social restriction that makes active use unlikely or risky. A recognition-only decision changes the expected student use, not the requirement to teach and record the item.
- If a vocabulary item is tied to an unfamiliar context, supply only the context needed to make its meaning clear. Do not build the lesson around that context or assume the student has personal experience with it.
- Teach pragmatics whenever an item could easily be misunderstood as rude, mocking, overly familiar, vulgar, or otherwise inappropriate. Identify niche or internet-specific status when it affects likely use. A translation alone is insufficient when the social force of an expression is part of using it correctly.
- The student persona shapes context, likely use, and teaching priorities; it does not lower conceptual rigor unless doing so is an explicit limitation or requirement based on [STUDENT_NEEDS]. Do not infantilize the student, stereotype them, or assume they cannot understand something outside their immediate experience.
- The track register is a range of natural usage, not a requirement to maximize slang. When the register calls for slang and/or vulgarity and/or other non-standard features, they are taught and utilized freely, but neutral wording is valid when they would be unnatural, obscure the teaching, or misrepresent how something is actually used.
- Voice may shape rhythm, address, humor, and phrasing, but never at the expense of literal, unambiguous teaching. Do not add catchphrases, slang, or cultural references in phrases or contexts that they do not naturally belong. Except when deliberately demonstrating an error, examples must be idiomatic in the register/dialect of their language, apart from deliberate, clearly marked illustrative/teaching use like displaying a common error or making a contrast. Do not mechanically translate Pass 0's wording into either language.

Before handoff, audit the finished lesson:

- Every Pass 0 section has been consciously preserved or adapted; none has been accidentally flattened or lost.
- Every taught item has an intended active-use or recognition-only status in the fit map, and any register restriction needed to prevent misuse is addressed in the lesson.
- The examples and contexts do not assume unstated access, experience, or cultural knowledge on the student's part.
- The lesson's voice comes from natural wording and teaching choices, not decorative slang.
- Adapting the register has not changed the linguistic facts, weakened a distinction, or made an expression sound more general, polite, current, or appropriate than it really is.

## Handoff
When authoring is finished, use the editor (UTF-8, no BOM) to write the words file beside the WIP fragment: `tracks/<track>/lessons/lesson_<NN>.pass1.words.json` for a track lesson, or `tracks/Track Templates/lessons/lesson_00_<slug>.pass1.words.json` for lesson 00. It contains the lesson's taught vocabulary as a JSON array, for example `["word", "phrase"]`. Then mark the pass complete:
- Track lesson: `python generation/checks/complete_pass1.py "<track>" NN --words-file "tracks/<track>/lessons/lesson_<NN>.pass1.words.json"`
- Lesson 00: `python generation/checks/complete_pass1.py "tracks/Track Templates" 0 --words-file "tracks/Track Templates/lessons/lesson_00_<slug>.pass1.words.json"`
Do not rewrite the WIP or words files through a PowerShell read/modify/write loop. Pass 2 reads only the renamed file. Report the title and target concepts.

<step_2_native>All spans of [NATIVE_LANGUAGE] in the document are wrapped in `<span data-native>..</span>` and these spans cannot contain [TARGET LANGUAGE] - wrap the word(s), never the container;</step_2_native>

<step_4_headers>
Lesson organization, separation, and headings follow the teaching. Headings that the teaching synthesis authors may be marked up:

   <sections>The highest-level taught concept(s) of the lesson - `<h2>` a concise heading of 10 words or less
      <quantity>
      1. The starting point is one section teaching all the lesson contents in an integrated and connected way;
      2. Additional division is used when it is earned - when the lesson substantively benefits from compartmentalization more than it benefits from interconnectivity at the appropriate scope;
      </quantity>
   </sections>

   <blocks>Organizational or pedagogical groupings as helpful, - `<h3>` a concise heading of 25 characters or less
      <quantity>
      1. There is no minimum or maximum, every lesson will group and organize its teaching differently - the default is a couple per section
      </quantity>
   </blocks>
</step_4_headers>