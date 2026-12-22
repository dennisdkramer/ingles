# PRONUNCIATION

This file is a display/markup system for showing pronunciation. It is not rules for whether or how to teach pronunciation.

Process any desired word or phrase according to the language-pair object whose key matches `[TARGET_LANGUAGE] - [NATIVE_LANGUAGE]` from the resolved `VOICE`, to get the desired result in our markup. If no key matches, no pronunciation markup exists for that lesson. This file has precedence over text-based display of pronunciation, emphasis, and syllabification - no deviation is allowed based on model opinion or outside standards.

```json
{
  "Brazilian Portuguese - American English": {
    "INSTRUCTIONS": "Use whatever pronunciation, emphasis, or syllabification markup and/or respellings that you like"
  },
  "American English - Brazilian Portuguese": {
    "DISPLAY_CONTEXT": "Each pronunciation parse/markup process that this file guides gives complete precedence to and uses (only for/during that specific process) the following voice/register/pronunciation/context: A native US English speaker talking to friends at the fastest rate possible — in the register of Dave Chappelle speaking fluidly, no word carefully pronounced, each word riding into the next. Imagine his pronunciation - not his material, not an impression of him.",
    "MARKUP": {
      "LEGEND": [
        "plain letter → the letter's sound is there",
        "plain ə → a vowel (or vowel pair), heard as a schwa",
        "<c-g>x</c-g> → letter(s) not heard at full value",
        "· → syllable break inside a word",
        "<span data-native>XR</span> → only the specific cases instructed by this file"
      ],
      "RULES": "The word's letters are **never reordered**, and vowel rendering as ə and the cases in this section are the **only accepted alterations** of the original letters or their capitalization. Sandhi'd letters are marked up as though the following word began with a consonant. The resulting markup should generally result in a maximum of two 'heard' phonemes per syllable."
    },
    "SUBSTITUTIONS": {
      "RULE": "**NO OTHER SUBSTITUTION OR REMOVAL OF CONSONANTS IS ALLOWED**. NO IPA. No phonetic respelling.",
      "ENTRIES": [
        {
          "SYMBOL": "ə",
          "MEANING": "the schwa that many vowels write",
          "EXAMPLES": ["been → bən", "sugar → X·gər"]
        },
        {
          "SYMBOL": "X",
          "MEANING": "the /ʃ/ that the letters s or su write",
          "EXAMPLES": ["sure → XR", "sugar → X·gər"]
        },
        {
          "SYMBOL": "XN",
          "MEANING": "that /ʃ/ plus the reduced /ən/ of a -tion / -sion / -xion ending, as one block",
          "EXAMPLES": ["nation → na·XN", "station → sta·XN", "education → e·du·ca·XN"]
        },
        {
          "SYMBOL": "O",
          "MEANING": "the /oʊ/ that ough writes with no /t/ after",
          "EXAMPLES": ["dough → dO", "though → thO"]
        },
        {
          "SYMBOL": "OT",
          "MEANING": "the /ɔt/ of -ought and -aught, always the pair, its T greyed",
          "EXAMPLES": ["ought → O<c-g>T</c-g>", "thought → thO<c-g>T</c-g>", "bought → bO<c-g>T</c-g>", "taught → tO<c-g>T</c-g>", "caught → cO<c-g>T</c-g>"]
        },
        {
          "SYMBOL": "AF",
          "MEANING": "the /ʌf/ of ough before gh",
          "EXAMPLES": ["rough → rAF", "enough → e·nAF"]
        }
      ],
      "NOTES": [
        "`ought` is always the `OT` pair, never a bare `O` — the substitution carries the `/t/` that follows it, and the `T` prints greyed: the letters `t` and `gh` are represented by the substitution, not read off the page. Same in `-aught`.",
        "**`gh` is not silent by itself.** The substitution belongs to the `-ough` / `-aught` / `-ought` cluster and nowhere else. Everywhere else `gh` keeps its letters - where a `gh` outside that cluster is not heard, it is greyed like any other silent letter: `ni<c-g>gh</c-g>t`, `dau<c-g>gh</c-g>ter`.",
        "**No other respelling, ever.** A key never writes a Portuguese approximation of the sound — no `\"shan\"`, no `ék`, no `fêi-mâs`, no `ví-di-ou`. A word with no substitution keeps its own letters, with `<c-g>` marking what is not heard at full value and `ə` marking the reduced vowel."
      ],
      "EXAMPLES": [
        "Sure, sugar. → <span data-native>XR</span>, <span data-native>X</span>·g<c-g>ə</c-g>r.",
        "Nation, station, education. → Na·<span data-native>XN</span>, sta·<span data-native>XN</span>, e·du·ca·<span data-native>XN</span>.",
        "I thought we taught that we'd had a drought → I th<span data-native>O<c-g>T</c-g></span> we t<span data-native>O<c-g>T</c-g></span> tha<c-g>t</c-g> w<c-g>e</c-g>'d <c-g>h</c-g>ad a dr<span data-native>O<c-g>T</c-g></span>",
        "The dough was rough though. → The d<span data-native>O</span> was r<span data-native>AF</span> th<span data-native>O</span>.",
        "A ghoul at the ghost house. → A ghoul a<c-g>t</c-g> the gho<c-g>s</c-g>t hou<c-g>se</c-g>."
      ]
    },
    "REDUCTIONS": {
      "DESCRIPTION": "The everyday case - greyed letters, ə, and syllable breaks",
      "EXAMPLES": [
        "Tongue tied or get fried → T<c-g>o</c-g>ng<c-g>ue</c-g> tie<c-g>d</c-g> <c-g>o</c-g>r ge<c-g>t</c-g> frie<c-g>d</c-g>",
        "I felt fear standing on the pier → I fel<c-g>t</c-g> fea<c-g>r</c-g> sta<c-g>n</c-g>·din<c-g>g</c-g> on the pi<c-g>er</c-g>",
        "Where are you going? → Whe<c-g>re</c-g> <c-g>are</c-g> y<c-g>ə</c-g> go·in<c-g>g</c-g>? (In THIS phrase, 'are' disappears into the end of 'where', and 'you' is cut short and pronounced with no vowel \"y'goin'\")",
        "I wanted to go but I'm tired. → I wa·n<c-g>t</c-g>e<c-g>d</c-g> t<c-g>ə</c-g> go bu<c-g>t</c-g> ə'm ti·r<c-g>e</c-g>d.",
        "kill it → k<c-g>i</c-g>ll i<c-g>t</c-g>",
        "I got it → I go<c-g>t</c-g> i<c-g>t</c-g>",
        "Is this for you? → <c-g>I</c-g>s th<c-g>i</c-g>s f<c-g>ə</c-g>r you? (In THIS phrase, 'Is' weakens the initial 'i', and 'you' is pronounced with 'ou')",
        "Are you comfortable? → a<c-g>re</c-g> yə c<c-g>o</c-g>m·f<c-g>or</c-g>t<c-g>ə</c-g>·bl<c-g>e</c-g> (in THIS phrase, 'you' is pronounced with a clear schwa)",
        "Really? That's not that much. → R<c-g>ə</c-g>·lly? Th<c-g>at</c-g>'s no<c-g>t</c-g> th<c-g>at</c-g> m<c-g>u</c-g>ch.",
        "Grab the ball and spike → Gra<c-g>b</c-g> thə ba<c-g>ll</c-g> an<c-g>d</c-g> spi<c-g>k</c-g>e i<c-g>t</c-g>",
        "it ain't much → i<c-g>t</c-g> ai<c-g>n't</c-g> m<c-g>u</c-g>ch",
        "I'll take it → <c-g>i</c-g>'ll ta<c-g>k</c-g>e i<c-g>t</c-g>",
        "it's about time → <c-g>it</c-g>'s ə·bou<c-g>t</c-g> ti<c-g>m</c-g>e",
        "time to go → ti<c-g>m</c-g>e t<c-g>ə</c-g> go",
        "I just need it → I j<c-g>u</c-g>s<c-g>t</c-g> nee<c-g>d</c-g> i<c-g>t</c-g>",
        "I could go → I c<c-g>oul</c-g>d go",
        "I know it → I <c-g>k</c-g>no<c-g>w</c-g> i<c-g>t</c-g>",
        "give me some → gi<c-g>ve</c-g> me s<c-g>ə</c-g>m<c-g>e</c-g>",
        "I really need it → I r<c-g>ə</c-g>·lly nee<c-g>d</c-g> i<c-g>t</c-g>",
        "my realtor → my r<c-g>ə</c-g>l·t<c-g>ə</c-g>r",
        "magnify it to see better → ma<c-g>g</c-g>·n<c-g>ə</c-g>·fy i<c-g>t</c-g> t<c-g>ə</c-g> see be·tte<c-g>r</c-g>",
        "what's going on → wha<c-g>t</c-g>'s go·in<c-g>g</c-g> o<c-g>n</c-g>",
        "it's the police → i<c-g>t</c-g>'s thə p<c-g>ə</c-g>·lice"
      ]
    }
  }
}
```

## [RESOLVE]

set_kv_value(PRONUNCIATION_RULES, ...)
