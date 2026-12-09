# PASS 1 — TEACHING PROSE FRAGMENT
## Job
- Write the lesson's teaching prose. Pass 2 owns media, activities, and styling; Pass 3 owns layout.

<allowed_inputs>
	<mandatory> read when starting Pass processing:
		<pedagogy>`generation/language-rules.md`</pedagogy>
		<voice>`tracks/<track>/voice.md`</voice>
 		<lesson_content>Call `node generation/roadmap-entry.mjs --pass=1` using the task's canonical track and lesson number. It returns the roadmap entry for the current lesson, and some info about what the prior lessons taught to be called back to or utilized in the current lesson if appropriate.
		<known_vocabulary>`tracks/<track>/track_ledger.json` `lessons` is the [TARGET LANGUAGE] vocabulary that the student has been taught by prior lessons.</known_vocabulary>
	</mandatory>
	<as_needed>
		This file
		Only when other files in the generation pipeline explicitly instruct a file read, it can be read 
	</as_needed>
		
	Do not read other lessons, existing lesson pages, engines, or search the repository for precedent.
</allowed_inputs>

- **The page's voice comes from the `voice.md` in the task's track folder, the roadmap entry is the concepts it must teach, the vocabulary it should teach, and a scenario that it may use to contextualize and teach them.**, A guideline is not a fourth source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.

## Fragment contract

- The lesson is an HTML fragment, not a document - Write `lesson_<NN>.pass1.wip.html` in the task's lesson folder. 

<allowed_markup>

- You may present a table, reference famous media examples that the student likely knows about, present some lyrics - which have strong relevance to the lesson- from a song, or explain relevant media and cultural connections that the student may not know about/of. 
- You may author spoken words according to (`generation/language-rules.md` [SPOKEN])
- You may author special pronunciation markup that shows reduced speech and connected speech (`generation/language-rules.md` <step_3_pronunciation>) 
- You may author headings and subheadings that the lesson wants according to (`generation/language-rules.md` <step_4_headers>)

<requires_both>
Only when:
[1.prose is not ideal for teaching a concept
<few_shot-1>
- "left of" -> never used (can be taught with a single "<-" and does not merit a grid)
- "turn left" -> never used (can be expressed with a left-turn-arrow emoji)
- "top left" -> may be used (requires two dimensions, a boundary, and 3x3 or more spatial positions to explain unambiguously)
</few_shot-1>
AND
2. The language used literally and unambiguously refers to physical/spatial concepts:
<few_shot_2>
- "get over the hurdle" -> never used (may be literal or figurative),
- "get over the fence" -> may be used (always literal in normal speech)
</few_shot_2>]
</requires_both>
- Only if both conditions of <requires_both> are met, you may present 1D or 2D physical, spatial, and positional ideas and language in a spatial grid of appropriate dimensions.

- Do not author `<html>`, `<div>`, (`<b>`, `<u>`, or `<i>`) - reserved
</allowed_markup>          
     ``
## Prose

- Follow `generation/language-rules.md` and the track voice for every sentence. Vocabulary from the prior 2 lessons is preferred in early lesson examples over current lesson vocabulary items which have not yet been taught. Using prior-lesson grammatical concepts in current-lesson examples is also encouraged where they fit naturally. Use the roadmap previous lesson focus lines to connect new material to the lessons that introduced its prerequisites.

- You may imagine questions the students would ask, propose them as though they were being asked, and give answer. You may ask rhetorical questions. 

- Do not invent awkward target-language wording to avoid a word the student has not met. 

- Give full explanations, contrasts, and examples to items whose meaning or grammar is difficult or highly reusable. Concrete objects whose meaning is clear from one gloss should be taught quickly and cheaply - a table with their translations or a quick definition in passing is sufficient.

- There is no obligation to preserve a weak draft: rewrite when that produces the better lesson.

## Handoff
When authoring is finished, use the editor (UTF-8, no BOM) to write `lesson_<NN>.pass1.words.json` beside the WIP fragment. It contains the lesson's taught vocabulary as a JSON array, for example `["word", "phrase"]`. Then mark the pass complete:
```
python generation/checks/complete_pass1.py <track> NN --words-file tracks/<track>/lessons/lesson_<NN>.pass1.words.json
```
Do not rewrite either file through a PowerShell read/modify/write loop. Pass 2 reads only the renamed file. Report the title and target concepts.