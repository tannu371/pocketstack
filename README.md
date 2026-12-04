# PocketStack

A tiny HyperCard for your phone. Build a stack of cards with buttons, text, fields and pictures. Hand it to a friend as **one `.html` file**. It works offline, with no install.

## Use it
1. Open `dist/pocketstack.html` (double-click on a computer, or open it from your phone's Files app or a chat).
2. It opens a sample stack. Open **Menu > Open a sample** and tap a card to try *Flashcards*, *Tiny Adventure*, *Reading Log* (a classroom reading tracker with a running total) or *Clinic Triage* (a 6-card field notebook). Tap **?** at any time for a short Help.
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
Commands: `go next/previous card`, `go to card 3`, `show`/`hide`, `set ... of ... to`, `put ... into`, `play beep`, `ask`, `answer`, `global`, `if/else`, `repeat`. Variables are shared by all cards and saved with the stack. Full list: `docs/script-language.md`.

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
`npm run verify` drives the built file in Chrome at 390x844 and writes screenshots to `shots/` (needs `PLAYWRIGHT_CORE` pointing at a playwright-core install). To run tests before every commit: `git config core.hooksPath .githooks`.
See `AGENTS.md` and `docs/`.

## Browsers
Chrome, Edge, Firefox, Safari (macOS and iOS 14+), Samsung Internet and Android WebView, with touch, mouse and keyboard. Fallbacks and test results: `docs/browser-support.md`.
