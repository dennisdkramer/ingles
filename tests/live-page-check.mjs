#!/usr/bin/env node
/* General real-Chrome inspection for any site page, including index.html.
   This is deliberately outside the generation gates: use it when a page's
   rendered behaviour needs investigation, not on every index build.

   Usage:
     node tests/live-page-check.mjs --only=<scenario>
*/
import { live } from '../generation/checks/lesson-page-check.mjs';

const code = await live({ argv: process.argv.slice(2) });
process.exitCode = code || 0;