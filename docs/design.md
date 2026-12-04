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

| Plain name | id | Based on |
|---|---|---|
| Old Computer (default) | retro | 90s desktop OS, Win95, Classic Mac, pixel art |
| Tidy Boxes | boxes | Bento grid, Flat 2.0, Material |
| Clean Grid | grid | Swiss / typographic grid, minimalism, monochrome |
| Warm Paper | warm | Warm editorial, magazine, archival, Japandi |
| Gadget Panel | gadget | Industrial hardware UI, skeuomorphism, functionalist |
| Midnight Glow | glow | Obsidian / dark SaaS glow, OLED dark, aurora (always dark) |
| Floating Glass | glass | Spatial / liquid glass, glassmorphism, holographic |
| Neon Command | neon | Cyberpunk / tactical HUD (always dark) |
| Chunky Outline | chunky | Neubrutalism, vibrant block, Memphis, anti-design |
| Squishy Toy | toy | Claymorphism / 3D toy, neumorphism, gamified UI |
| Sketchbook | sketch | Hand-drawn, doodle, sticker UI |
| Cutout Collage | collage | Zine, maximalism, acid graphics |
| Shiny 2000 | shiny | Y2K / Frutiger Aero gloss, vaporwave |
| Green Screen | terminal | Terminal / ASCII TUI, cassette futurism / CRT (always dark; text follows the accent) |
| Cinema Scroll | cinema | Scrollytelling / 3D, isometric 3D, kinetic type (CSS 3D only, no WebGL; flat without 3D support or with reduced motion) |

Old look ids from earlier versions (saved in the browser or in a stack) are mapped by `LOOK_MIGRATION` in `src/themes.ts`: paper to retro, squishy and pillow to toy, blocks and chunky to chunky, reallife to gadget, clean to grid, boxes/flat/cards to boxes, frosted and drops to glass, aurora and midnight to glow, shiny to shiny, neon to neon, layers to cinema. Unknown ids become Old Computer.

The 15 are told apart by shape, type and surface: grid tiles, hairlines, serif paper, LED panel, black glow, blurred glass, clipped HUD, thick outlines, clay, wobbly pen, torn paper, gel gloss, terminal text, 3D camera.

## Disabled controls
A disabled button has no fill, no shadow and a 2px dashed border in the text color, so it reads as "not available" by shape, not by fading. Text keeps at least 3:1 (it uses `--ink-soft`, or `--bar-ink` inside bars). Opacity is not used.

## Measured text contrast
`npm run verify` (`scripts/contrast-audit.mjs`) measures the real rendered contrast of every piece of text in every look and scheme at 390x844: it hides all text, takes a screenshot, samples the pixels under each text box (translucent panels, gradients, blur and highlights included), and compares them with the real text color (alpha and opacity applied; the worst 2% of pixels are ignored for anti-aliasing). Views: play, edit (disabled tools), menu (scrolled and not), look sheet. It fails below 4.5:1 for body text and 3:1 for large text (24px, or 18.66px bold) and disabled controls. Objects dimmed on purpose in edit mode (`.dim`, `.hidden-obj`) are skipped. Numbers below come from Chromium; the same audit runs in each installed engine (see `docs/browser-support.md`).

| Look | Scheme | Lowest body text | Lowest large text / disabled | Weakest element |
|---|---|---|---|---|
| Old Computer | light | 6.25:1 | 6.25:1 | menu h3 "Stack" |
| Old Computer | dark | 7.13:1 | 7.17:1 | look sheet #lookH "Look and color" |
| Tidy Boxes | light | 6.02:1 | 5.62:1 | menu button.btn "Close" |
| Tidy Boxes | dark | 7.61:1 | 7.61:1 | menu button.btn "Close" |
| Clean Grid | light | 4.96:1 | 7.39:1 | menu button.btn "Close" |
| Clean Grid | dark | 7.38:1 | 8.9:1 | menu button.btn "Close" |
| Warm Paper | light | 6.32:1 | 5.76:1 | menu button.btn "Close" |
| Warm Paper | dark | 7.86:1 | 6.94:1 | menu h3 "Cards and backgrounds" |
| Gadget Panel | light | 5.28:1 | 5.72:1 | menu button.btn "Close" |
| Gadget Panel | dark | 6.29:1 | 6.29:1 | menu h3 "Cards and backgrounds" |
| Midnight Glow | dark | 7.59:1 | 8.98:1 | menu button.btn "Close" |
| Floating Glass | light | 6.86:1 | 6.51:1 | menu button.btn "Close" |
| Floating Glass | dark | 9.51:1 | 7.96:1 | play #counter "1 / 2" |
| Neon Command | dark | 11.48:1 | 8.56:1 | menu h3 "Cards and backgrounds" |
| Chunky Outline | light | 5.14:1 | 8.52:1 | menu button.btn "Close" |
| Chunky Outline | dark | 6.27:1 | 6.27:1 | play #title "Reading Log" |
| Squishy Toy | light | 6.67:1 | 4.9:1 | menu button.btn "Close" |
| Squishy Toy | dark | 5.43:1 | 5.94:1 | edit button.btn "+ Text" |
| Sketchbook | light | 4.82:1 | 5.78:1 | menu button.btn "Close" |
| Sketchbook | dark | 6.7:1 | 6.29:1 | play #menuBtn "Menu" |
| Cutout Collage | light | 5.11:1 | 7.12:1 | menu button.btn "Close" |
| Cutout Collage | dark | 5.26:1 | 7.9:1 | play #title "Reading Log" |
| Shiny 2000 | light | 7.85:1 | 5.61:1 | menu #exportJsonBtn "Export JSON (.stack.json" |
| Shiny 2000 | dark | 5.34:1 | 6.81:1 | play #modeBtn "Edit" |
| Green Screen | dark | 9.62:1 | 7.48:1 | menu h3 "Cards and backgrounds" |
| Cinema Scroll | light | 5.04:1 | 7.02:1 | menu button.btn "Close" |
| Cinema Scroll | dark | 8.75:1 | 8.23:1 | menu h3 "Cards and backgrounds" |

Body text is 4.5:1 or better everywhere; large text and disabled controls are 3:1 or better. Pure helper functions are tested in `test/contrast.test.ts`.

## Tokens (CSS variables, `:root`)
`--paper --paper-2 --surface --ink --ink-soft --accent --on-accent --focus --border --shadow --radius --touch --space --font-ui --font-display --font-mono`

## Layout
Header (title, Edit/Play, Menu), tool bar (edit only, scrolls sideways), the card (fixed 360x560 logical stage, scaled to fit, down to 360px wide screens), bottom card navigation. Dialogs use `<dialog>`.

## Interaction
Play: tap buttons; swipe left/right or use arrow keys to change cards. Edit: tap to select, drag to move, round handle to resize, double-tap or Props for the script, arrow keys nudge the selected object.
