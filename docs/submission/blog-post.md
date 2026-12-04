# Bringing HyperCard back as one HTML file, with Kiro Crew

*Written for the Kiroween 2026 hackathon, Resurrection category. Code: https://github.com/tannu371/pocketstack. Try it: https://tannu371.github.io/pocketstack/.*

Picture a school librarian in 1990. She has a Mac, an afternoon and a reading chart on the wall. With HyperCard she builds a small tool that adds up pages read, and hands it to the teacher next door. Today she is told to find an app and make an account. I wanted that afternoon back, so I built PocketStack: a HyperCard-style player and editor that runs in the browser and ships what you make as one `.html` file. Your friend opens it on a phone, offline, with nothing to install.

## The rules came first

Before any feature, I wrote down rules that a build could enforce:

- One file, 500 KB or less, no external link. The build fails otherwise. Today the file is 272 KB (99 KB gzipped), because the 13 built-in stacks and their small pictures are inside.
- No network at runtime. No fetch, no CDN, no web fonts.
- It must work at 360 px wide, with touch targets of at least 44 px and no hover-only features.
- No native dropdowns, and anything drawn on a rounded element keeps the same radius.

These went into `AGENTS.md` and later into `.kiro/steering/`. Every session read them. The useful part is that each rule became a check. "No native dropdown" is a lint scan and a test. "Rounded things stay rounded" is an audit that runs in all 15 looks.

## Who built it

I built it through Kiro Crew, not the Kiro IDE or the Kiro CLI. I want to be exact about that, because the hackathon asks. A conductor bot held the goal and checked results. Worker sessions did the work: they edited TypeScript, ran `npm run check`, drove Chromium, Firefox and WebKit with Playwright, and committed. The git history, all dated 2026-12-04, is the work log.

What helped most was not the typing. It was that a correction stuck. When I said once that dropdowns should never be native, that became a lesson the next sessions followed, and then a test so it could not come back.

## Vibe coding with a harness, then a real spec

Most of PocketStack was made by prompt, small change, test, browser check, commit. That is vibe coding, with a strong test harness. I will not call it spec-driven.

For the last day I did it differently. I wrote `.kiro/specs/submission-hardening/` first: requirements in EARS form ("WHEN a stack is exported as HTML and that file is opened with empty browser storage THE SYSTEM SHALL play the stack and keep its look"), a design, and a task list. Then I did the tasks and ticked them. I also wrote a second spec, `stack-format-v5`, for the format and script language that already existed. Its header says it documents existing behavior and did not drive it. A spec that pretends to be older than the code is worse than no spec.

## What the final pass found

Two kinds of checks found real bugs in code I thought was done.

**axe-core** ran on six screens (play, edit, menu, look sheet, sample picker, Help) in three looks. It reported serious errors: look tiles and layer pickers whose accessible name did not match the visible text, edit-mode objects that nested a focusable control inside another control, and a scrolling Help list that keyboard users could not reach. All fixed, and the scan now runs in `npm run verify` for each browser engine.

**Fuzzing the importer** found two more. A stack file with `null` where a card should be crashed with a raw TypeError, and the message that reached the user was "Cannot read properties of null". And a picture whose source was a web address was accepted as is, so opening an imported file could make the page send a request. That breaks the one promise the project is built on. Pictures are now data URIs or nothing, and the format doc says so. The random fuzzers did not find the `null` card. A hand-picked case did, so a few nasty examples still matter next to properties.

## Property tests

`fast-check` checks that the parser never throws on random text, that anything that parses only fails with a script error, and that export then import gives back the same stack. When I changed the picture rule, the round-trip property failed, because its generator made random strings for pictures. I changed the generator on purpose.

## What I did not use

I did not use Kiro Powers. I did not run the `.kiro` hooks and agents in the Kiro IDE; I wrote them in the current formats (v1 JSON hooks, Markdown agents with front matter), and the same lint-and-test check ran on every commit through a plain git hook. I tested engines on one Mac, not a shelf of real phones. The write-up in `docs/kiro-usage.md` lists each of these.

## Try it

Open the live link, tap Menu, Open a sample, Reading Log. Tap Edit, add a field and a button, write three lines of PocketTalk, and tap Export HTML. You get one file. Put your phone in airplane mode and open it.

Numbers: 145 tests, 15 looks, 3 browser engines, 13 built-in stacks (4 samples, 3 starters, 6 app ideas), 272 KB. A fresh clone rebuilds a byte-identical file.

HyperCard let ordinary people make software for their own community. It should still be that easy.
