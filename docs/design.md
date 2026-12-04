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

Known weak spots: Clean Paper, Flat Color and Cards & Shadows are close cousins; Frosted Glass, Water Drops and Northern Lights differ mostly in page background. Text contrast is tested for the hex tokens only; translucent fills are not measured.

## Tokens (CSS variables, `:root`)
`--paper --paper-2 --surface --ink --ink-soft --accent --on-accent --focus --border --shadow --radius --touch --space --font-ui --font-display --font-mono`

## Layout
Header (title, Edit/Play, Menu), tool bar (edit only, scrolls sideways), the card (fixed 360x560 logical stage, scaled to fit, down to 360px wide screens), bottom card navigation. Dialogs use `<dialog>`.

## Interaction
Play: tap buttons; swipe left/right or use arrow keys to change cards. Edit: tap to select, drag to move, round handle to resize, double-tap or Props for the script, arrow keys nudge the selected object.
