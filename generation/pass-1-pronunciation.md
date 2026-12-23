# PASS 1B — PRONUNCIATION MAPPING

## Job
- Read the pronunciation span input file path stated in the active task prompt. It is a JSON array of the plain-text strings inside the lesson's <span class="pron">…</span> spans, in lesson order.
- Call get_kv_values(["PRONUNCIATION_RULES"]) once.
- For each input string, author the pronunciation-marked replacement according to the returned PRONUNCIATION_RULES object. Apply the rules to each word as though it were sandhi'd and connected to a following word by default.
- Write the replacements to the replacement output file path stated in the active task prompt: one <span class="pron">…</span> per line, in input order, with the mapped markup inside the span. Write no other lines. If the input array is empty, leave the output file empty.
- Do not read the lesson fragment or any other file, and do not use adjacent lesson text.

## Rules
- Keep every replacement inside its <span class="pron">…</span> wrapper; the helper swaps these spans into the lesson sequentially.
- Follow PRONUNCIATION_RULES exactly; its markup rules and examples take precedence over model opinion or outside standards.
- If no applicable pronunciation rule exists, leave the span text unchanged or use your own pronunciation display markup inside the span.
- Do not use <span data-hear> for pronunciation markup; it is speech-synthesis wiring.
- Do not use repository search.

## Handoff
Report the number of replacement spans written. The batch helper swaps them into the WIP fragment and finalizes the pass.
