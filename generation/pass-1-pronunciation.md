# PASS 1B — PRONUNCIATION MAPPING

## Job
- Read the pronunciation span input file path stated in the active task prompt. It is a JSON array of strings in lesson order that you will mark up. Call get_kv_values(["PRONUNCIATION_DISPLAY"]) for the markup instructions. If the call fails to resolve or the value is empty, stop and report the error; do not write the replacement file.
- For each input string, author the pronunciation-marked replacement - apply the rules to each word as though it were sandhi'd and connected to a following word by default.
- Write the replacements to the replacement output file path stated in the active task prompt: one <span class="pron">…</span> per line, in input order, with the mapped markup inside the span. Write no other lines. If the input array is empty, leave the output file empty.
- Do not read the lesson fragment or any other file, and do not use adjacent lesson text.

## Rules
- Keep every replacement inside its <span class="pron">…</span> wrapper;
- Follow PRONUNCIATION_DISPLAY exactly and do ONLY what it instructs you to do; its markup rules and examples take precedence over model opinion or outside standards.
- Do not use repository search or read or reference any other file.

## Handoff
Report the number of replacement spans written. The batch helper swaps them into the WIP fragment and finalizes the pass.
