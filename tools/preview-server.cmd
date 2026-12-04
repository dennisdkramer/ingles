@echo off
REM tools/preview-server.cmd — double-click this. It serves the repo on 127.0.0.1 and opens the menu preview
REM (only the migrated entries) with the note boxes wired straight to tools/preview-notes.md (no picker, no
REM permission prompt). `tracks/extra/lesson1-The Capability Map.html` is still served for the full prototype set.
REM Close this window to stop the server. `node tools/preview-server.mjs --no-open` does the same headless.
cd /d "%~dp0.."
node tools\preview-server.mjs
if errorlevel 1 pause
