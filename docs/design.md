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

## Dialogs, sheets and Help
- Every dialog has a real close button (X, 44px, in the title bar), a Done or Cancel button, Escape, a tap outside, and Android Back. Before, only Old Computer drew a fake "x" that did nothing (a `::after` on the header).
- While any dialog is open one history entry is held, so Back closes the top dialog (`openDlg`, `popstate` in `app.ts`). If history is not available Back simply leaves the page.
- The menu stays open while you work in it (add, duplicate, delete, rename, move, shared layer, background, sample preview). Only Open sample, Import, Export, New stack, Done, X, Escape or a tap outside close it.
- **Sheets** (Look and color, Color or picture of this card, Help) are bottom panels with no dimming. The card shrinks to the free space above, so a change shows at once. A sheet hides the menu under it and the menu comes back when the sheet closes.
- Help (`?` in the top bar, or Menu > Help): 8 one-line steps with an inline SVG icon, words in `src/help.ts` and `docs/help-text.md`. A one-time "New here? Tap Help" chip (key `pocketstack.helpseen`, memory fallback) sits above the bottom bar, hides itself after 15 seconds and can be dismissed.

## Accent in every look
Any accent (swatch or custom color) shows in every look in at least these places: the 4px strip under the top bar, the pressed Edit/Layer/Light-Dark buttons, the underline of card buttons, the title bar of every dialog, and the heading marks in dialogs. Neon Command also ties its glowing edge to the accent and Green Screen its text color. Text on the accent always uses `--on-accent` (black or white, at least 4.5:1). `scripts/verify-ui.mjs` applies two accents in each of the 15 looks and fails unless at least 3 of those 5 places change color.

## Light, dark and auto
Light, Dark and Auto are three buttons in the Look and color sheet. Auto follows the system setting and updates live. Midnight Glow, Neon Command and Green Screen are always dark: the buttons are disabled and the sheet says "This look is always dark." For the 12 other looks verify checks that the surface and ink colors of Light and Dark differ by at least 3:1.

