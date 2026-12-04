# Look design audit

Question for each look: does a stranger recognise the style at a glance? Score 1 (no) to 5 (yes).
Method: 390x844 screenshots of play, edit, Menu and Look sheet, light and dark, on the Reading Log sample (Chromium).
Sketchbook (sketch) was changed on a separate branch (sketch-fix) and is not scored here. The scores below are the "After" column after the looks-polish merge.

| Look | Before | Main gaps | Fix | After |
|---|---|---|---|---|
| Tidy Boxes (boxes) | 3 | Card is one big tile, so it does not read as a bento grid; bento only shows inside dialogs | Menu is a true bento grid (wide accent export tiles, tall sample tile, small tiles, compact card cluster, glyph per tile); Look sheet has wide and tinted tiles; bars are floating tiles | 4 |
| Clean Grid (grid) | 4 | Hairlines good; type could be larger | not changed | 4 |
| Warm Paper (warm) | 4 | Serif and oatmeal work; no paper grain | not changed | 4 |
| Gadget Panel (gadget) | 4 | Mono labels and LEDs work; few dials | not changed | 4 |
| Midnight Glow (glow) | 3 | Light mode is plain; dark spotlight was faint and the card had no lit edge | Spotlight cone on the card, lit bar and key tops, accent under-glow | 4 |
| Floating Glass (glass) | 2 | Backdrop was a smooth gradient, so the blur had nothing to bend; panels looked like flat pale boxes; no sheen | Crisp colour orbs behind the panels, stronger blur and saturation, diagonal specular sheen on bars, keys, card and dialogs, text shadow for contrast | 4 |
| Neon Command (neon) | 3 | Light scheme was black on grey, not a HUD | Light scheme is a cyan daylight HUD with radar grid and teal edges | 4 |
| Chunky Outline (chunky) | 4 | Good | not changed | 4 |
| Squishy Toy (toy) | 4 | Good; could be puffier | not changed | 4 |
| Cutout Collage (collage) | 3 | Tape and torn edge are small; no halftone photo | Halftone dots on page and bars, tilted pink paper scrap behind the card, tape on dialog titles, sawtooth torn strip under dialog titles, Impact-style headline with a hard pink shadow | 4 |
| Old Computer (retro) | 4 | Default look, kept as is | not changed | 4 |
| Shiny 2000 (shiny) | 4 | Gel buttons good; few bubbles | not changed | 4 |
| Green Screen (terminal) | 3 | Light scheme is grey, not phosphor | Light scheme is dark green ink on pale phosphor paper with a CRT vignette | 4 |
| Cinema Scroll (cinema) | 3 | Card tilt alone reads as a shadow, not depth | Two cards stacked behind the first in real depth, spotlit floor | 4 |

Scores are my own reading of the screenshots, not a user test. Not checked: a real phone, real Safari.
