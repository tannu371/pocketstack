# Design

## Look: paper and ink, retro-Mac, modern touch
- **Paper and ink.** Warm cream paper (`--paper`, `--surface`) with near-black ink (`--ink`). It reads like a 1989 Mac screen without harsh white. Ink on paper is above 14:1 contrast; accent on paper above 7:1.
- **Retro-Mac details.** 2px ink borders, hard (non-blurred) offset shadows, small corner radius, a graph-paper grid in edit mode. Buttons "press" by moving into their shadow.
- **Modern touch.** Every control is at least 44x44px (`--touch`). Objects cannot be resized below 44px in the editor. The resize handle is 32px with a larger invisible hit area.
- **Fonts.** UI and card body text use the system fonts. Titles, the card counter, dialog headings and stack buttons use **Silkscreen Bold** (`--font-pixel`), a pixel/bitmap font embedded as a base64 woff2 (latin subset, 7.5 KB) from `src/fonts/silkscreen-700.woff2`. Falls back to `--font-display` (Chicago/Geneva/Monaco, then system monospace) if the font fails to load. Card text objects keep `--font-display` so long paragraphs stay readable.
  - **License:** Silkscreen is Copyright 2001 The Silkscreen Project Authors (https://github.com/googlefonts/silkscreen), licensed under the SIL Open Font License 1.1. The license text is in `src/fonts/OFL.txt`. The font file came from the npm package `@fontsource/silkscreen` 5.3.0 (not a dependency; copied once). The OFL allows embedding in software; the font is not sold alone and keeps its name.
- **Dark mode.** Follows `prefers-color-scheme`; Menu > Light or dark cycles auto/light/dark. Dark uses warm charcoal paper, cream ink, amber accent. Other looks define their own light and dark colors.
- **Reduced motion.** The card slide animation is declared only inside `prefers-reduced-motion: no-preference`. The only other motion is the button press offset.

## Looks and colors
Menu > **Look and color** opens a sheet with a preview tile per look, 10 named color swatches (Tomato, Sunset, Honey, Lime, Mint, Ocean, Sky, Grape, Rose, Slate), a custom color input, and a reset. Menu > **Light or dark** still cycles auto/light/dark. Midnight and Neon Control Room are always dark.

Looks are CSS-variable packs in `src/looks.css`: root `data-look="<id>"` plus `data-scheme="light|dark"`, a shared token set (color and shape tokens), and a few look-specific rules. One layout lives in `src/style.css`. The picked color sets `--accent`; `--on-accent` is black or white, whichever has more contrast (`onAccent` in `src/themes.ts`, always at least 4.5:1). The pick is saved in localStorage (`pocketstack.look`) and in the stack (`theme`), which wins on open. Northern Lights animates only under `prefers-reduced-motion: no-preference`.

| Plain name | id | Style |
|---|---|---|
| Paper & Ink | paper | Default retro-Mac |
| Squishy | squishy | Claymorphism |
| Bold Blocks | blocks | Vibrant flat blocks |
| Soft Pillow | pillow | Soft UI / neumorphism |
| Real Life | reallife | Skeuomorphism |
| Clean Paper | clean | Minimal / Swiss |
| Tidy Boxes | boxes | Bento grid |
| Flat Color | flat | Flat design |
| Cards & Shadows | cards | Material elevation |
| Frosted Glass | frosted | Glassmorphism |
| Water Drops | drops | Liquid glass |
| Northern Lights | aurora | Animated aurora glow |
| Midnight | midnight | True-black OLED dark |
| Chunky Outline | chunky | Neubrutalism |
| Shiny 2000 | shiny | Retro Y2K |
| Neon Control Room | neon | Cyberpunk HUD |
| Floating Layers | layers | Spatial / organic depth |

What sets the six near-neighbours apart:

- **Clean Paper**: airy. 1px light hairlines, wider spacing (`--space` 14px, bar and dialog padding 14-20px), serif italic titles and card text over sans buttons, transparent buttons, one accent (red, only on primary buttons).
- **Flat Color**: solid saturated fills (blue page, green bar, yellow buttons), no shadows, no borders, 2px corners, heavy uppercase type.
- **Cards & Shadows**: white cards with layered shadows, 8px corners, uppercase buttons, and the "+ Button" tool becomes a round floating action button (56px, bottom right) in edit mode.
- **Frosted Glass**: 18px blur with 38-50% translucent panels and 1px light borders. No gloss, no heavy shadows.
- **Water Drops**: pill shapes (999px), a white specular oval at the top of every button, and a cyan and pink inner glow.
- **Northern Lights**: always dark. Three blurred color bands drift behind everything (`body::before`, transform animation, still under `prefers-reduced-motion: reduce`). Panels and buttons have accent-colored glowing edges.

## Disabled controls
A disabled button has no fill, no shadow and a 2px dashed border in the text color, so it reads as "not available" by shape, not by fading. Text keeps at least 3:1 (it uses `--ink-soft`, or `--bar-ink` inside bars). Opacity is not used.

## Measured text contrast
`npm run verify` (`scripts/contrast-audit.mjs`) measures the real rendered contrast of every piece of text in every look and scheme at 390x844: it hides all text, takes a screenshot, samples the pixels under each text box (translucent panels, gradients, blur and highlights included), and compares them with the real text color (alpha and opacity applied; the worst 2% of pixels are ignored for anti-aliasing). Views: play, edit (disabled tools), menu (scrolled and not), look sheet. It fails below 4.5:1 for body text and 3:1 for large text (24px, or 18.66px bold) and disabled controls. Objects dimmed on purpose in edit mode (`.dim`, `.hidden-obj`) are skipped. Numbers below come from Chromium; the same audit runs in each installed engine (see `docs/browser-support.md`).

| Look | Scheme | Lowest body text | Lowest large text / disabled | Weakest element |
|---|---|---|---|---|
| Paper & Ink | light | 8.26:1 | 6.36:1 | menu button.btn "Close" |
| Paper & Ink | dark | 8.59:1 | 7:1 | menu button.btn "Close" |
| Squishy | light | 7.09:1 | 4.82:1 | menu button.btn "Close" |
| Squishy | dark | 6.87:1 | 5.94:1 | menu h3 "Cards and backgrounds" |
| Bold Blocks | light | 5.52:1 | 6.75:1 | menu button.btn "Close" |
| Bold Blocks | dark | 5.49:1 | 6.12:1 | play #modeBtn "Edit" |
| Soft Pillow | light | 5.62:1 | 4.03:1 | menu button.btn "Close" |
| Soft Pillow | dark | 7.04:1 | 6.08:1 | menu h3 "Cards and backgrounds" |
| Real Life | light | 7.07:1 | 5.79:1 | menu button.btn "Close" |
| Real Life | dark | 7.23:1 | 6.53:1 | menu #exportJsonBtn "Export JSON (.stack.json" |
| Clean Paper | light | 6.2:1 | 6.41:1 | menu button.btn "Close" |
| Clean Paper | dark | 7.6:1 | 7.99:1 | menu button.btn "Close" |
| Tidy Boxes | light | 6.02:1 | 5.71:1 | menu button.btn "Close" |
| Tidy Boxes | dark | 7.61:1 | 7.62:1 | menu button.btn "Close" |
| Flat Color | light | 5.27:1 | 5.27:1 | play #title "Reading Log" |
| Flat Color | dark | 6.88:1 | 6.81:1 | play #title "Reading Log" |
| Cards & Shadows | light | 7.05:1 | 5.79:1 | menu h3 "Cards and backgrounds" |
| Cards & Shadows | dark | 7.88:1 | 7.4:1 | menu h3 "Cards and backgrounds" |
| Frosted Glass | light | 5.71:1 | 6.03:1 | menu button.btn "Close" |
| Frosted Glass | dark | 7.83:1 | 6.21:1 | menu p.help "Edit mode: tap an object" |
| Water Drops | light | 5.11:1 | 5.58:1 | menu button.btn "Close" |
| Water Drops | dark | 4.65:1 | 6.93:1 | menu (scrolled) #exportJsonBtn "Export JSON (.stack.json" |
| Northern Lights | dark | 11.07:1 | 8.65:1 | look sheet h3 "Look" |
| Midnight | dark | 8:1 | 8.87:1 | menu button.btn "Close" |
| Chunky Outline | light | 5.14:1 | 8.52:1 | menu button.btn "Close" |
| Chunky Outline | dark | 6.27:1 | 6.27:1 | play #title "Reading Log" |
| Shiny 2000 | light | 5.79:1 | 5.93:1 | menu button.btn "Close" |
| Shiny 2000 | dark | 5.91:1 | 7.5:1 | menu #exportJsonBtn "Export JSON (.stack.json" |
| Neon Control Room | dark | 11.48:1 | 8.56:1 | menu h3 "Cards and backgrounds" |
| Floating Layers | light | 6.14:1 | 5.54:1 | menu button.btn "Close" |
| Floating Layers | dark | 6.88:1 | 7.28:1 | menu button.btn "Close" |

Body text is 4.5:1 or better everywhere; large text and disabled controls are 3:1 or better. Pure helper functions are tested in `test/contrast.test.ts`.

## Tokens (CSS variables, `:root`)
`--paper --paper-2 --surface --ink --ink-soft --accent --on-accent --focus --border --shadow --radius --touch --space --font-ui --font-display --font-mono`

## Layout
Header (title, Edit/Play, Menu), tool bar (edit only, scrolls sideways), the card (fixed 360x560 logical stage, scaled to fit, down to 360px wide screens), bottom card navigation. Dialogs use `<dialog>`.

## Interaction
Play: tap buttons; swipe left/right or use arrow keys to change cards. Edit: tap to select, drag to move, round handle to resize, double-tap or Props for the script, arrow keys nudge the selected object.
