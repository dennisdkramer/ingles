# Batch logs

Batch logs are diagnostics for the exact run that created them. They are not instructions, precedent,
or a source of truth. No generation prompt may use a log as guidance.

## Layout

Each batch invocation gets its own directory:

```
batch logs/
  2026-12-04_143205/
    batch.json
    lesson_01_pass1.log
    lesson_01_pass2.log
    lesson_01_pass3.log
  state/                      (rolling resume state; not a log)
```

`batch.json` records the canonical track (`tracks/<Name>`), the full command line (which includes
the lesson range), the Git commit, the generator/prompt file hashes, and the check file hashes for
that batch.

## Referencing

- Reference a log only when debugging the same batch that produced it, and only with its `batch.json`
  metadata attached.
- Never cite a log from a different commit, prompt version, or guidance revision.
- A log is never evidence that a rule is correct. The rule lives in the current source and checks.

## Retention

- Successful batch directories are deleted after 7 days.
- Failed batch directories are deleted when the same work reruns successfully, or after 7 days,
  whichever comes first.

`generation/batch_author.py` runs this cleanup at startup and at completion. The log contents are
gitignored; this policy file is tracked.