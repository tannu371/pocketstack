# PocketStack

**HyperCard, resurrected: build a small app on your phone and hand it to a friend as one `.html` file.** It works offline, with no install, no account and no server.

![Contact sheet of the 15 looks](docs/screenshots/contact-sheet.png)

## Try it in 30 seconds
1. Open the live demo: **https://tannu371.github.io/pocketstack/** (or open `dist/pocketstack.html` from this repo; no server needed).
2. Tap **Menu > Open a sample > Reading Log**, then tap **Play** and add an entry.
3. Tap **Edit**, add a Field and a Button, give the button a script, and tap **Menu > Look and color** to pick one of 15 looks.
4. Tap **Menu > Export HTML**. You get one file. Open it on any phone, even in airplane mode.

## Built with Kiro
PocketStack was built with Kiro Crew: a conductor bot plus worker sessions, with real Kiro steering, hooks, custom agents, skills, MCP config and specs in [`.kiro/`](.kiro/). What was used, what was not, and where to verify each claim: [`docs/kiro-usage.md`](docs/kiro-usage.md).

## Features
- Cards with buttons, text, fields and pictures. Swipe, tap, type. Undo and redo.
- Backdrops: scenery shared by many cards. Color, gradient, pattern, texture or your own picture.
- 15 looks (Old Computer, Warm Paper, Midnight Glow and 12 more), Light, Dark or Auto, and an accent color.
- PocketTalk, a small script language (about 15 commands) with line-numbered error messages.
- Actions: build what a button does from plain steps (go to a card, show or hide, counters, if/otherwise, repeat, copy, open a link) with no code. The script is written behind the scenes and stays editable under Advanced.
- Samples, starters and six app ideas: 4 samples (Flashcards, Tiny Adventure, Reading Log, Clinic Triage), 3 starters (Quiz Maker, Mini Blog, Checklist) and 6 phone-style apps, each with one idea of its own. What it is good for, and what not yet: [`docs/good-for.md`](docs/good-for.md). The six apps: [`docs/apps.md`](docs/apps.md).
- Samples, starters and six app ideas: 4 samples (Flashcards, Tiny Adventure, Reading Log, Clinic Triage), 3 starters (Quiz Maker, Mini Blog, Checklist) and 6 phone-style apps, each with one idea of its own. What it is good for and what not yet: [`docs/good-for.md`](docs/good-for.md). The six apps: [`docs/apps.md`](docs/apps.md).
- Export to one HTML file (player and stack inside), or to JSON and back.
- No network at runtime: the build fails on any external link, and the deploy config sets a Content-Security-Policy that blocks all requests.
- Mobile first (works at 360px, touch targets of 44px or more), keyboard friendly, themed pickers instead of native dropdowns, `prefers-reduced-motion` and `prefers-color-scheme` honored.

## Screenshots
| Play | Edit | Backdrop |
|---|---|---|
| ![Play mode](docs/screenshots/play.png) | ![Edit mode](docs/screenshots/edit.png) | ![Backdrop picker](docs/screenshots/backdrop.png) |

| Image chooser | Sample picker | Help |
|---|---|---|
| ![Image chooser](docs/screenshots/image-chooser.png) | ![Sample picker](docs/screenshots/sample-picker.png) | ![Help](docs/screenshots/help.png) |
| ![Actions builder](docs/screenshots/actions-builder.png) | ![Step picker](docs/screenshots/actions-picker.png) | |

Phone width: `docs/screenshots/phone-360.png`, `docs/screenshots/phone-390.png`.

