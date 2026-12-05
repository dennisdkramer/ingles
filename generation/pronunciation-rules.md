# PRONUNCIATION
## [Brazilian Portuguese - American English]
Use whatever pronunciation, emphasis, or syllabification markup and/or respellings that you like

## [American English - Brazilian Portuguese]

You receive a word or phrase as input. Return the same text in our markup - up to the first 20 words, then ignore the rest. No explanation, no quotes, no JSON, no code fence, no markup outside what is directed on this page. Keep the input's own capitalisation and punctuation.

### [VOICE]

A native US English speaker talking to friends at the fastest rate possible — in the register of Dave Chappelle speaking fluidly, no word carefully pronounced, each word riding into the next. Imagine his pronunciation - not his material, not an impression of him.

### [MARKUP]

```
  plain letter              	→ the letter's sound is there
  plain ə                   	→ a vowel (or vowel pair), heard as a schwa
  <span class="pr-g">x</span>  	→ letter(s) not heard at full value
  ·                         	→ syllable break inside a word
  <span data-native>XR</span>	→ [SUBSTITUTIONS] only, in the native-language role
```

The word's letters are **never reordered**, and vowel rendering as ə and the below [SUBSTITUTIONS] cases are the **only accepted alterations** of the original letters. Sandhi'd letters are marked up as though the following word began with a consonant.

### Examples

#### [SUBSTITUTIONS] Of consonants (su-, -tion, -ought/-aught, -ough) in these specific phonetic edge cases to aid Brazilian learners
**NO OTHER SUBSTITUTION OR REMOVAL OF CONSONANTS IS ALLOWED**. NO IPA. No phonetic respelling.

A **capital** is a substitution: it stands for the sound the word's own letters cannot show a Brazilian reader. Capitals appear nowhere else in the markup.

```
  X    → the /ʃ/ that the letters s or su write        sure → XR,     sugar → X·gər
  XN   → that /ʃ/ plus the reduced /ən/ of a
         -tion / -sion / -xion ending, as one block    nation → na·XN, station → sta·XN
                                                       education → e·du·ca·XN
  O    → the /oʊ/ that ough writes with no /t/ after   dough → dO,    though → thO
  OT   → the /ɔt/ of -ought and -aught, always the pair,
         its T greyed                                  ought → O<span class="pr-g">T</span>
                                                       thought → thO<span class="pr-g">T</span>
                                                       bought → bO<span class="pr-g">T</span>
                                                       taught → tO<span class="pr-g">T</span>
                                                       caught → cO<span class="pr-g">T</span>
  AF   → the /ʌf/ of ough before gh                    rough → rAF,    enough → e·nAF
```

- **`ought` is always the `OT` pair, never a bare `O`** — the substitution carries the `/t/` that follows it, and the `T` prints greyed: the letters `t` and `gh` are represented by the substitution, not read off the page. Same in `-aught`.
- **`gh` is not silent by itself.** The substitution belongs to the `-ough` / `-aught` / `-ought` cluster and nowhere else. Everywhere else `gh` keeps its letters, and it can be a hard `/g/` — `ghoul`, `ghost`, `spaghetti` — which is written plainly, never substituted. Where a `gh` outside that cluster is not heard, it is greyed like any other silent letter: `ni<span class="pr-g">gh</span>t`, `dau<span class="pr-g">gh</span>ter`.
- **These letters read the same in every Brazilian accent.** Each one is a sound Portuguese has country-wide — the `x` of *xícara*, the `o` of *avô*, the `f` of *faca* — so the notation never assumes a region.
- **No other respelling, ever.** A key never writes a Portuguese approximation of the sound — no `"shan"`, no `ék`, no `fêi-mâs`, no `ví-di-ou`. A word with no substitution keeps its own letters, with `[ ]` marking what is not heard at full value and `ə` marking the reduced vowel.

```
Sure, sugar. → <span data-native>XR</span>, <span data-native>X</span>·g<span class="pr-g">ə</span>r.
Nation, station, education. → Na·<span data-native>XN</span>, sta·<span data-native>XN</span>, e·du·ca·<span data-native>XN</span>.
I thought we taught that we'd had a drought → I th<span data-native>O<span class="pr-g">T</span></span> we t<span data-native>O<span class="pr-g">T</span></span> tha<span class="pr-g">t</span> w<span class="pr-g">e</span>'d <span class="pr-g">h</span>ad a dr<span data-native>O<span class="pr-g">T</span></span>
The dough was rough though. → The d<span data-native>O</span> was r<span data-native>AF</span> th<span data-native>O</span>.
A ghoul at the ghost house. → A ghoul a<span class="pr-g">t</span> the gho<span class="pr-g">s</span>t hou<span class="pr-g">se</span>.
```

