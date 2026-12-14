# Generation checks

These are the only checks that run automatically during lesson generation.

| File | When it runs | What it does |
|---|---|---|
| `complete_pass1.py` | After every Pass 1 WIP fragment exists | Validates the fragment and its `<h1>`, appends vocabulary, and promotes it to the Pass-1 checkpoint. |
| `complete_pass2.py` | After every Pass-2 WIP fragment and topology seed exists | Runs `pass2_audit.py`, validates atom IDs and the topology seed, then appends vocabulary and promotes the HTML, human seed, and generated JSON as one checkpoint. |
| `pass2_audit.py` | Called by `complete_pass2.py` | Checks answer keys, self-answering items, and that the artifact is still a fragment. It deliberately does not re-check media; acquisition validates media when it is added. |
| `../topology_seed.py` | Pass-2 topology handoff and completion | Assigns stable `data-lid` values, validates the human seed, and writes or reads the generated JSON record. `complete_pass2.py` invokes the same code before promotion. |
| `finalize_pass3.py` | After the model writes the Pass-3 WIP page | Checks shell integrity, promotes the WIP page to `lesson_<NN>.html`, runs `build-index.mjs`, and commits and pushes unless `--no-commit` is supplied. A defective WIP is preserved beside `lesson_<NN>_FAIL.html`; commit/push failures leave the normal final filename. |
| `await_gate.py` | Rolling batch only | Waits for the batch to open the next pass gate. It is not a content check and is not used by manual pass commands. |

### Vocabulary handoff

Passes 1 and 2 write lesson-specific `lesson_<NN>.pass1.words.json` / `lesson_<NN>.pass2.words.json` files beside the WIP fragment when reaching their handoff, using the editor with UTF-8 and no BOM. The JSON file contains an array of the words to append (or `[]` when a pass adds no vocabulary). `--words-file <path>` passes only the path through the shell; the completion helper reads the array, appends it to `track_ledger.json`, promotes the WIP, and then deletes the temporary file. Validation, audit, or ledger failures leave the file for repair or retry.

`--words-json` is still accepted for callers that construct native process arguments safely, but it is not the documented PowerShell path. `--words-file` only deletes files whose names end in `.words.json`; a failed run leaves the temp file ignored by `**/lessons/*.words.json`.

Everything under `tests/` is on-demand. Nothing there runs automatically during generation or when the landing page is rebuilt.