# PASS 1P — PRONUNCIATION MAPPING

## Job
- Read the Pass 1 WIP fragment path and words file path stated in the active task prompt.
- Read only that fragment and call `get_kv_values(["PRONUNCIATION_RULES"])`.
- For each `<span class="pron">…</span>` in the fragment, map its plain text according to the returned `PRONUNCIATION_RULES` object. Replace the plain text inside the span with the mapped markup and keep the `<span class="pron">…</span>` wrapper.
- Change nothing else in the fragment.

## Rules
- Write pronunciation markup only for text inside `<span class="pron">…</span>`.
- Follow `PRONUNCIATION_RULES` exactly; its markup rules and examples take precedence over model opinion or outside standards.
- If `PRONUNCIATION_RULES` is absent or has no usable rules object, leave the span text unchanged or use your own pronunciation display markup inside those spans.
- Do not use `<span data-hear>` for pronunciation markup; it is speech-synthesis wiring.
- Do not use repository search or read other files.

## Handoff
After mapping the spans, run the Pass 1 completion helper with the track, lesson number, and words file path stated in the active task prompt:
`python generation/checks/complete_pass1.py "<track>" <NN> --words-file "<words-file>"`

Do not rewrite the fragment or words file through a PowerShell read/modify/write loop; use the editor for span edits. Report the number of pronunciation spans mapped.
