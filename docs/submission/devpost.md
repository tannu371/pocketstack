# Devpost fields (copy and paste)

Replace `https://tannu371.github.io/pocketstack/` and `https://github.com/tannu371/pocketstack` before you paste. Every claim below can be checked in the repo or its git history.

## Project name (60 characters max)
```
PocketStack: HyperCard Reborn
```
(29 characters)

## Elevator pitch (200 characters max)
```
HyperCard, resurrected: build a small app on your phone, then send it as ONE offline .html file. No install, no account, no server. 15 looks, a tiny script language, 272 KB.
```
(173 characters)

## Category
**Resurrection.** HyperCard let ordinary people make working software from cards, buttons and a readable script language. It is gone, and nothing with the same promise replaced it. PocketStack brings that idea back for the phone: you build in the browser, and the result is a single `.html` file that opens offline on anyone's phone.

## Project description

### Inspiration
Picture a school librarian in 1990. She has a Mac, an afternoon, and a reading chart on the wall. With HyperCard she can build a small tool that adds up pages read, and give it to the teacher next door on a floppy disk. Today the same librarian is told to find an app, make an account, and accept someone else's idea of her problem. We wanted that afternoon back, with one change: today's computer is the phone in her pocket, and a friend should be able to open her tool with no signal and no install.

### What it does
PocketStack is a HyperCard-style player and editor that runs in the browser.
- You make a stack of cards with buttons, text, fields and pictures. Tap Edit, add things, drag them around.
- Buttons run PocketTalk, a small script language (about 15 commands) that reads like English. Mistakes show with line numbers while you type.
- Build behavior with plain steps, no code: Props has an Actions list. Add steps like "Go to the next card", "Add 1 to a counter", "If ... otherwise", "Copy my answers to the clipboard" or "Open a web link" (it always asks first). The app writes the script behind the scenes, and the text script stays under Advanced. Scripts the builder cannot show are left untouched and marked as custom.
- Backdrops are scenery shared by many cards. Cards can have a color, gradient, pattern, texture or your own picture.
- There are 15 looks (Old Computer, Warm Paper, Midnight Glow and 12 more), Light, Dark or Auto, and an accent color. The look travels inside the stack.
- Menu > Export HTML saves the player and your stack as ONE file. Send it by chat. Your friend opens it, offline, and it runs. Export JSON and Import JSON move just the data.
- 13 stacks ship inside: 4 samples (Flashcards, Tiny Adventure, Reading Log, Clinic Triage), 3 starters (Quiz Maker, Mini Blog, Checklist) and 6 app ideas under Menu > Open a sample > App ideas. Each app has one idea of its own, built only from fields, buttons, counters and if/otherwise: Calm Circle (a feed that ends after 5 posts), Table for Many (group ordering with the fee split), Real Monthly Cost (rent plus commute time, with dealbreakers greyed out), Safe Ride Code (a 4-digit code the driver checks), Think Twice Cart (prices as hours of work, and Sleep on it), Trip Phrases (a 3-box memory system). Good for: quizzes, trackers, checklists, small blogs and small apps like these, all offline. Not yet: sending or collecting answers from many people, timers, sounds beyond a beep, text that scrolls (see docs/good-for.md).

