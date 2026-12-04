# Requirements: submission hardening

> **How and when this was written.** Written on 2026-12-04, after the feature work was done and before the final hardening pass, by a Kiro Crew worker session. It is a feature spec in the Requirements-First shape and it drove the hardening work listed in `tasks.md`. It was written in the repo, not in the Kiro IDE spec editor, and was not reviewed through the IDE's review flow. Earlier PocketStack features were not built from specs.

## Introduction
PocketStack ships as one HTML file that must open offline on a phone. This spec covers the last checks before submission: that the file stands alone, opens with no install, is usable at phone width, is accessible, and fails kindly on bad input.

## Requirements

### R1. Offline, single file
**User story:** As a friend who receives a stack, I want one file that works with no signal, so that I need nothing else.
1. WHEN `npm run build` finishes THE SYSTEM SHALL produce `dist/pocketstack.html` as the only file in `dist/`, at most 500 KB, with no external URL in it.
2. WHEN the built file is opened from `file://` in Chromium, Firefox or WebKit with all network blocked THE SYSTEM SHALL show the first card with zero console errors and zero network requests.
3. WHEN a stack is exported as HTML and that file is opened with empty browser storage THE SYSTEM SHALL play the stack and keep its look and accent color.
4. WHEN a stack is exported as JSON and imported again THE SYSTEM SHALL give back an equal stack.

### R2. Install-free run
1. THE SYSTEM SHALL run from `dist/pocketstack.html` with no build step, server, account or package install.
2. WHEN a fresh clone runs `npm ci`, `npm run check` and `npm run build` THE SYSTEM SHALL pass, and the rebuilt file SHALL be reported as identical to or different from the committed `dist/pocketstack.html`.
3. WHEN code is pushed to `main` THE SYSTEM SHALL have a workflow that builds and deploys the single file to GitHub Pages as `index.html`.

### R3. Phone usability
1. WHEN the page is 360 px or 390 px wide THE SYSTEM SHALL show no sideways scroll in play mode, edit mode, the menu, the look sheet, the sample picker or Help.
2. THE SYSTEM SHALL give every touch target at least 44 px height and width.
3. THE SYSTEM SHALL work without hover.

### R4. Accessibility
1. WHEN axe-core runs on play mode, edit mode, the menu, the look sheet, the sample picker and Help in Old Computer, Warm Paper and Midnight Glow THE SYSTEM SHALL report zero violations of impact `serious` or `critical`.
2. THE SYSTEM SHALL show a visible focus ring and let keyboard users reach every button in play mode.
3. WHEN `prefers-reduced-motion` is set THE SYSTEM SHALL stop animation.

### R5. Error handling
1. IF an imported file is not JSON THEN THE SYSTEM SHALL show a plain-language message and keep the current stack.
2. IF an imported stack has a wrong or unsupported version, a wrong shape, or a file larger than 12 MB THEN THE SYSTEM SHALL reject it with a plain-language message and keep the current stack.
3. WHEN a picture of 6 MB (a normal phone photo) is chosen THE SYSTEM SHALL shrink and use it without freezing; IF a file cannot be decoded as a picture THEN THE SYSTEM SHALL say so in plain words.
4. IF the browser storage is full or blocked THEN THE SYSTEM SHALL tell the user once that saving is off and say how to keep the work (Export).
5. WHEN any of the above happens THE SYSTEM SHALL log no uncaught exception.

### R6. Repo and rules
1. THE REPOSITORY SHALL contain an MIT `LICENSE`, `.kiro/` (not ignored), this spec, run instructions, and third-party notices.
