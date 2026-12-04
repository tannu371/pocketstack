# Design

## Look: paper and ink, retro-Mac, modern touch
- **Paper and ink.** Warm cream paper (`--paper`, `--surface`) with near-black ink (`--ink`). It reads like a 1989 Mac screen without harsh white. Ink on paper is above 14:1 contrast; accent on paper above 7:1.
- **Retro-Mac details.** 2px ink borders, hard (non-blurred) offset shadows, small corner radius, a graph-paper grid in edit mode. Buttons "press" by moving into their shadow.
- **Modern touch.** Every control is at least 44x44px (`--touch`). Objects cannot be resized below 44px in the editor. The resize handle is 32px with a larger invisible hit area.
- **Fonts.** UI and card body text use the system fonts. Titles, the card counter, dialog headings and stack buttons use **Silkscreen Bold** (`--font-pixel`), a pixel/bitmap font embedded as a base64 woff2 (latin subset, 7.5 KB) from `src/fonts/silkscreen-700.woff2`. Falls back to `--font-display` (Chicago/Geneva/Monaco, then system monospace) if the font fails to load. Card text objects keep `--font-display` so long paragraphs stay readable.
  - **License:** Silkscreen is Copyright 2001 The Silkscreen Project Authors (https://github.com/googlefonts/silkscreen), licensed under the SIL Open Font License 1.1. The license text is in `src/fonts/OFL.txt`. The font file came from the npm package `@fontsource/silkscreen` 5.3.0 (not a dependency; copied once). The OFL allows embedding in software; the font is not sold alone and keeps its name.
- **Dark mode.** Follows `prefers-color-scheme`; Menu > Theme cycles auto/light/dark. Dark uses warm charcoal paper, cream ink, amber accent.
- **Reduced motion.** The card slide animation is declared only inside `prefers-reduced-motion: no-preference`. The only other motion is the button press offset.

## Tokens (CSS variables, `:root`)
`--paper --paper-2 --surface --ink --ink-soft --accent --on-accent --focus --border --shadow --radius --touch --space --font-ui --font-display --font-mono`

## Layout
Header (title, Edit/Play, Menu), tool bar (edit only, scrolls sideways), the card (fixed 360x560 logical stage, scaled to fit, down to 360px wide screens), bottom card navigation. Dialogs use `<dialog>`.

## Interaction
Play: tap buttons; swipe left/right or use arrow keys to change cards. Edit: tap to select, drag to move, round handle to resize, double-tap or Props for the script, arrow keys nudge the selected object.
