# Stack format (v5)

A stack is JSON. Exports embed it in `<script type="application/json" id="stack-data">` (with `<` escaped as `\u003c`), or save it as `.stack.json`.

```json
{ "v": 5, "name": "My Stack", "vars": { "total": 0 }, "theme": { "look": "squishy", "accent": "#2fc7a0" },
  "backgrounds": [ { "id": "b1", "name": "Background 1", "objects": [] } ],
  "cards": [ { "id": "c1", "name": "Card 1", "bg": "b1", "objects": [], "back": { "t": "preset", "id": "dots" } } ] }
```

- `vars`: script variables, an object of name -> text, number or true/false. Saved with the stack (storage, HTML export, JSON export).
- `theme` (optional): `{ look, accent? }`. `look` is a look id from `src/themes.ts` (old ids are migrated, unknown ids become the default look), `accent` is `#rrggbb`. It wins over the viewer's saved look on open. Older stacks without it load unchanged.
- `back` (optional, on a card): the card's own backdrop, drawn under its objects. No `back` means None (the look's own paper). One of `{ t: 'color', color: '#rrggbb' }`, `{ t: 'preset', id }` (an id from `PRESETS` in `src/backs.ts`: colors, gradients, patterns, textures), or `{ t: 'image', src, fit: 'cover'|'contain'|'tile', ink: '#000000'|'#ffffff', veil: 0..0.9 }` where `src` must be a `data:image/(png|jpeg|webp|gif);base64,...` URI. Anything else is dropped on load (`cleanBack`). Text on the card uses a color picked from the background so it stays readable (4.5:1).
- Version history: v5 added the optional `solo` flag on a background. v4 added the card `back`. v3 added `theme`. v2 added `vars`. v1 files still load: `normalizeStack` upgrades them to v2 with empty `vars`.
- Card size is fixed: 360 x 560 logical pixels. The player scales it to fit.
- Backgrounds hold objects shared by every card that uses them (drawn under card objects). A card can use any shared background, so a stack can have several ("Layers" in the editor, shown as Backdrop). `solo: true` marks the private, empty background of a card set to **Just this card**: it has exactly one card and no objects. `tidyLayers` (run on every load) enforces that: objects found on a solo background move onto its card, a second card on a solo background gets its own, an unused solo background is removed. Backgrounds without `solo` (all of v1 to v4) are shared. Helpers: `useCardOnly`, `useShared`, `createShared`, `renameShared`, `deleteShared` (cards that used it move to another backdrop, or become Just this card) in `src/format.ts`.
- Object: `{ id, type, name, x, y, w, h, text, src, visible, script }`.
  - `type`: `button` (text = label), `field` (text = current value, editable in play), `text` (static), `image` (`src` = data URI).
  - `src` must be `''` or a `data:image/(png|jpeg|webp|gif);base64,...` URI. Anything else (a web address, `javascript:`, SVG) is dropped to `''` on load, so opening a file never makes a network request.
  - `x y w h` are numbers; the editor keeps w,h >= 44.
  - `script`: PocketTalk source, see script-language.md.
- Import limit: `parseStack` rejects text over 12,000,000 characters (`MAX_IMPORT_CHARS`) with a plain message. Cards and backgrounds that are not objects are rejected, not crashed on.
- Validation (`validateStack`): version is 1, 2, 3, 4 or 5, `vars` (if present) is an object of text/number/boolean values, at least one background and card, each card's `bg` exists, object types known, x/y/w/h numeric. `normalizeStack` fills missing `id/name/text/src/script` and `visible` (default true).
- Images are downscaled to at most 800px and stored as JPEG/PNG data URIs.
- Storage: localStorage key `pocketstack.v1` (key name unchanged) holds `{stack, cur}`.