## Use it (full tour)
1. Open `dist/pocketstack.html` (double-click on a computer, or open it from your phone's Files app or a chat).
2. It opens a sample stack. Open **Menu > Open a sample** and tap a card to try *Flashcards*, *Tiny Adventure*, *Reading Log* (a classroom reading tracker with a running total) or *Clinic Triage* (a 6-card field notebook). Below them are three Starters (*Quiz Maker*, *Mini Blog*, *Checklist*) and six App ideas (*Calm Circle*, *Table for Many*, *Real Monthly Cost*, *Safe Ride Code*, *Think Twice Cart*, *Trip Phrases*). Tap **?** at any time for a short Help.
3. **Play:** tap buttons. Swipe left or right (or use the arrow buttons or keys) to change cards.
4. **Edit:** tap **Edit**. Add a Button, Field, Text or Image. Drag to move. Drag the round handle to resize. Double-tap an object, or tap **Props**, to set its name, text, position and script.
5. **Cards:** Menu has Add, Duplicate, Delete, Rename and Move for cards (the menu stays open while you work), **Backdrop** (the layer behind a card that many cards can share: pick Just this card or a named backdrop, with live previews and "Used by N cards"; a "What's a backdrop?" guide explains it), **Color or picture of this card** (colors, gradients, patterns, textures or your own picture; "Use on all cards"), and Make, Copy, Rename and Delete for backdrops. In Edit mode, **What am I editing?** is one button on the right of the bottom bar that flips between Card and Backdrop on each tap; things of the other layer are faded.
   **Pictures:** pick several at once (up to 20): put them all on the card in a grid, or make one card per picture. **Pickers:** every choice uses one themed picker (no native dropdowns). **Rounded corners** follow their element in every look.
6. **Undo / Redo** are in the tool bar. Your work saves automatically in this browser (localStorage).

## Looks and colors
Menu > Look and color (a sheet that leaves the card visible) picks Light, Dark or Auto and one of 15 looks (Old Computer, Tidy Boxes, Clean Grid, Warm Paper, Gadget Panel, Midnight Glow, Floating Glass, Neon Command, Chunky Outline, Squishy Toy, Sketchbook, Cutout Collage, Shiny 2000, Green Screen, Cinema Scroll) and an accent color that shows in every look (Midnight Glow, Neon Command and Green Screen are always dark). The choice is saved in the browser and inside the stack, so an exported file opens with the same look. Details: `docs/design.md`.

## Scripts
```
on mouseUp
  ask "What is your name?"
  put "Hello, " & it into text "Story"
  go next card
end mouseUp
```
Commands: `open link`, `copy`, `go next/previous card`, `go to card 3`, `show`/`hide`, `set ... of ... to`, `put ... into`, `play beep`, `ask`, `answer`, `global`, `if/else`, `repeat`. Variables are shared by all cards and saved with the stack. Full list: `docs/script-language.md`.

## Share it
Menu > **Export HTML** saves your stack as a single `.html` file (the player and your stack data are inside). Send that file by chat, email or AirDrop. On a phone, **Share file** appears when the browser supports it. Your friend opens it and can play right away. They can also tap Edit to change their own copy; to keep changes they export again. **Export JSON** / **Import JSON** (the file ends in `.stack.json`) move just the stack data, including saved variables.

Notes: the saved copy in a browser is per browser and per file location, so export to keep a safe copy. Some in-app browsers block the pop-up boxes used by `ask`/`answer`; open the file in Safari or Chrome.

## Develop
Needs Node 18+ and `npm install` (dev tools only: TypeScript, Vite, Vitest, fast-check; nothing ships in the page except our own code). The app is vanilla TypeScript and DOM, no framework.
```
npm run lint     # tsc --noEmit (src strict, tests relaxed) + no-network checks
npm test         # vitest run: unit tests + fast-check property tests
npm run build    # vite + vite-plugin-singlefile -> dist/pocketstack.html, then checks it is one file <= 500 KB with no external references
npm run check    # all three
npm run search -- "touch targets"   # search docs/
```
`npm run verify` drives the built file in Chromium, Firefox and WebKit at 390x844: the 15-look loop, axe-core accessibility scans, an offline end-to-end story (sample, edit, script, export HTML, reopen it with empty storage, JSON round trip, bad imports, a 6 MB picture, full storage). It writes scratch output to `shots/` (git-ignored) and needs `PLAYWRIGHT_CORE` pointing at a playwright-core install (not a dependency). `node scripts/screenshots.mjs` rebuilds `docs/screenshots/`. To run tests before every commit: `git config core.hooksPath .githooks`.
See `AGENTS.md` and `docs/`.

## Browsers
Chrome, Edge, Firefox, Safari (macOS and iOS 14+), Samsung Internet and Android WebView, with touch, mouse and keyboard. Fallbacks and test results: `docs/browser-support.md`.

## License
MIT, see [`LICENSE`](LICENSE). Third-party notices (Silkscreen font, SIL OFL 1.1): [`docs/third-party.md`](docs/third-party.md).
