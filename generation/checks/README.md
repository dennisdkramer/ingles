# Generation checks

These are the only checks that run automatically during lesson generation.

| File | When it runs | What it does |
|---|---|---|
| `complete_pass1.py` | After every Pass 1 WIP fragment exists | Validates the fragment and its `<h1>`, appends vocabulary, and promotes it to the Pass-1 checkpoint. |
| `complete_pass2.py` | After every Pass-2 WIP fragment exists | Runs `pass2_audit.py`; on a pass, appends vocabulary and promotes it to the Pass-2 checkpoint. |
| `pass2_audit.py` | Called by `complete_pass2.py` | Checks answer keys, self-answering items, and that the artifact is still a fragment. It deliberately does not re-check media; acquisition validates media when it is added. |
| `verify_pass3.py` | After every Pass-3 WIP page exists | Runs `lesson-page-check.mjs verify --no-shot`, promotes the page, runs `build-index.mjs`, and commits unless `--no-commit` is supplied. |
| `lesson-page-check.mjs` | Called by `verify_pass3.py` and by manual inspection tools | The browser/DOM/page-state checks. Also exports the index builder and the on-demand live/game helpers used by `tests/`. |
| `await_gate.py` | Rolling batch only | Waits for the batch to open the next pass gate. It is not a content check and is not used by manual pass commands. |
| `roadmap-check.mjs` | When a roadmap changes | Validates roadmap structure and references. It is not a per-lesson gate. |

Everything under `tests/` is on-demand. Nothing there runs automatically during generation or when the landing page is rebuilt.