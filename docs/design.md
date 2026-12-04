# Design

## Look: paper and ink, retro-Mac, modern touch
- **Paper and ink.** Warm cream paper (`--paper`, `--surface`) with near-black ink (`--ink`). It reads like a 1989 Mac screen without harsh white. Ink on paper is above 14:1 contrast; accent on paper above 7:1.
- **Retro-Mac details.** 2px ink borders, hard (non-blurred) offset shadows, small corner radius, a graph-paper grid in edit mode. Buttons "press" by moving into their shadow.
- **Modern touch.** Every control is at least 44x44px (`--touch`). Objects cannot be resized below 44px in the editor. The resize handle is 32px with a larger invisible hit area.
- **Fonts.** UI uses the system font. Display text (titles, card text, stack buttons) uses `--font-display`: Chicago/Geneva/Monaco if installed, else a system monospace, bold with a small text-shadow and wide letter spacing. We chose CSS-only over a base64 bitmap font: no font file with a verified license was available offline, and it keeps the file small. A base64 `@font-face` can be added in `src/style.css` and named first in `--font-display`.
- **Dark mode.** Follows `prefers-color-scheme`; Menu > Theme cycles auto/light/dark. Dark uses warm charcoal paper, cream ink, amber accent.
- **Reduced motion.** The card slide animation is declared only inside `prefers-reduced-motion: no-preference`. The only other motion is the button press offset.

## Tokens (CSS variables, `:root`)
`--paper --paper-2 --surface --ink --ink-soft --accent --on-accent --focus --border --shadow --radius --touch --space --font-ui --font-display --font-mono`

## Layout
Header (title, Edit/Play, Menu), tool bar (edit only, scrolls sideways), the card (fixed 360x560 logical stage, scaled to fit, down to 360px wide screens), bottom card navigation. Dialogs use `<dialog>`.

## Interaction
Play: tap buttons; swipe left/right or use arrow keys to change cards. Edit: tap to select, drag to move, round handle to resize, double-tap or Props for the script, arrow keys nudge the selected object.
