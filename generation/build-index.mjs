#!/usr/bin/env node
/* Build the files the static site serves: lessons.json, tracks.json, and the
   stylesheet / row-solver cache stamps. This is a publishing step, not a check.
   It runs after every successful Pass 3 because a page is pushed when its own
   verification finishes; keeping the index current at that point means no
   separate reindex is needed before deployment.

   Usage:
     node generation/build-index.mjs            write stale derived files
     node generation/build-index.mjs --check    report drift without writing
*/
import { index } from './checks/lesson-page-check.mjs';

const code = await index({ argv: process.argv.slice(2) });
process.exitCode = code || 0;