# INTERACTIVE BLOCKS

Do NOT write raw game DOM, audio players, or SVG code. Output clean semantic HTML for the teaching and the training, and a directive comment only for the three things pass 2 inserts from somewhere else.

**Only three things are directives.** A `*_HERE` marker is a position, not a payload: it tells pass 2 where an element goes relative to the prose around it, and nothing more. The three are the **map** (`MAP_HERE`, a drawing copied verbatim), the **song** (`MUSIC_HERE`) and the **clip** (`CLIP_HERE`) — each is an asset pass 2 fetches and inserts, so each needs a marker. What any of them teaches is written into the lesson itself — introduced, used, worked on, returned to — never packed into the marker as a couple of examples. An element the lesson does not build on is decoration, whatever the marker says.

**Everything else is written as a block.** A training activity, a quiz and a dialog are content: their markup is written into the page here, like a paragraph or a chart, and pass 2 builds the containers around them. `node qa/spec.mjs` prints that markup — read it before writing an activity.

## Pacing Rules
- **Explanations:** Write complete, thorough prose (`<p>`, `<h2>`, `<h3>`, `<ul>`) first. Do not truncate an explanation if a concept needs half a page to make the underlying pattern click.
- **Training:** as appropriate, and as much as the content needs for the student to have learned it and be able to use it. **Where it goes is the decision**: gathered after the teaching it belongs to — under the section's last paragraph, or at the lesson's end — and never planted inside the explanation of an idea. There is no activity per section, and no section owes one.
- **No game directive.** A game is a skin over an activity, never a type of its own: choose the activity, and the renderer reskins it where a game is materially better.

## Activity Blocks

- **Write the block yourself, and copy its markup from `node qa/spec.mjs`.** The spec prints the shared rules every control obeys, then one box per activity type. Copy each block as it stands — its attributes, its names, its keys — and never re-invent one from memory.
- **A block is content, its cells are not.** The `.block`, its `<h3>` and its items are yours. The rows and cells around the block belong to pass 2, which builds the layout; leave no `.rows` and no wrapper `<div>` of your own.
- **One block, one type.** A block holds one activity — the same kind of item throughout, numbered from `1.` — and a further activity is a second block.

| type | what the student does |
|---|---|
| `fill` | types the exact form into the sentence that needs it |
| `mc` | chooses the one right answer among the wrong ones: a word, a form, a meaning or a fact |
| `matching` | pairs each item with its meaning from one shared pool |
| `chunks` | rebuilds a sentence from its pieces, word order under pressure |
| `correction` | finds the one word that is wrong and writes the sentence again |
| `translation` | the Portuguese into the English the lesson taught, or the English back into Portuguese |
| `dictation` | hears a sentence once and writes it down |
| `dialoggap` | fills the turns of a conversation the section taught |
| `flip` | recalls single words and short phrases, one prompt at a time |

- **Every item carries its answer**, and the answer is a key, never prose the page guesses: a gap holds `data-answer` (with `|` between accepted forms, `--gap-w` at 1.3× the longest), a radio or checkbox group holds `data-a` on its `.qitem` naming the right input's `value`, a written field holds the `data-answer` on the `.write`. Every item is numbered with a `.qnum`.
- **An item never uses vocabulary the lesson has not taught.**
- **A question is never copied from the lesson.** If the student can read the sentence he has to complete, the item tests copying, not the form — the same goes for a dialog printed above its own gapped copy. An item may reuse a word or a form; it may not reuse a sentence the page has already printed, unless finding that sentence is the exercise.
- **A sound is shown with a `PRONPARSE.md` key, or it is not shown at all.** Paste the key as it comes — its `·` breaks, its greyed letters, its capital substitutions — nothing added, nothing trimmed, nothing re-typed by eye. **A Portuguese respelling is banned outright**: never write the sound in Portuguese letters (`"shan"`, `ék-shan`, `fêi-mâs`, `ví-di-ou`), not for a word, not for a suffix, not for a single sound. Portuguese letters cannot transcribe English — the vowels have no letters, and every spelling reads differently in each region — so a respelling is a claim the page cannot keep, while a key is the word's own letters with what is dropped marked. Where the lesson wants the student to notice a pattern (`-tion` sounds like the `x` of *xícara*), say that in prose and key one real word as the example; the notation never invents a key for a spelling fragment. Nothing requires a key where the lesson does not need one.

### Dialog — one presentation style, and the training built from it
- **What it is for:** to present something in the context of a realistic conversation, for the student and the teacher to read out loud together. It is **one presentation style among many** — a paragraph, a chart, a set of examples and a clip present the same content — and it is used when the exchange shows what a single sentence cannot: turn-taking, register, what an answer implies, how the form shifts inside a conversation.
- **It is integrated, not dropped in.** The lesson reaches the conversation on purpose: a paragraph sets up what to read for, the student and the teacher read it out loud, the prose then works on its lines, and the activity — if the lesson wants one — sends the student back into it. A conversation the lesson does not use is a decoration with two speakers.
- **Nothing is owed and nothing is counted.** No lesson owes a dialog, there is no number of dialogs a lesson holds, and a lesson without one is missing nothing. Never write a dialog to satisfy a format.
- **As a presentation it is written here, as a block:** the turn list from `node qa/spec.mjs` (`#dialog`), one line per turn, the speaker named on every line, each line on its speaker's side.
- **As training it is a `dialoggap` block** (`#dialoggap`): the same turns with each place the student must produce marked as a keyed gap and numbered like every other item.
- Printing the presentation and then a gapped copy of it leaves every answer on the screen the student is answering on. Reusing one conversation as both the presentation and the later test is a rare choice for the owner to make, never one the author takes on its own.