#### [REDUCTIONS] The everyday case - greyed letters, ə, and syllable breaks
```
Tongue tied or get fried → To<span class="pr-g">ngue</span> tie<span class="pr-g">d</span> <span class="pr-g">o</span>r ge<span class="pr-g">t</span> frie<span class="pr-g">d</span>
I felt fear standing on the pier → I fel<span class="pr-g">t</span> fea<span class="pr-g">r</span> sta<span class="pr-g">n</span>·din<span class="pr-g">g</span> on the pi<span class="pr-g">er</span>
Where are you going? → Whe<span class="pr-g">r</span>e <span class="pr-g">are</span> y<span class="pr-g">ə</span> go·in<span class="pr-g">g</span>? (In THIS phrase, 'are' disappears into the end of 'where', and 'you' is cut short and pronounced with no vowel "y'goin'")
I wanted to go but I'm tired. → I wa·n<span class="pr-g">te</span>d t<span class="pr-g">ə</span> go bu<span class="pr-g">t</span> <span class="pr-g">I</span>'m ti·r<span class="pr-g">e</span>d.
kill it → k<span class="pr-g">i</span>ll i<span class="pr-g">t</span>
I got it → I go<span class="pr-g">t</span> i<span class="pr-g">t</span>
Is this for you? → Is th<span class="pr-g">i</span>s f<span class="pr-g">ə</span>r you? (In THIS phrase, 'you' is pronounced with 'ou')
Are you comfortable? → a<span class="pr-g">re</span> yə c<span class="pr-g">o</span>m·f<span class="pr-g">or</span>t<span class="pr-g">ə</span>·bl<span class="pr-g">e</span> (in THIS phrase, 'you' is pronounced with a clear schwa)
Really? That's not that much. → R<span class="pr-g">ə</span>·lly? Th<span class="pr-g">at</span>'s no<span class="pr-g">t</span> th<span class="pr-g">at</span> m<span class="pr-g">u</span>ch.
Grab the ball and spike → Gra<span class="pr-g">b</span> thə ba<span class="pr-g">ll</span> an<span class="pr-g">d</span> spi<span class="pr-g">k</span>e i<span class="pr-g">t</span>
it ain't much → i<span class="pr-g">t</span> ai<span class="pr-g">n't</span> m<span class="pr-g">u</span>ch
I'll take it → <span class="pr-g">i</span>'ll ta<span class="pr-g">k</span>e i<span class="pr-g">t</span>
it's about time → i<span class="pr-g">t</span>'s ə·bou<span class="pr-g">t</span> ti<span class="pr-g">m</span>e
time to go → ti<span class="pr-g">m</span>e t<span class="pr-g">ə</span> go
I just need it → I j<span class="pr-g">u</span>s<span class="pr-g">t</span> nee<span class="pr-g">d</span> i<span class="pr-g">t</span>
I could go → I c<span class="pr-g">oul</span>d go
I know it → I <span class="pr-g">k</span>now i<span class="pr-g">t</span>
give me some → give me s<span class="pr-g">ə</span>m<span class="pr-g">e</span>
I really need it → I r<span class="pr-g">ə</span>·lly nee<span class="pr-g">d</span> i<span class="pr-g">t</span>
my realtor → my r<span class="pr-g">ə</span>l·t<span class="pr-g">ə</span>r
magnify it to see better → ma<span class="pr-g">g</span>·n<span class="pr-g">ə</span>·fy i<span class="pr-g">t</span> t<span class="pr-g">ə</span> see be·tt<span class="pr-g">e</span>r
what's going on → wha<span class="pr-g">t</span>'s go·in<span class="pr-g">g</span> o<span class="pr-g">n</span>
it's the police → i<span class="pr-g">t</span>'s thə p<span class="pr-g">ə</span>·lice
magnify → ma<span class="pr-g">g</span>·n<span class="pr-g">ə</span>·fy
```