### How we built it
Vanilla TypeScript and plain DOM, no framework and no runtime dependencies. Vite with vite-plugin-singlefile inlines the JavaScript, the CSS and one embedded pixel font into `dist/pocketstack.html` (272 KB, 99 KB gzipped, limit 500 KB; the 13 stacks' small pictures are inside). A build check fails if the file has an external link or is over the limit. We built it through Kiro Crew: a conductor bot that plans and checks, and worker sessions that write code, run tests and drive real browsers. The details, with what we did not use, are in the Kiro section below and in `docs/kiro-usage.md`.

### Challenges
- "Works offline on a phone" is a promise you have to test, not state. We run the built file from `file://` in Chromium, Firefox and WebKit with the network blocked and count requests.
- Fifteen looks means every control has to survive fifteen sets of borders, radii and colors. Rounded focus rings, corners and contrast are audited per look by script.
- Old browsers. Every modern feature has a fallback for Chrome and Firefox 90, Safari 14 and Samsung Internet 15, written down in `docs/browser-support.md`.
- Hostile input. On the last day we fuzzed imports and found two real bugs (below).

### Accomplishments
- One 272 KB file, zero network requests, three browser engines green.
- 145 unit and property tests, a 15-look loop, an accessibility scan with axe-core on 6 screens in 3 looks, and an offline end-to-end story test, all in `npm run check` and `npm run verify`.
- Real bugs found by the final QA pass and fixed: axe found serious accessibility errors (button names that did not match their visible text, controls nested inside controls in edit mode, an unfocusable scroll area in Help). Fuzzing found that a stack with a `null` card crashed the importer with a raw TypeError, and that an imported picture could point to a web address, which would make the page send a request when opened.

### What we learned
A small, fixed set of rules does more than a long plan: "no network", "44 px targets", "no native dropdowns", "rounded things stay rounded". Each became a check that fails loudly. Also: write the test for the thing you are afraid of, then fuzz the rest.

### What is next
Multi-user data is a stated limit (no sync). Next: a way to merge exports from many phones into one sheet, more samples written with teachers, and testing on more real devices (we tested engines on one Mac, not a shelf of phones).

## Built with
TypeScript, Vite, vite-plugin-singlefile, lightningcss, Vitest, fast-check, axe-core, Playwright (checks only), HTML, CSS, GitHub Actions, Kiro Crew, Silkscreen font (SIL OFL), original SVG illustrations drawn for the app samples (MIT).

## Testing instructions for judges
No login, no install, no network after the page loads.
1. Open https://tannu371.github.io/pocketstack/ on a phone or a desktop browser.
2. Tap **Menu > Open a sample > Reading Log**. Tap **Play**, type a name, a book and a number, tap **Add entry**.
3. Tap **Edit**, tap **+ Field**, then **+ Button**. Tap **Props**, give the button the script `on mouseUp` / `go next card` / `end mouseUp`, tap **Done**, then **Play** and tap your button.
4. Tap **Menu > Look and color**. Pick Warm Paper or Midnight Glow and a color.
5. Tap **Menu > Export HTML**. Open the downloaded file (try airplane mode). It runs and keeps the look.
6. Optional, steps instead of code: tap **Edit**, add a **Button**, tap **Props**, and use **Actions > + Add a step** (the box at the top searches, for example type `sm`). Tap **Menu > Open a sample > Starters** for Quiz Maker, Mini Blog and Checklist.
7. Optional: tap **Menu > Open a sample > App ideas > Calm Circle**, tap **Try it**, then **Next post** five times. The feed ends with "You are all caught up. Go outside."

Source and run instructions: https://github.com/tannu371/pocketstack (README). To run from source: `npm ci && npm run check && npm run build`, then open `dist/pocketstack.html`.

## Third-party and pre-existing work (disclosure)
- Silkscreen font, Copyright 2001 The Silkscreen Project Authors, SIL Open Font License 1.1, embedded (7.5 KB). License text: `src/fonts/OFL.txt`.
- Development tools only (not shipped in the page): TypeScript, Vite, vite-plugin-singlefile, lightningcss, browserslist, Vitest, fast-check, axe-core. Playwright is used for browser checks and is not a dependency.
- HyperCard is an Apple trademark; PocketStack is not affiliated with it. The name is used to describe the idea.
- All code, samples, looks and screenshots were written for this project during the hackathon (dates are in `git log`). Details: `docs/third-party.md`.

## How Kiro was used (answers in the order of the rules)

**IDE, CLI, Web and Crew.** We built it with **Kiro Crew**, the open-source persistent agent from the Kiro family (desktop app and web dashboard). A conductor bot held the goal and checked results. Worker sessions did the work: they edited files, ran `npm run check`, ran Playwright in three browser engines, and committed. We did **not** use the Kiro IDE, the Kiro CLI or Kiro Web, so we cannot honestly compare them from experience. From the Kiro docs: the IDE adds a spec editor, a hooks panel and the Correctness (property-based testing from specs) feature; the CLI shares hooks, steering and custom agents with the IDE; Web runs cloud sessions. What Crew gave us that matters for this project: sessions that persist across a long day, a work ledger the conductor reads, lessons that stick (a correction from the user becomes a rule for later sessions), and workers that can drive a browser.

**Custom agents.** `.kiro/agents/builder.md`, `reviewer.md` and `tester.md` are custom agent definitions in the current Markdown-with-front-matter format, with tool lists, `resources` (AGENTS.md, steering, skills) and `permissions` that deny pushes and recursive deletes. They were written as role definitions. The Crew sessions played those roles through Crew's own agent config, so these files were authored but not run by the Kiro IDE or CLI.

**Hooks.** `.kiro/hooks/lint-build-on-save.json` (PostFileSave: lint and build) and `tests-before-commit.json` (PreToolUse on shell: run tests before a commit) use the current `v1` hook schema. As with the agents, they were not executed by the IDE. The same check really ran on every commit through `.githooks/pre-commit` (lint and tests); the commit output in this session shows it passing.

**Spec-driven development vs vibe coding.** Honestly, most of PocketStack (format, interpreter, editor, 15 looks, backdrops) was built by prompt, small change, test, browser check, commit. That is closer to vibe coding with a strong test harness. What held it together was written memory: `AGENTS.md` and `docs/` (searchable with `npm run search`). The final hardening pass was done spec-first: `.kiro/specs/submission-hardening/` (requirements in EARS form, design, tasks) was written before the work, and tasks were ticked as they were done. The Actions builder was also spec-first: `.kiro/specs/actions-builder/` (requirements in EARS form, design, tasks) was written before its code and tasks were ticked as done, and the step model is tested with fast-check property tests (random steps to script and back to the same steps, and the script's effects against a reference). A second spec, `.kiro/specs/stack-format-v5/`, was written **after** the format existed and says so in its header; it documents behavior and did not drive it. The specs were written in the repo, not in the IDE spec editor.

**Steering.** `AGENTS.md` is the steering that every session read. `.kiro/steering/product.md`, `tech.md` and `structure.md` (inclusion: always) distill it for Kiro. Rules turned into checks: "never ship a native select" became `makeChoice` plus a lint scan and a test; "rounded corners follow the element" became a per-look audit in `scripts/verify-ui.mjs`; "no network at runtime" became a build check and a request counter in three engines.

**MCP.** `.kiro/settings/mcp.json` configures the filesystem MCP server for the repo. The build did not depend on it. The Crew sessions used their own tool servers (browser, memory, work ledger).

**Property-based testing.** `test/properties.test.ts` uses fast-check: the parser never throws on random text; anything that parses runs and fails only with a script error; arithmetic matches JavaScript; division by zero is a script error; export then import returns the same stack (JSON and HTML-embedded). On submission day we added `test/robust.test.ts` (22 tests, with fuzzing of imports). A targeted case in it found the `null` card TypeError in `validateStack`; the random fuzzers alone did not hit it. It also showed that the round-trip property had to change: a stack with a web address as a picture no longer round-trips, on purpose, because that was the second bug. The commit that introduced the first property tests (`cb06d1d`) also fixed a crash in `hide`/`show` with no object. Its message does not say the properties found it, so we do not claim that. The Kiro IDE Correctness feature was not used.

**Powers.** None. The skills in `.kiro/skills/` are plain Agent Skills, not Powers.

**Numbers.** 145 tests in 18 files. 15 looks. 3 browser engines (Chromium 158, Firefox 148, WebKit 26.4). 13 built-in stacks (4 samples, 3 starters, 6 app ideas). The `integration` branch has 76 commits at the time of writing (see `git log` for dates). Built file 272 KB (99 KB gzipped) against a 500 KB limit. Fresh clone: `npm ci`, `npm run check` and `npm run build` pass, and the rebuilt file is byte-identical to the committed one (checked on the final commit).
