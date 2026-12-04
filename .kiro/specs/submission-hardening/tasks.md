# Tasks: submission hardening

> Written 2026-12-04 by a Kiro Crew worker session. Boxes are ticked as each task is finished, in the commit that finishes it.

- [x] 1. Add axe-core as a dev dependency and `scripts/verify-a11y.mjs`: 6 states x 3 looks, fail on serious or critical (R4.1)
  - [x] 1.1 Fix every serious or critical violation it finds, with a note in the commit
- [ ] 2. Import robustness (R5.1-5.3, R5.5)
  - [x] 2.1 Tests in `test/robust.test.ts`: malformed JSON, wrong version, wrong shapes, huge stack, prototype keys
  - [x] 2.2 Fix what the tests find in `src/format.ts` / `src/app.ts`
  - [x] 2.3 Browser check: 6 MB picture and failing storage show friendly messages, no uncaught error
- [x] 3. `scripts/verify-e2e.mjs`: open, sample, play, edit, add field and button with script, change look and color, export HTML, reopen it with empty storage, export and import JSON (R1.2-R1.4)
- [x] 4. Fresh-clone test and dist comparison (R2.2)
- [x] 5. Three-engine run of `npm run verify`, including the 15-look loop (R1.2, R3)
- [x] 6. Deploy readiness: `.github/workflows/pages.yml`, `.github/workflows/ci.yml`, valid `vercel.json` and `netlify.toml` (R2.3)
- [x] 7. Curated `docs/screenshots/` (at most 10 images, under 2 MB) referenced from the README (R6.1)
