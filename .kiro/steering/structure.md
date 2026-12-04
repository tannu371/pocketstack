---
inclusion: always
---
# Structure

| Path | What it holds |
|---|---|
| `src/format.ts` | Stack format, validation (`parseStack`), export and embedding (`jsonForHtml`) |
| `src/script.ts` | PocketTalk parser and interpreter (`parseScript`, `runHandler`) |
| `src/samples.ts` | Built-in sample stacks |
| `src/app.ts` | UI: play mode, edit mode, menus, dialogs |
| `src/choice.ts`, `src/backs.ts`, `src/multi.ts`, `src/themes.ts`, `src/compat.ts`, `src/help.ts` | Themed picker, backdrops, multi-picture import, looks and colors, browser fallbacks, help text |
| `src/style.css`, `src/looks.css` | Tokens and the 15 look packs |
| `src/pocketstack.html` | HTML template |
| `test/*.test.ts` | Vitest unit and fast-check property tests |
| `scripts/` | `check-dist`, `lint`, `verify*` (Playwright), contrast and CSS-compat tools, docs search |
| `docs/` | Project memory: `stack-format.md`, `script-language.md`, `design.md`, `browser-support.md`, `pitch.md`. Search with `npm run search -- "question"` |
| `dist/pocketstack.html` | Built single file (committed so the repo runs without a build) |
| `.kiro/` | Steering, specs, hooks, custom agents, skills, MCP config |

Conventions: `src/*.ts` modules each export what the others need and keep top-level names unique. Read `docs/stack-format.md` before touching the format and `docs/script-language.md` before touching the interpreter. Keep changes small.
