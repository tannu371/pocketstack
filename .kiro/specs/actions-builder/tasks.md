# Tasks: Actions builder

> Written 2026-12-04 before the work. Boxes are ticked as each task is finished.

- [ ] 0. Spec: requirements, design, tasks (this folder)
- [ ] 1. `src/actions.ts`: model, `stepsToScript`, `scriptToSteps`, counter-name helper, sentence helper (R1, R2)
  - [ ] 1.1 `test/actions.test.ts`: property round trip, behavior on the stub host, samples, refusals (R5.1)
- [ ] 2. Props dialog UI (R3)
  - [ ] 2.1 Actions list, step cards, inline editors, move and delete
  - [ ] 2.2 Step picker sheet with groups and Recipes; object, card and counter pickers; New counter
  - [ ] 2.3 Advanced section and two-way sync; custom-script note
  - [ ] 2.4 Try it
  - [ ] 2.5 CSS for all 15 looks, light and dark (R4)
  - [ ] 2.6 Help line, `docs/help-text.md`, `docs/script-language.md`, `docs/design.md`
- [ ] 3. Verification (R5)
  - [ ] 3.1 `npm run check`
  - [ ] 3.2 `scripts/verify-actions.mjs`; run in the verify loop
  - [ ] 3.3 Chromium, Firefox, WebKit, one at a time
  - [ ] 3.4 6 MB image and 40-step button
  - [ ] 3.5 Two screenshots in `docs/screenshots`
- [ ] 4. Submission docs: devpost, kiro-usage, README, demo script
