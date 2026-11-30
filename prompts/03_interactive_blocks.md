# INTERACTIVE DIRECTIVE PLACEHOLDERS

Do NOT write raw game DOM, audio players, or SVG code. Output clean semantic HTML comment blocks containing the raw pedagogical content so the downstream build pipeline can fetch assets and skin the widgets automatically.

## Pacing Rules
- **Explanations:** Write complete, thorough prose (`<p>`, `<h2>`, `<h3>`, `<ul>`) first. Do not truncate an explanation if a concept needs half a page to make the underlying pattern click.
- **Training:** as appropriate, and as much as the content needs for the student to have learned it and be able to use it. **Where it goes is the decision**: gathered after the teaching it belongs to — under the section's last paragraph, or at the lesson's end — and never planted inside the explanation of an idea. There is no activity per section, and no section owes one.
- **No game directive.** A game is a skin over an activity, never a type of its own: choose the activity, and the renderer reskins it where a game is materially better.

## Placeholder Formats

### 1. Training Activity
```html
<!-- TRAIN_HERE: type=fill
Q1: I ___ from Brazil. | am
Q2: She ___ tired. | is
-->
```
- `type` names what the student must do, and nothing else:
  - `mc` — one right answer among the wrong ones: a word, a form, a meaning or a fact.
  - `fill` — typing the exact form into the sentence that needs it.
  - `matching` — pairing each item with its meaning from one shared pool.
  - `chunks` — rebuilding a sentence from its pieces, word order under pressure.
  - `correction` — finding the one word that is wrong and writing the sentence again.
  - `translation` — the Portuguese into the English the lesson taught, or the English back into Portuguese.
  - `dictation` — hearing a sentence once and writing it down.
  - `dialoggap` — the conversation used as the activity: the student fills the turns the section taught.
  - `flip` — rote recall of single words and short phrases: one prompt, one answer, a set of cards.
- Every directive carries its stems with their answers, whatever the type. What an answer looks like is the type's business — a letter for `matching`, an order for `chunks`, a sentence for `correction`, a spoken line for `dictation`, the meaning beside the word for `flip` — and `|` separates two accepted forms.
- An item never uses vocabulary the lesson has not taught.
- **A key used on the page is `PRONPARSE.md`'s answer** for that word or phrase, pasted as it comes, never typed by eye. A sound spelled in Portuguese letters inside a `lang="pt"` span is not a key and needs none.

### 2. Closing Quiz
```html
<!-- QUIZ_HERE:
Q1: ... | answer
Q2: ... | answer
-->
```
The same item format, gathered in one block at the lesson's end when the lesson wants one, drawing only on what the lesson taught.

### 3. Dialog (a conversation the section uses)
- A section may put its grammar in a conversation where a single sentence cannot hold it: turn-taking, register and rhythm appear in context. **No section owes a dialog and none is expected.**
- Two different things, one per page, never both:
  - **the conversation as reading** — `DIALOG_HERE`, no gaps: `Speaker: words`, one line per turn, in the order spoken, the speaker named on every line. Pass 2 builds it as the turn list, each line on its speaker's side.
  - **the conversation as the training** — `TRAIN_HERE: type=dialoggap`, the same `Speaker: words` turns, each place the student must produce marked with `___` in the turn and its answer after `|`, like every other item.
- Printing the reading and then a gapped copy of it leaves every answer on the screen the student is answering on. Reusing one conversation as both is a rare choice for the owner to make, never one the author takes on its own.
```html
<!-- DIALOG_HERE: — the conversation as reading
Jess: Did you post the letter?
Mike: Three times. I already posted it.
-->
```
```html
<!-- TRAIN_HERE: type=dialoggap — the conversation as the training
Jess: Did you post the letter?
Mike: ___ times. I already posted it. | Three
-->
```

### 4. Music Clip Hook (When teaching rhythm, reductions, contractions, or slang in the wild)
- **Song Selection:** Pick a **real, recognizable song** that genuinely contains the exact grammar rule, contraction, or connected-speech reduction being taught, matching the track's register (`kids` = clean pop/viral/gaming hits; `business` = mainstream rock/metal/pop; `adult` = rap, hip-hop, R&B, rock, or unfiltered street tracks).
- **Pedagogical Integration:** Tie the song directly into the lesson's teaching prose—introduce why the line is a great example of the rule, show how the singer actually pronounces/reduces the words at speed (run that lyric through `PRONPARSE.md` and paste its answer), and place the `MUSIC_HERE` directive right where the clip should play.
- **No usable recording:** ship the block as the figure with the player swapped for a link that carries the line's start time, the lyrics written out with no `data-t`, and the credit line saying where the song came from. Never drop the block, and never invent a recording.

```html
<!-- MUSIC_HERE:
SONG: Exact Song Title
ARTIST: Exact Artist Name
TARGET_LYRICS: Exact 1-2 lyric lines containing the target grammar/reduction
PRONPARSE_BREAKDOWN: Run the reduced/linked words of TARGET_LYRICS through PRONPARSE.md and paste its answer
EXPLANATION: One tight paragraph explaining the words, reductions, and rhythm in that specific lyric—never mention the UI player
-->
```

### 6. Video Clip Hook (the track's own show, and the exchange that proves the point)
- **The roadmap already names the clip, and the clip is already cut.** Its `Clip:` line gives the file, the form, the exchange and the point that exchange proves. Do not search for another one, do not cut anything, and do not offer a different scene: `qa/clip.mjs` decided the window and measured it.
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

### 7. Map Reference (directions, prepositions of place, relative positions)
- There is **one map and its layout is fixed**: a 3×3 grid of nine places divided by four streets, drawn once and copied by pass 2 exactly as it stands. Write every spatial example against these names — never invent a place, a street, or a layout.
  - **The four streets:** *High Street* and *Low Street* run across, between the rows — High Street above the middle row, Low Street below it. *Mill Lane* and *Park Lane* run down, between the columns — Mill Lane between the left and middle columns, Park Lane between the middle and right.
  - **The nine places, by column and row:**

    | | left | middle | right |
    |---|---|---|---|
    | **top** | the station | the café | the park |
    | **middle** | the bank | the library | the post office |
    | **bottom** | the bus stop | the market | the hotel |

- `PLACES:` names the places the examples below use, taken from that grid; `TARGET_EXAMPLES:` carries the sentences. Pass 2 inserts the drawing verbatim and writes nothing inside it, so a lesson that needs a place the grid does not hold asks about one that it does.
- Tie the spatial examples directly into your lesson prose, then place the directive where the map should render:
```html
<!-- MAP_HERE:
PLACES: the café · the bank · the library
TARGET_EXAMPLES: 2-3 example sentences grounded in those places
-->
```
