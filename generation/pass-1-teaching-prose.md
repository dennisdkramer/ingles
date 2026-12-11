# PASS 1 — TEACHING PROSE FRAGMENT

## Job
- Transform the Pass 0 draft into the lesson's student-ready teaching prose. Pass 2 owns media, activities, and styling; Pass 3 owns layout.
- Treat Pass 0 as the lesson's conceptual baseline and highest-priority teaching input. Preserve every concept, distinction, explanation, and intuition in Pass 0. Adapt its language, sequencing, examples, and context to the track's `voice.md`, `[NEEDS]`, `[DIFFICULTY]` (language mix and depth), and the known-vocabulary/code-switching rules in `generation/language-rules.md`, but do not discard, compress, merge away, or flatten its teaching content to shorten the lesson, simplify the prose, or make room for roadmap material. A Pass 0 section may be removed only when it is factually inaccurate or fully superseded by a clearer explanation that preserves all of its teaching content. If its context or wording is unsuitable for the student, adapt the context or wording rather than removing the teaching content. Perform the register, dialect, and persona fit analysis below before authoring.
- Enrich the adapted prose when doing so serves a clear teaching purpose: weave in roadmap context and vocabulary, add spoken audio targets (`[SPOKEN]`), phonetic markup (`<step_3_pronunciation>`), or relevant cultural/song references, and rewrite any section whose wording does not serve the student while preserving its teaching content as required above. Teach the roadmap vocabulary without allowing checklist coverage to displace, dilute, or compress Pass 0 teaching content. All enrichment is subject to the same fit analysis.
- A guideline is not a teaching source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.

<allowed_inputs>
   <mandatory> read when starting Pass processing:
      <pass_0> The lesson's Pass 0 baseline: `tracks/<track>/lessons/lesson_<NN>.pass0.txt` for a normal lesson, or `tracks/Track Templates/lessons/lesson_00_<slug>.pass0.txt` for a novel lesson.</pass_0>
      <pedagogy>`generation/language-rules.md`</pedagogy>
      <voice>For a normal lesson, read `tracks/<track>/voice.md`; for a novel lesson 00, read `tracks/Track Templates/voice.md`.</voice>
      <lesson_content>For a normal lesson, call `node generation/roadmap-entry.mjs "tracks/<track>" [LESSON_NUMBER] --pass=1` using the task's canonical track and lesson number. For a novel lesson 00, do not call it—use the prompt's concepts. For a normal lesson, the call returns the roadmap entry for the current lesson and some info about what the prior lessons taught to be called back to or utilized in the current lesson if appropriate.
         <roadmap_interpretation>
         - Roadmap Header and example phrases give a social context in which the lesson's concepts and vocabulary are used, and some realistic and relevant phrases heard in that context. They are strongly suggested, but not mandatory inclusions - a different context may be used (and the lesson may explore more than one context) if it enhances teaching.
         - Roadmap vocabulary remains a **teaching checklist**: every roadmap item must be taught and recorded, even when it does not directly develop a Pass 0 concept. It is not, however, a prose, example, reuse, or activity quota. Do not omit an item merely because it contributes little to the lesson's broader concepts; teach it concisely instead.
         - Allocate teaching depth according to conceptual importance, communicative usefulness, and the student's needs. High-value vocabulary that carries the lesson's concepts must be taught in prose and illustrated beyond a definition-only table entry, using the examples, contrasts, contextualization, and later reuse that the item needs. Supporting vocabulary may be taught in a compact table containing only a translation or definition. Once an item's meaning is clear, Pass 1 may use it again where natural but is not required to do so. Pass 2 may draw on the full taught vocabulary for activities.
         - **Examples are teaching tools, not a per-item entitlement.** Do not reflexively follow every vocabulary item with an example phrase, especially immediately after introducing it. Add an example when it adds teaching value: clarifying meaning, grammar, register, pronunciation, or use, or providing useful contextual practice. Never give every item an example merely to make the treatment uniform.
         - A table may include examples when they add value, but it does not need an example column. A thin table containing only terms and translations or definitions—including a table of 20 supporting items and nothing else—is valid and complete for those items. Never pad a table with one example per row.
         - You may add useful vocabulary that is absent from the roadmap. An item counts as taught when its meaning is made clear to the student; record every taught item in the pass's words file.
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