## Open a sample
A grid of cards (small preview drawn from the first card with the look's own colors, name, one line, card count). Tapping a card opens it; if the current stack has changes that were not exported, a confirm comes first. Samples and their lines are in `src/samples.ts` (`SAMPLE_INFO`).

## Pictures
One chooser (`makePicker`) is used for Image properties and for card backgrounds: a big tap or drop zone with a picture icon and "Choose a picture", a thumbnail of the current picture, Replace and Remove. A plain `<input type=file accept="image/*">` inside a label, so phones offer Photos, Camera and Files, and it works from the keyboard. Pictures are shrunk to 800px.

## Card backgrounds
Menu > Color or picture of this card opens a gallery: None (the look's own paper), 10 colors plus your own, 6 gradients, 9 patterns (dots, grid, lines, graph paper, notebook, checker, stripes, night grid, night dots), 4 textures (paper, linen, grain, noise; CSS gradients and an inline SVG noise filter) and My picture (Fill, Fit inside, Repeat). "Use on all cards" copies the choice to every card. Text on a card (`--card-ink`) is chosen automatically: black or white, whichever has the higher worst-case contrast over the colors of that background (at least 4.5:1, tested for every preset and any custom color). A picture gets a white or black veil whose strength is picked from 16x16 sampled pixels so the worst pixel still gives 5:1. Buttons and fields keep their own look colors. See `src/backs.ts`.

## One picker for every choice
Never ship a native select; use the themed picker (`makeChoice` in `src/choice.ts`). `npm run lint` and `test/choice.test.ts` fail if a select element is in `src`. Two looks, one behavior: `menu` is a button with icon, label and chevron that opens a list (bottom sheet on phones, an anchored popover that flips above the button on screens 700px wide or more); `segmented` is a radio group for 5 choices or fewer. Rows are 52px, with an icon or small preview, a plain label, an optional hint, and a check mark on the chosen row (accent colored, never color alone). The list is a `<dialog>`, so Escape, tap outside and Android Back close only the list and the menu behind stays open. Keys: arrows (wrap, skip disabled), Home, End, Enter or Space, type-ahead. Focus returns to the button. ARIA: `listbox`/`option` for the list, `radiogroup`/`radio` for segmented.

## Backdrop
A backdrop is the layer behind a card; many cards can share one. The format key is still `backgrounds` (the words changed, not the file). Words: Backdrop, Just this card (a private backdrop), "Used by 5 cards".
- **Menu > Backdrop** is a picker with option cards. Each shows a live mini-preview (the backdrop's things solid, this card's things outlined on top) and "Used by N cards". Actions: Make a new backdrop, Copy this card's backdrop, Rename, Delete. Deleting asks first and moves cards to another backdrop (or Just this card); it can be undone. Next to the picker, a small diagram (card over backdrop) and two friendly lines explain it. The "What's a backdrop?" button opens a 3-step guide with the diagram and one example (a school logo).
- **Edit mode, "What am I editing?"** is one button on the right of the bottom bar. It shows "Card" with a card icon or "Backdrop" with a layers icon, and each tap flips between them. It is always 100x44px (same in both states and every look, so nothing shifts), and the Backdrop state uses the accent fill. The bottom bar is a three-column grid (`1fr auto 1fr`), so the card arrows and counter stay in the exact center in play and edit mode. There is no underline, check mark, ring or banner and no Done button. The name is "Editing: Card. Tap to edit the backdrop" (and the reverse), also its tooltip. Green Screen drops its brackets on this button and Gadget its lamp, for room. The things of the other layer are faded and cannot be selected. Tapping a faded backdrop thing shows a small "Edit backdrop" chip for a few seconds; it flips the button to Backdrop with that thing selected.
- Samples teach it: Tiny Adventure shares its scenery line, Flashcards and Reading Log share a title and buttons.
- "Color or picture of this card" (the gallery) is a different thing: the paper under everything.

## Rounded corners
Anything with a radius must have its border, outline, pseudo-elements and children follow the same radius: pseudo-elements that cover an element use `border-radius: inherit`; dialogs and the top bar clip their children (`overflow: hidden`); the object wrapper takes the control's radius so the selection ring is rounded; inner thumbnails use a concentric radius. A `clip-path` cuts a square border away, so a look that clips (Neon Command's cut corners) draws that edge itself and sets `--clip-edge: drawn`; Collage's torn edges have no border. `verify-ui` runs `cornerAudit` on every look, light and dark, and fails on a mismatch. Known limit: Safari before 16.4 draws square focus outlines on rounded elements.

## Several pictures at once
The picture chooser takes several files (tap with multi-select, drop, paste). Up to 20 at once; other files are skipped with their names listed. Each is shrunk like a single picture and read one after another, so the order stays as picked, and one bad file does not stop the rest. Choices: Image properties offer "Put them all on this card" (a tidy grid, one undo step) or "One picture per card" (new cards after this one); the background gallery offers "Use the first" or "Make a card for each". Nothing is added past about 4.2 MB of stack; a warning shows above 2.5 MB. Logic is in `src/multi.ts`.

## Bottom bar button padding

User feedback: the bottom bar buttons looked cramped. Shared tokens in `:root` (`--btn-pad-x` 12px, `--btn-pad-y` 8px, `--btn-gap` 8px, `--layer-w` 100px) now drive every `.btn`; looks may still tweak them.

| | Before | After |
|---|---|---|
| Card/Backdrop button | 76x44, padding 0, icon gap 3px, 10 to 11px label | 100x44, 12px from content to edge (border included), icon gap 6px, 11px label in every look |
| Arrows | content-sized, 9px side padding under 400px | 44x44, glyph centered (about 15px each side), Gadget lamp hidden here |
| Bar | 6px top and bottom, 6px gap under 400px | 8px top and bottom, 8px gaps, 8px to the screen edge |
| Other `.btn` (toolbar, dialog Done/Cancel, picker rows, row buttons) | 0 to 4px vertical, 9px side under 400px | 8px vertical, 12px side |

Trade-offs at 360px: the counter reads `2/5` under 380px (aria-label keeps "Card 2 of 5"), counter padding is 0 and Gadget's LCD is tighter, and Boxes' bottom bar margin is 4px instead of 8px. Green Screen shows no brackets on bottom bar buttons. `verify-backdrop.mjs` measures padding, gap, clipping, equal width, 8px gaps and centering in all 15 looks, both schemes, at 360 and 390.
- Inline favicon: `<link rel="icon" href="data:image/svg+xml,...">` in the page head (a 16x16 pixel 'P' card, under 1 KB). GitHub project sites cannot serve `/favicon.ico` (it is asked at the origin root), so this avoids that 404; `scripts/dist-rules.mjs` allows only `data:` icon links.

## Actions builder (Props dialog)
Props has an **Actions** area above a closed **Advanced: see or edit the script** section (the old textarea). Steps are cards (an icon, one plain sentence with small themed pickers, and 44 px up, down and delete buttons). **+ Add a step** opens a themed sheet (the `dialog.pick` look) grouped Recipes, Move around, Show and hide, Change things, Remember, Ask and tell, Decide, Repeat. Every choice (card, object, counter, kind of value, comparison, event) uses `makeChoice`; there is no native select. If and Repeat hold nested step lists, drawn with a left rule in the accent color. Reordering uses buttons, not drag, so it works by touch and keyboard. **Try it** runs the steps on a copy of the stack and says what happened; nothing is saved. No persistent banner: a script the builder cannot show gets one quiet note in the Actions area. Source: `src/actions.ts` (model and script writer, no DOM), `src/actionsui.ts` (the area), styles at the end of `src/style.css`. Spec: `.kiro/specs/actions-builder/`. Checks: `test/actions.test.ts`, `scripts/verify-actions.mjs`.

### Security note: open link and copy
A stack can come from a stranger, so a script never navigates on its own. `open link` is checked in the interpreter (`checkLink` in `src/script.ts`): only `http`, `https`, `mailto` and `tel`, no spaces or control characters, at most 2048 characters. The page then shows the themed confirm "This stack wants to open <site>. Open it?" with Open and Cancel, every time, with no remember option, and opens the link with `window.open(url, '_blank', 'noopener,noreferrer')`. Known limit: with `noopener` a browser always returns null, so a blocked pop-up cannot be told from an opened one; the page then only shows a hint and never navigates itself away. `open link` and `copy` stop with a plain error when run from `on openCard`, because only a tap may start them. The same code runs in an exported file. `copy` tries `navigator.clipboard.writeText`, then a hidden textarea with `document.execCommand('copy')`, then the "Copy this text" box (`#copyDlg`, selectable text and a Select all button). Try it never opens or copies: it only says what would happen.
