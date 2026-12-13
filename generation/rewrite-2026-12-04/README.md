# Rewrite notes — 2026-12-04

These files belong to the in-progress filesystem and generation rewrite. They are process notes,
not final indexes or media libraries, and no generation pass should treat them as authoritative.

- `INVENTORY.md`, `MEDIA.md`: inventory notes made during the rewrite.
- Track voices now live in each track's own `voice.md`; the former central source file has been split and retired.
- `measure.mjs`: legacy layout measurement from the previous system.
- The temporary `spec.mjs` extractor was removed after the registry migration; active generation uses `generation/elements/index.json`.

Delete this directory when the new structure and final libraries have been signed off.