## Directives — the three elements pass 2 inserts

### 1. Music Clip Hook (when a song carries the sound of the rule)
- **Recommended, never required.** A song is one more way to present a sound at speed, used only where it is genuinely useful and well integrated: the line says the rule better than the lesson's own prose could, and the lesson works on that line. A lesson with no song is missing nothing, and a song bolted on to satisfy a format teaches the student to skip it.
- **Song Selection:** Pick a **real, recognizable song** that genuinely contains the exact grammar rule, contraction, or connected-speech reduction being taught, matching the track's register (`kids` = clean pop/viral/gaming hits; `business` = mainstream rock/metal/pop; `adult` = rap, hip-hop, R&B, rock, or unfiltered street tracks).
- **Pedagogical Integration:** Tie the song directly into the lesson's teaching prose—introduce why the line is a great example of the rule, show how the singer actually pronounces/reduces the words at speed (run that lyric through `PRONPARSE.md` and paste its answer), and place the `MUSIC_HERE` directive right where the clip should play.
- **Once the lesson uses a song, its block always ships.** With no usable recording, the block still ships: the figure with the player swapped for a link that carries the line's start time, the lyrics written out with no `data-t`, and the credit line saying where the song came from. Never invent a recording.

```html
<!-- MUSIC_HERE:
SONG: Exact Song Title
ARTIST: Exact Artist Name
TARGET_LYRICS: Exact 1-2 lyric lines containing the target grammar/reduction
PRONPARSE_BREAKDOWN: Run the reduced/linked words of TARGET_LYRICS through PRONPARSE.md and paste its answer
EXPLANATION: One tight paragraph explaining the words, reductions, and rhythm in that specific lyric—never mention the UI player
-->
```

### 2. Video Clip Hook (the track's own show, and the exchange that proves the point)
- **Recommended, never required.** The roadmap's `Clip:` line is a suggestion: it gives the file, the form, the exchange and the point that exchange proves, and `qa/clip.mjs` has already cut and measured that window. Use it where it proves what the lesson is teaching and the lesson then works on those lines — and let the lesson present the point without it where that reads better. A lesson with no clip is missing nothing: a clip the teaching does not use is a decoration, and one padded around to hold it teaches the student to skip it.
- **When the lesson uses the clip, it is that one.** Do not search for another one, do not cut anything, and do not offer a different scene.
- **The words are the clip's, never yours.** `data/clips.json` holds the timed lines of that clip. Quote the proved line exactly as the clip's own transcript has it, and take its neighbours from the same list — a line the clip does not say is a line the student will not hear.
- **The clip is an element of the lesson, not a container for vocabulary and not a passing mention.** The lesson says something *about* those lines: what the exchange shows happening, which form carried the meaning and what the other form would have claimed, what the other person's answer implies, what the speaker would have said if the point had not held. A clip the page introduces and then never returns to is a decoration with a video in it.
- **The vocabulary it brings is taught like any other vocabulary.** The words the clip uses are on the lesson's `Vocabulary:` line; they are introduced, used and practised where the lesson puts them, in the chart or the paragraph that makes the set worth learning.
- **Write the lesson around the clip in the form the roadmap's line names.**
  - `subs` — the words arrive as timed subtitles over the picture: the student reads the line as it is said. The teaching text names what to listen for in it.
  - `dialog` — the turns are written as the exchange, each line with its speaker, and the lesson then works on it: who said what, which form carried the meaning, what the answer implies.
  - `none` — no words are printed. The lesson supplies them itself: it asks the student to catch them first and then decodes the line, or it asks what was said and the answer is in the lesson. Hiding the words is a teaching decision — in the introductory lessons they are always printed, because a student with no English cannot decode a line they have never seen.
- Place the directive where the clip belongs, between the paragraph that sets it up and whatever the lesson does with it:
```html
<!-- CLIP_HERE:
SLUG: always-sunny/why-dont-you-stand-there
TARGET_LINE: the exact line, quoted as the clip's transcript has it
POINT: the one thing in that exchange this lesson is teaching
FORM: subs | dialog | none
-->
```

### 3. Map Reference (directions, prepositions of place, relative positions)
- There is **one map and its layout is fixed**: a 3×3 grid of nine places divided by four streets, drawn once and copied by pass 2 exactly as it stands. Write every spatial example against these names — never invent a place, a street, or a layout.
  - **The four streets:** *High Street* and *Low Street* run across, between the rows — High Street above the middle row, Low Street below it. *Mill Lane* and *Park Lane* run down, between the columns — Mill Lane between the left and middle columns, Park Lane between the middle and right.
  - **The nine places, by column and row:**

    | | left | middle | right |
    |---|---|---|---|
    | **top** | the station | the café | the park |
    | **middle** | the bank | the library | the post office |
    | **bottom** | the bus stop | the market | the hotel |

- **The map is where the student looks while the lesson talks.** When the lesson teaches position, direction, or where something is, the map *is* the lesson: the prose walks it (the café is on High Street, opposite the bank), the example sentences are set in its streets and places, and the activity — if the lesson wants one — sends the student back to it. A lesson that names a place and moves on has decorated the page with a map, not used one.
- **The marker is only a position.** `<!-- MAP_HERE -->` says where pass 2 puts the drawing, relative to the prose that sets it up and the prose that uses it. Pass 2 inserts the drawing verbatim and writes nothing inside it, so the lesson works with the places the grid holds and does not invent one.
```html
<!-- MAP_HERE -->
```