## Fragment contract

- The lesson is an HTML fragment, not a document - Write `lesson_<NN>.pass1.wip.html` in the task's lesson folder. 

<allowed_markup>
- You may add a title and (limited,literal,informative/instructional only) headings if they enhance the teaching.
- You may present a table, reference famous media examples that the student likely knows about, present some lyrics - which have strong relevance to the lesson- from a song, or explain relevant media and cultural connections that the student may not know about/of. 
- You may author spoken words according to (`generation/language-rules.md` [SPOKEN])
- You may author special pronunciation markup that shows reduced speech and connected speech (`generation/language-rules.md` <step_3_pronunciation>) 
- You may author headings and subheadings that the lesson wants according to (`generation/language-rules.md` <step_4_headers>)

<requires_both>
Only when:
1.prose is not ideal for teaching a concept
<few_shot-1>
- "left of" -> never used (can be taught with a single "<-" and does not merit a grid)
- "turn left" -> never used (can be expressed with a left-turn-arrow emoji)
- "top left" -> may be used (requires two dimensions, a boundary, and 3x3 or more spatial positions to explain unambiguously)
</few_shot-1>
AND
2. The taught item literally and unambiguously refers to physical/spatial concepts:
<few_shot_2>
- "get over the hurdle" -> never used (may be literal or figurative),
- "get over the fence" -> may be used (always literal in normal speech)
</few_shot_2>]
</requires_both>

- Only when **both conditions of <requires_both> are met**, you may present 1D or 2D physical, spatial, and positional ideas and language in a spatial grid of appropriate dimensions.

- Do not author `<html>`, `<div>`, (`<b>`, `<u>`, or `<i>`) - reserved
</allowed_markup>          
     ``
## Prose

- Follow `generation/language-rules.md` and the track voice for every sentence. Vocabulary from the prior 2 lessons is preferred in early lesson examples over current lesson vocabulary items which have not yet been taught. Using prior-lesson grammatical concepts in current-lesson examples is also encouraged where they fit naturally. Use the roadmap previous lesson focus lines to connect new material to the lessons that introduced its prerequisites.

- There is no obligation to preserve weak prose: rewrite it when that produces the better lesson. This permits changes to expression, sequencing, and organization; it does not permit the silent removal of teaching content protected by the Pass 0 rule above. When any Pass 0 explanation is reordered, merged, or recontextualized, every concept and distinction it taught must remain fully learnable in the result.

## Teaching scope and length

- There is no target length, maximum length, or brevity preference. The lesson must grow to whatever size is necessary to preserve and fully teach every concept, distinction, and explanation protected by the Pass 0 rule above, teach the complete roadmap vocabulary checklist, and accommodate every Pass 1 addition you include.
- Never omit roadmap vocabulary or compress Pass 0 teaching content to control lesson length. Use concise tables for supporting vocabulary and full teaching prose for concepts and high-value vocabulary. Do not pad or manufacture examples; repeat only when reuse serves learning.

## Register, dialect, and persona fit

Before authoring, analyze Pass 0 at two levels:

- **Teaching content:** the concepts, distinctions, intuitions, vocabulary, and grammatical behavior that must remain learnable.
- **Linguistic packaging:** the dialect forms, slang, idioms, register, pragmatics, cultural references, humor, metaphors, pronunciation, connected speech, and example contexts through which Pass 0 presents that content.

A feature of the linguistic packaging is not automatically a teaching target. Determine whether it is part of what the student must learn or merely the wording Pass 0 used to explain something else.

Make a brief internal fit map before writing the lesson; do not add it to the student-facing fragment. Cover every Pass 0 section and every vocabulary item. Items may be clustered only when they present the same register, pragmatics, or context issue and the same decision applies to all of them:

