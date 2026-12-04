---
name: script-language
description: Use when changing the PocketTalk script language (parser, interpreter, commands) or writing scripts for sample stacks.
---
1. Read `docs/script-language.md`.
2. Code is `src/script.js`: `parseScript` (returns errors with line numbers) and `runHandler(parsed, name, host, vars)`. The host object is the only way scripts touch the app; keep it small.
3. Add a command in `parseStatement` and in `one()`, document it, and add a case to `test/script.test.mjs`.
4. Keep the step limit. Run `npm test`.
