# Design: submission hardening

> Written 2026-12-04 by a Kiro Crew worker session, together with `requirements.md`. See the header there.

## Approach
Do not add product features. Add checks that fail loudly, and fix what they find, in small commits with a test each.

| Requirement | How it is checked | Where |
|---|---|---|
| R1.1 | existing `scripts/check-dist.mjs` | `npm run build` |
| R1.2, R1.3, R1.4, R3 | Playwright flow on `file://`, request counter, console error collector | `scripts/verify.mjs` (existing) and a new `scripts/verify-e2e.mjs` for the export/reopen story |
| R2.2 | a clean clone in a scratch directory: `npm ci && npm run check && npm run build`, then `cmp` of the two builds | manual command, recorded in the report |
| R2.3 | `.github/workflows/pages.yml`, plus a PR workflow `ci.yml` | not run locally |
| R4.1 | `axe-core` (dev dependency) injected into the page by Playwright, 6 states x 3 looks | new `scripts/verify-a11y.mjs` |
| R5.1-5.3 | Vitest tests on `parseStack` and the import path, plus a Playwright run with a 6 MB picture and a failing `localStorage` | `test/robust.test.ts`, `scripts/verify-e2e.mjs` |
| R5.4 | existing `createStore` fallback (`src/compat.ts`); confirm the message text | `test/compat.test.ts`, verify |

## Decisions
- axe-core is a **dev** dependency only. It never enters `dist/pocketstack.html`; the build check still fails above 500 KB.
- The new Playwright scripts follow the existing ones: `playwright-core` is supplied through `PLAYWRIGHT_CORE`, not installed.
- Limits for imports are enforced in `src/format.ts` (shared code), not in the UI, so every entry point benefits.

## Error handling
Every import path shows its message through the existing in-page dialog (no native alerts). Messages say what is wrong and what still works ("Your current stack was not changed").

## Testing strategy
Unit and property tests for the format limits; browser checks for everything that needs a real engine (Chromium, Firefox, WebKit).