| Pass 0 feature | Teaching function | Track/persona fit | Decision | Where addressed |
|---|---|---|---|---|

For each entry, determine:

1. What does this feature teach or accomplish?
2. Is it itself a target for the student, or only Pass 0's packaging?
3. Is it natural in the track's target dialect and register? Consider currency, region, age or group associations, formality, vulgarity, mocking force, and whether it is primarily spoken, written, or internet-specific.
4. For a target vocabulary item, should the student actively use it or only recognize it? For a packaging feature, should it be preserved, adapted, or replaced while preserving the underlying concept?
5. Can the student understand the example context without unstated money, technology, life experience, or cultural knowledge?

Apply these decisions while authoring:

- Preserve the teaching content when its original packaging is unsuitable. Replace the wording, analogy, or context with a natural track-appropriate equivalent; do not discard the concept merely because Pass 0 expressed it through an unfamiliar situation.
- A packaging feature may be adapted or replaced. A target vocabulary item may not be replaced or omitted merely because the student is unlikely to use it. Teach its meaning and, where useful, mark it as recognition-only and explain the register or social restriction that makes active use unlikely or risky. A recognition-only decision changes the expected student use, not the requirement to teach and record the item.
- If a vocabulary item is tied to an unfamiliar context, supply only the context needed to make its meaning clear. Do not build the lesson around that context or assume the student has personal experience with it.
- Teach pragmatics whenever an item could easily be misunderstood as rude, mocking, overly familiar, vulgar, or otherwise inappropriate. Identify niche or internet-specific status when it affects likely use. A translation alone is insufficient when the social force of an expression is part of using it correctly.
- The student persona shapes context, likely use, and teaching priorities; it does not lower conceptual rigor. Do not infantilize the student, stereotype them, or assume they cannot understand something outside their immediate experience.
- The track register is a range of natural usage, not a requirement to maximize slang. Neutral wording is valid when slang would be unnatural, obscure the teaching, or misrepresent how the expression is actually used.
- Voice may shape rhythm, address, humor, and phrasing, but never at the expense of literal, unambiguous teaching. Do not add catchphrases, slang, or cultural references merely to signal that the lesson belongs to the track.
- Except when deliberately demonstrating an error, target-language examples must be idiomatic in the track's target dialect. Native-language prose must be idiomatic in the track's native register, apart from deliberate, clearly marked contrasts. Do not mechanically translate Pass 0's wording into either language.

Before handoff, audit the finished lesson:

- Every Pass 0 section has been consciously preserved or adapted; none has been accidentally flattened or lost.
- Every taught item has an intended active-use or recognition-only status in the fit map, and any register restriction needed to prevent misuse is addressed in the lesson.
- The examples and contexts do not assume unstated access, experience, or cultural knowledge on the student's part.
- The lesson's voice comes from natural wording and teaching choices, not decorative slang.
- Adapting the register has not changed the linguistic facts, weakened a distinction, or made an expression sound more general, polite, current, or appropriate than it really is.

## Handoff
When authoring is finished, use the editor (UTF-8, no BOM) to write the words file beside the WIP fragment: `tracks/<track>/lessons/lesson_<NN>.pass1.words.json` for a normal lesson, or `tracks/Track Templates/lessons/lesson_00_<slug>.pass1.words.json` for a novel lesson. It contains the lesson's taught vocabulary as a JSON array, for example `["word", "phrase"]`. Then mark the pass complete:
- Normal lesson: `python generation/checks/complete_pass1.py "<track>" NN --words-file "tracks/<track>/lessons/lesson_<NN>.pass1.words.json"`
- Novel lesson 00: `python generation/checks/complete_pass1.py "tracks/Track Templates" 0 --words-file "tracks/Track Templates/lessons/lesson_00_<slug>.pass1.words.json"`
Do not rewrite either file through a PowerShell read/modify/write loop. Pass 2 reads only the renamed file. Report the title and target concepts.