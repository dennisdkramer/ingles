# PASS 0 — CONCEPT DEPTH
- A guideline is not a teaching source: nothing in it is imported into a lesson's vocabulary or its style because the file says it well.
## [INPUT] 

<allowed_inputs>
	<mandatory> read when starting Pass processing:
		<!-- REVIEW INVARIANT KEY: VOICE — resolved voice tokens ([TARGET_LANGUAGE], [TARGET_DIALECT], [NATIVE_LANGUAGE]) used by the Pass 0 explanation. -->
		<voice>For a track lesson, read `tracks/<track>/voice.md`; for lesson 00, read `tracks/Track Templates/voice.md`.</voice>
		<lesson_content>For a track lesson, call `node generation/roadmap-entry.mjs "tracks/<track>" [LESSON_NUMBER] --pass=0`; for lesson 00, do not call it—use the prompt's concepts.</lesson_content>
        <!-- REVIEW INVARIANT KEY: PASS0_CONCEPT_SYNTHESIS — roadmap-interpretation synthesis (grammar-system fit + broader-language vs dialect scope choice) referenced throughout the Pass 0 draft. -->
        <roadmap_interpretation>
		 		 
		Execute only one of the following:
		 
			1. <if_prompt>The prompt instructs/requests/describes taught concepts for the lesson
				<then>Teach about those concepts. If you arent sure what is being requested or how to make a useful lesson about it abort immediately and request the information from the user.</then>
			</if_prompt>
			
			2. <elseif_roadmap>the roadmap call returns information about the lesson content
				<then>
				The roadmap's  concepts line contains the tags of its taught grammatical/linguistic concepts of [TARGET_LANGUAGE], and the focus line is just a human-readable version with some more specificity. Do not "teach the items". Instead, synthesize an understanding of how these grammatical features fit into the bigger picture of the language's grammar systems, and how its rules, uses, or deeper meanings compare or contrast with the student's [NATIVE_LANGUAGE]. Features of [TARGET_DIALECT] which are relevant to that synthesis are included, for any features of the broader language that you would teach which [TARGET_DIALECT]  modifies or omits, consider "is it better for the student to learn the broader language features AND how the dialect relates to them, or just the elements relevant to the [TARGET_DIALECT]?"
				</then>
			</elseif_roadmap>
 
			3. <else_abort>the call fails, returns nothing, the return is incoherent, or you are unclear about what core linguistic concepts the lesson teaches
				<then>abort immediately and report to the user.</then>
			</else_abort>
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
O Simple Present e o Simple Past em inglês usam o verbo auxiliar **do** nas frases negativas e interrogativas, mas o omitem na afirmativa:

*   **Afirmativa:** verbo base (ou `+s` para a 3ª pessoa do singular no presente; forma do passado no Simple Past). Não se usa auxiliar.
*   **Negativa e interrogativa:** `do / does / did` + verbo base.

**Por que o inglês funciona assim**
Em vez de tratar **do** como um acréscimo incomum, é estruturalmente mais simples encarar a **afirmativa simples** como a exceção. Com exceção das formas afirmativas do Simple Present e do Simple Past, os tempos verbais do inglês usam um verbo auxiliar antes do verbo principal para marcar o tempo ("quando") e a pessoa ("quem"). Como o auxiliar carrega essa carga gramatical, o verbo principal permanece em sua forma base inalterada, e os próprios verbos auxiliares quase não têm conjugações:
*   **Presente:** `do` (`does` apenas para he/she/it)
*   **Passado:** `did` (idêntico para todas as pessoas)

Como os verbos em inglês marcam muito pouco a pessoa em comparação com o português, geralmente é preciso explicitar o sujeito.

**[NATIVE_LANGUAGE]–[TARGET_LANGUAGE] Contraste: A armadilha do "To Be"**
O português conjuga cada verbo em pessoa e tempo sem precisar de um verbo auxiliar para negativas ou perguntas (*Você trabalha / Você não trabalha / Você trabalha?*). Os alunos costumam ter dificuldade com **do/does/did** porque o ensino inicial enfatiza muito o verbo **to be** (*am / is / are*, *was / were*). **To be** é uma exceção histórica rara no inglês — tem conjugação rica e nunca usa **do**. Quase todos os outros verbos do inglês seguem o padrão mínimo de auxiliar descrito acima.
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

When authoring is finished, use the editor (UTF-8, no BOM) to author the Pass 0 baseline:
- Track lesson: `tracks/<track>/lessons/lesson_<NN>.pass0.txt`
- Lesson 00: `tracks/Track Templates/lessons/lesson_00_<slug>.pass0.txt`, where `<slug>` is the first word of the title authored under LESSON_GENERATOR.md.