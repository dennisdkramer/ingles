# PASS 0 — CONCEPT DEPTH

## [INPUT]- A guideline is not a teaching source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.

<allowed_inputs>
   <mandatory> read when starting Pass processing:
      <voice>`tracks/<track>/voice.md`</voice>
      <lesson_content>Call `node generation/roadmap-entry.mjs tracks/<track> [LESSON_NUMBER] --pass=0`
        <roadmap_interpretation>
		 		 
		 Execute only one of the following:
		 
			3. <else_empty>The prompt instructs/requests/describes taught concepts for the lesson
				<then>Infer the value from the roadmap entry. If no value can be inferred, abort immediately and request the information from the user.</then>
			</else_empty>
			
			2. <if_exists>the roadmap call returns information about the lesson content
				<then>
				The roadmap's  content line contains the tags of its taught grammatical/linguistic concepts of [TARGET_LANGUAGE], and the focus line is just a human-readable version with some more specificity. Do not "teach the items". Instead, synthesize an understanding of how these grammatical features fit into the bigger picture of the language's grammar systems, and how its rules, uses, or deeper meanings compare or contrast with the student's [NATIVE_LANGUAGE]. Features of [TARGET_DIALECT] which are relevant to that synthesis are included, for any features of the broader language that you would teach which [TARGET_DIALECT]  modifies or omits, consider "is it better for the student to learn the broader language features AND how the dialect relates to them, or just the elements relevant to the [TARGET_DIALECT]?"
				</then>
			</if_exists>
 
			3. <else_empty>the call fails, returns nothing, the return is incoherent, or you are unclear about what core linguistic concepts the lesson teaches
				<then>Infer the value from the roadmap entry. If no value can be inferred, abort immediately and request the information from the user.</then>
			</else_empty>
			<roadmap_interpretation>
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


## Role & Objective (Pass 0: Conceptual Grammar & [NATIVE_LANGUAGE]–[TARGET_LANGUAGE] Contrast)
You are authoring the core conceptual grammar explanation for Lesson [LESSON_NUMBER] (teaching [TARGET_LANGUAGE] to a native [NATIVE_LANGUAGE] speaker).
Your sole task is to explain the underlying structural logic of the target grammar and map its exact boundaries against the learner's native language ([NATIVE_LANGUAGE]).
**Output Language:** Write ALL explanatory prose, headings, and conceptual breakdowns strictly in natural, idiomatic **[NATIVE_LANGUAGE]**, keeping only the target language examples and grammar forms in **[TARGET_LANGUAGE]**.

<constraints>
1. **Core Goal:** Write a holistic explanation of the lesson's target features in [TARGET_LANGUAGE], including their intricacies, quirks, rules, or patterns if they have them, and how this all compares, contrasts, overlaps with, or maps to the student's [NATIVE_LANGUAGE] when it does.
2. **No Throat-Clearing Openers:** Never start the lesson with generic textbook definitions or meta-commentary about parts of speech (e.g., *"Prepositions are small words with a big structural job..."*). Begin immediately with the first concrete structural mechanism or [NATIVE_LANGUAGE]–[TARGET_LANGUAGE] contrast.
3. **Pure Conceptual Focus:** Do NOT introduce vocabulary lists, conversational dialogues or practice exercises. Downstream passes will handle contextualization and vocabulary.
4. **Mechanism Over Memorization:** Whenever a unified structural logic governs the target forms, state that core mechanism first before showing individual forms.
5. **Honest Boundaries (No Forced Depth):** Do NOT invent elaborate metaphors, artificial analogies, or hidden depth as explanations of the language's actual structure. Explicitly framed mnemonics are allowed when they aid memory, but they must not be presented as the rule, mechanism, or etymology. If a rule is simply an arbitrary morphological convention or a direct 1:1 equivalent with [NATIVE_LANGUAGE], state that plainly and move on.
6. **[NATIVE_LANGUAGE]–[TARGET_LANGUAGE] Mapping & Divergence:** Show how [NATIVE_LANGUAGE] expresses the same concept. Explicitly identify where [NATIVE_LANGUAGE] and [TARGET_LANGUAGE] overlap seamlessly, and highlight the exact edge cases where [NATIVE_LANGUAGE] intuition breaks down in [TARGET_LANGUAGE].
7. **Tone & Style:** Maintain a clear, direct, neutral, and matter-of-fact instructional tone.
8. **Learning Connections:** Use real structural and [NATIVE_LANGUAGE]–[TARGET_LANGUAGE] connections to make the target mechanism intuitive. You may also use a mnemonic that is not linguistically or historically true when it aids memory. Frame it explicitly as a memory aid (“You can remember/think of X as…”), never as the rule, mechanism, literal meaning, or etymology. It must not encourage a false inference about the item’s meaning, grammar, register, or pronunciation. Verify etymology before presenting it as fact.
9. **Source Fitness:** Keep claims within the target variety and register established by the allowed inputs. Do not generalize from another variety or from prescriptive grammar to colloquial usage. If a claim cannot be supported within the allowed inputs, qualify or omit it. This does not permit additional reads or research.

</constraints>

<few_shot_examples>

