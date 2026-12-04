# Stack format (v4)

A stack is JSON. Exports embed it in `<script type="application/json" id="stack-data">` (with `<` escaped as `\u003c`), or save it as `.stack.json`.

```json
{ "v": 4, "name": "My Stack", "vars": { "total": 0 }, "theme": { "look": "squishy", "accent": "#2fc7a0" },
  "backgrounds": [ { "id": "b1", "name": "Background 1", "objects": [] } ],
  "cards": [ { "id": "c1", "name": "Card 1", "bg": "b1", "objects": [], "back": { "t": "preset", "id": "dots" } } ] }
```

- `vars`: script variables, an object of name -> text, number or true/false. Saved with the stack (storage, HTML export, JSON export).
- `theme` (optional): `{ look, accent? }`. `look` is a look id from `src/themes.ts` (old ids are migrated, unknown ids become the default look), `accent` is `#rrggbb`. It wins over the viewer's saved look on open. Older stacks without it load unchanged.
- `back` (optional, on a card): the card's own backdrop, drawn under its objects. No `back` means None (the look's own paper). One of `{ t: 'color', color: '#rrggbb' }`, `{ t: 'preset', id }` (an id from `PRESETS` in `src/backs.ts`: colors, gradients, patterns, textures), or `{ t: 'image', src, fit: 'cover'|'contain'|'tile', ink: '#000000'|'#ffffff', veil: 0..0.9 }` where `src` must be a `data:image/(png|jpeg|webp|gif);base64,...` URI. Anything else is dropped on load (`cleanBack`). Text on the card uses a color picked from the background so it stays readable (4.5:1).
- Version history: v4 added the card `back`. v3 added `theme`. v2 added `vars`. v1 files still load: `normalizeStack` upgrades them to v2 with empty `vars`.
- Card size is fixed: 360 x 560 logical pixels. The player scales it to fit.
- Backgrounds hold objects shared by every card that uses them (drawn under card objects).
- Object: `{ id, type, name, x, y, w, h, text, src, visible, script }`.
  - `type`: `button` (text = label), `field` (text = current value, editable in play), `text` (static), `image` (`src` = data URI).
  - `x y w h` are numbers; the editor keeps w,h >= 44.
  - `script`: PocketTalk source, see script-language.md.
- Validation (`validateStack`): version is 1, 2, 3 or 4, `vars` (if present) is an object of text/number/boolean values, at least one background and card, each card's `bg` exists, object types known, x/y/w/h numeric. `normalizeStack` fills missing `id/name/text/src/script` and `visible` (default true).
- Images are downscaled to at most 800px and stored as JPEG/PNG data URIs.
- Storage: localStorage key `pocketstack.v1` (key name unchanged) holds `{stack, cur}`.
