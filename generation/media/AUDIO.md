# AUDIO — fetch, cut and time a recording

`node generation/media/audio.mjs …` writes `assets/audio/<name>.mp3` itself, then prints the block's markup. Provenance is embedded in the recording's own tags; if tagging fails, the tool prints the tags to preserve. Nothing is copied or renamed by hand.

## Routes

Sheet route — a timed lyric sheet exists (LRCLIB):

```
node generation/media/audio.mjs --search="<artist> <song>" --out=<name> --lines=<first>,<count>
```

Run it once **without `--out`**: it prints the record and the upload it paired and writes nothing. Then
repeat with `--lrc-id=<id>` **pinned**, because the site's results move between calls and an unpinned run
can pair a different edit of the same song. `--lines=<first>,<count>` is the first timed lyric line of that
sheet and how many lines to show.

Wikimedia route — the file is on Commons:

```
node generation/media/audio.mjs --file="File:<name>.ogg" --out=<name> --lyrics="line|line"
```

`--times=a,b,c` takes the line times from the file's own timed transcript instead of from its silences;
`--from=<s>` starts after a spoken intro.

Local route — the audio is already on disk:

```
node generation/media/audio.mjs --in=<path> --out=<name> --lrc-id=<id> --lines=<first>,<count>
```

## Finding the lines before cutting

A lesson arrives at a song in one of two ways, and only the second needs a search.

1. The song is known and chosen as a teaching tool for a lesson. The lesson generation process names it or words within it. Supply the line's own words and never a line number: `--finds="I came in like a wrecking ball"` looks the words up in the record's own text, prints every line number they occur at, takes the first unless `--line=<n>` says otherwise, and refuses only when the words are absent.
2. No song is known and the lesson needs a lyric that matches a linguistic structure or vocabulary items taught by the lesson. Search the web for the words themselves — pick one whose sheet is a good match. Then the song is known: run `--finds` to prove the phrase is there and to learn its line number, and cut only after it returns. A song whose words merely paraphrase the target is not a candidate. LRCLIB cannot search lyric text, so step 2 is a web search and never an API call.

## Flags and defaults

| flag | default | what it does |
|---|---|---|
| `--lead=<s>` | 2 | seconds of audio before the first placed line; line 1 always lights `--lead` seconds in |
| `--early=<s>` | 1 | places every sheet line that many seconds before its cue; **negative places them later** (`--early=-2`); clamped ±10 |
| `--tail=<s>` | 2 | the clip ends this far past the sheet's next cue, not 0.05 s before it |
| `--fade=<s>` | 0.5 | fade at each end, done by one ffmpeg re-encode; `--fade=0` keeps the pure frame copy |
| `--cue-shift=<s>` | 0 | moves every `data-t` by that many seconds and touches no audio |
| `--finds=<text>` | — | the line's own words: prints every line number they occur at and takes the first; `--line=<n>` overrides, absent words refuse the run |
| `--count=<n>` | 4 | how many lines to take when `--finds` set the first one |
| `--width=full` | off | prints the full-width shape |

## The steps, in order

1. the lines asked for are taken from the sheet (or the pinned record), with the cue after them, which ends
   the clip `--tail` seconds past that cue;
2. the site is searched for candidate audio **with durations**; a record pairs only with an upload whose
   length agrees within 2 s — LRCLIB's own tolerance, and the one check that catches a different mix;
3. the paired audio is downloaded and converted to mp3 by the ffmpeg `npm install` provides;
4. the clip opens `--lead` seconds before the first **placed** cue;
5. every cue is placed `--early` seconds before the sheet puts it (negative = after), because a cue is
   tapped on the stressed vowel and the line begins on the consonant before it; `data-t` is that placement
   minus the clip start, so it does not move with the sign;
6. the frames are copied without re-encoding and the cut's `Xing`/`Info` frame is rewritten — frame count,
   byte count, 100-entry seek table;
7. the clip is re-encoded once with a `--fade` fade at each end, because a copied MPEG frame cannot carry a
   changed amplitude, so the shipped file is a second generation;
8. the shipped file is decoded and its length is `data-duration`;
9. every `data-t` is proved to land on sound — 0.5 s after it (`t+0.1`–`t+0.6`) against 0.25 s before
   (`t−0.35`–`t−0.1`), at least 0.006; a line that lands in a hole stops the run. The "NO SINGING"
   voice-gate warning does not stop a sheet-timed run, because the sheet is direct evidence of the words;
10. it prints the player figure with its lyric list; provenance is stamped into the file (or printed if tagging fails).

## When the sync is off

Two reports, two flags, and the difference is whether the **audio** is wrong or only the **highlight**:

- **the highlight fires N seconds early or late, and the clip itself is right** → `--cue-shift=N` moves
  every line N seconds **later** (`data-t` grows), `--cue-shift=-N` N seconds **earlier**. It moves
  nothing but the `data-t` values, adds or removes no audio, and the clip is not rewritten, so the same
  command still reproduces the page. The file's provenance tags record it as
  `every data-t moved N s (--cue-shift)`.
- **the whole excerpt sits wrong inside the recording** → `--early` is a constant per song. "The lines
  fire N seconds early" means subtract N from the current `--early` (1 → -2 for three seconds). "N
  seconds late" means add N. A recut overwrites `assets/audio/<name>.mp3` and reprints the markup, and
  `data-t` is unchanged by `--early` — only the clip's head moves, by the same second.

Editing the page's `data-t` values by hand reaches the same result as `--cue-shift` and is the only
thing to do when the audio cannot be rebuilt, but then the page and the command disagree: record the
shift in the file's provenance tags, or it is lost.

## What ships

`data-duration` is the decoded length of the file that shipped. Provenance (source, span, lyrics, licence, and credit) is embedded in the recording's own tags, not a repository table. The page must load the player script named in `## AUDIO PLAYER` in `style.css`; the tool prints the figure markup and, if tagging fails, the tags to preserve.