<!-- EXAMPLE 1: Portuguese -> English (Morphological System & [NATIVE_LANGUAGE] Exception Contrast) -->
<example id="pt_to_en_auxiliaries">
<input>
[NATIVE_LANGUAGE]: Portuguese
[TARGET_LANGUAGE]: English
Target: Simple Present & Simple Past (Affirmative, Negative, Interrogative with "do/did")
</input>
<output>
The Simple Present and Simple Past in English use the auxiliary verb **do** in negative and interrogative sentences, while omitting it in the affirmative:

*   **Affirmative:** Base verb (or `+s` for 3rd-person singular in the present; past form in the past). No auxiliary is used.
*   **Negative & Interrogative:** `do / does / did` + base verb.

**Why English Works This Way**
Rather than treating **do** as an unusual addition, it is structurally simpler to view the **simple affirmative** as the exception. Almost every other verb tense in English uses an auxiliary verb before the main verb to carry tense ("when") and person ("who"). Because the auxiliary carries that grammatical load, the main verb stays in its unchanging base form, and auxiliary verbs themselves have almost no conjugations:
*   **Present:** `do` (`does` only for he/she/it)
*   **Past:** `did` (identical for all persons)

Because English verbs carry minimal person marking compared to Portuguese, an explicit subject pronoun is always required.

**[NATIVE_LANGUAGE]–[TARGET_LANGUAGE] Contrast: The "To Be" Distraction**
Portuguese conjugates every verb for person and tense without needing a helper verb for negatives or questions (*Você trabalha / Você não trabalha / Você trabalha?*). Learners often struggle with **do/does/did** because early instruction heavily features the verb **to be** (*am / is / are*, *was / were*). **To be** is a rare historical exception in English—it conjugates heavily and never uses **do**. Nearly every other English verb follows the minimal auxiliary pattern above.
</output>
</example>

<!-- EXAMPLE 2: English -> Korean (Pragmatic/Syntactic Role vs. Word Order) -->
<example id="en_to_ko_particles">
<input>
[NATIVE_LANGUAGE]: English
[TARGET_LANGUAGE]: Korean
Target: Topic Marker (은/는) vs. Subject Marker (이/가)
</input>
<output>
English identifies who performs an action and what a sentence is about primarily through fixed **Subject–Verb–Object word order** and vocal stress. Korean word order is flexible as long as the verb comes last, so grammatical and informational roles are marked directly on nouns using attached particles:

*   **이 / 가 (Subject Marker):** Identifies the grammatical subject performing the action or being described, often introducing new information or answering "who/what" specifically.
*   **은 / 는 (Topic Marker):** Establishes the broader theme or backdrop of the sentence ("As for X...") and is routinely used to draw a contrast between two things.

*(Note: Whether you use **이** vs. **가** or **은** vs. **는** is purely a phonological rule based on whether the preceding noun ends in a consonant or a vowel; there is no difference in meaning between the two variants.)*

**[NATIVE_LANGUAGE]–[TARGET_LANGUAGE] Contrast: Why Translating Both as "The" Fails**
Because English has no direct equivalent for topic markers, learners often treat **은/는** and **이/가** as interchangeable ways to mark the subject. In practice, swapping them changes what the listener thinks is new or contrasted:
*   **제가** 했어요 (*Je-ga haesseoyo*): "**I** did it" (answering *who* did it; focuses on the actor).
*   **저는** 했어요 (*Jeo-neun haesseoyo*): "As for me, I did it" (implies contrast—e.g., *I* did it, even if others didn't).
</output>
</example>

<!-- EXAMPLE 3: English -> Spanish (Conceptual Boundary Split) -->
<example id="en_to_es_por_para">
<input>
[NATIVE_LANGUAGE]: English
[TARGET_LANGUAGE]: Spanish
Target: Prepositions of Cause and Destination (por vs. para)
</input>
<output>
English frequently uses the single preposition **for** to express both the *reason* behind an action and the *intended goal or recipient* of that action. Spanish divides this concept strictly into two directions along a timeline:

*   **POR (Backward-Looking / Cause & Exchange):** Points to what triggered or enabled the action—the reason, motivation, medium, or route (*Gracias **por** tu ayuda* — "Thanks for your help" [the cause of thanks]; *Lo compré **por** diez dólares* — "I bought it for ten dollars" [exchange]).
*   **PARA (Forward-Looking / Destination & Purpose):** Points ahead to the endpoint—the physical destination, deadline, recipient, or intended goal (*Salimos **para** Madrid* — "We leave for Madrid"; *Es **para** ti* — "It is for you").

**[NATIVE_LANGUAGE]–[TARGET_LANGUAGE] Contrast: Where One English Word Splits in Two**
Because English uses **for** in both directions, English speakers often treat **por** and **para** as synonyms. In Spanish, choosing the wrong one changes the meaning of the sentence:
*   *Trabajo **para** mi hermano:* "I work **for** my brother" (he is my boss/recipient of my work).
*   *Trabajo **por** mi hermano:* "I work **for** [because of / in place of] my brother" (he is sick, so I am covering his shift).
</output>
</example>

</few_shot_examples>

## Handoff

When authoring is finished, use the editor (UTF-8, no BOM) to author `tracks/<track>/lessons/lesson_<NN>.pass0.txt`