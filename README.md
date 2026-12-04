# PocketStack

A tiny HyperCard for your phone. Build a stack of cards with buttons, text, fields and pictures. Hand it to a friend as **one `.html` file**. It works offline, with no install.

## Use it
1. Open `dist/pocketstack.html` (double-click on a computer, or open it from your phone's Files app or a chat).
2. It opens a sample stack. Open **Menu > Open a sample** to try *Flashcards* or *Tiny Adventure*.
3. **Play:** tap buttons. Swipe left or right (or use the arrow buttons or keys) to change cards.
4. **Edit:** tap **Edit**. Add a Button, Field, Text or Image. Drag to move. Drag the round handle to resize. Double-tap an object, or tap **Props**, to set its name, text, position and script.
5. **Cards:** Menu has Add, Duplicate, Delete, Rename and Move for cards, and New or Rename for backgrounds. The **Layer** button chooses whether you edit the card or its shared background.
6. **Undo / Redo** are in the tool bar. Your work saves automatically in this browser (localStorage).

## Scripts
```
on mouseUp
  ask "What is your name?"
  put "Hello, " & it into text "Story"
  go next card
end mouseUp
```
Commands: `go next/previous card`, `go to card 3`, `show`/`hide`, `set ... of ... to`, `put ... into`, `play beep`, `ask`, `answer`, `if/else`, `repeat`. Full list: `docs/script-language.md`.

## Share it
Menu > **Export HTML** saves your stack as a single `.html` file (the player and your stack data are inside). Send that file by chat, email or AirDrop. On a phone, **Share file** appears when the browser supports it. Your friend opens it and can play right away. They can also tap Edit to change their own copy; to keep changes they export again. **Export .json** / **Import stack** move just the stack data.

Notes: the saved copy in a browser is per browser and per file location, so export to keep a safe copy. Some in-app browsers block the pop-up boxes used by `ask`/`answer`; open the file in Safari or Chrome.

## Develop
Needs Node 18+. No dependencies.
```
npm run lint     # syntax + no-network checks
npm test         # interpreter and stack-format tests
npm run build    # writes dist/pocketstack.html
npm run search -- "touch targets"   # search docs/
```
`npm run verify` drives the built file in Chrome at 390x844 and writes screenshots to `shots/` (needs `PLAYWRIGHT_CORE` pointing at a playwright-core install). To run tests before every commit: `git config core.hooksPath .githooks`.
See `AGENTS.md` and `docs/`.
