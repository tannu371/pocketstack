# Tasks: Actions builder

> Written 2026-12-04 before the work. Boxes are ticked as each task is finished.

- [x] 0. Spec: requirements, design, tasks (this folder)
- [x] 1. `src/actions.ts`: model, `stepsToScript`, `scriptToSteps`, counter-name helper, sentence helper (R1, R2)
  - [x] 1.1 `test/actions.test.ts`: property round trip, behavior on the stub host, samples, refusals (R5.1)
- [x] 2. Props dialog UI (R3)
  - [x] 2.1 Actions list, step cards, inline editors, move and delete
  - [x] 2.2 Step picker sheet with groups and Recipes; object, card and counter pickers; New counter
  - [x] 2.3 Advanced section and two-way sync; custom-script note
  - [x] 2.4 Try it
  - [x] 2.5 CSS for all 15 looks, light and dark (R4)
  - [x] 2.6 Help line, `docs/help-text.md`, `docs/script-language.md`, `docs/design.md`
- [x] 3. Verification (R5)
  - [x] 3.1 `npm run check`
  - [x] 3.2 `scripts/verify-actions.mjs`; run in the verify loop
  - [x] 3.3 Chromium, Firefox, WebKit, one at a time
  - [x] 3.4 6 MB image and 40-step button
  - [x] 3.5 Two screenshots in `docs/screenshots`
- [x] 4. Submission docs: devpost, kiro-usage, README, demo script
- [x] 5. Share and open (R6): `open link`, `copy`, `all fields` in `src/script.ts`; steps and recipe in the builder; confirm and copy box in `src/app.ts`; tests in `test/actions.test.ts`; `scripts/verify-actions.mjs` part 6; docs and the security note
- [x] 6. Search (R7): `src/stepsearch.ts` matcher and search box, synonyms for every step, sheet and long-picker integration, `test/stepsearch.test.ts`, `scripts/verify-actions.mjs` part 7, docs and help line
