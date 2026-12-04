# Design: stack format v5 and PocketTalk

> Documenting existing behavior. Written 2026-12-04 after the code; see `requirements.md`.

- Format: `src/format.ts`. `validateStack` returns errors, `normalizeStack` fills defaults and upgrades to v5 and runs `tidyLayers`, `parseStack` wraps JSON.parse, `jsonForHtml` makes JSON safe inside a script element. Details: `docs/stack-format.md`.
- Themes and card backgrounds: `src/themes.ts` (`cleanTheme`), `src/backs.ts` (`cleanBack`).
- Interpreter: `src/script.ts`. `parseScript` returns handlers and line-numbered errors; `runHandler` walks the tree against a small host object; `MAX_STEPS = 20000`. Details: `docs/script-language.md`.
- Tests: `test/format.test.ts`, `test/layers.test.ts`, `test/backs.test.ts`, `test/themes.test.ts`, `test/script.test.ts`, `test/properties.test.ts`.

## Rule for changes
A format change bumps `FORMAT_VERSION`, updates `docs/stack-format.md` and its tests, and updates this spec.
