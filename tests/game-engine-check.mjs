#!/usr/bin/env node
/* The game engine's own state-machine checks. This is an engine regression
   check, not a lesson generation gate; run it when lesson-games.js changes.

   Usage:
     node tests/game-engine-check.mjs
*/
import { games } from '../generation/checks/lesson-page-check.mjs';

const code = await games({ argv: process.argv.slice(2) });
process.exitCode = code || 0;