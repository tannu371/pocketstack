# Stack format (v1)

A stack is JSON. Exports embed it in `<script type="application/json" id="stack-data">` (with `<` escaped as `\u003c`), or save it as `.stack.json`.

```json
{ "v": 1, "name": "My Stack",
  "backgrounds": [ { "id": "b1", "name": "Background 1", "objects": [] } ],
  "cards": [ { "id": "c1", "name": "Card 1", "bg": "b1", "objects": [] } ] }
```

- Card size is fixed: 360 x 560 logical pixels. The player scales it to fit.
- Backgrounds hold objects shared by every card that uses them (drawn under card objects).
- Object: `{ id, type, name, x, y, w, h, text, src, visible, script }`.
  - `type`: `button` (text = label), `field` (text = current value, editable in play), `text` (static), `image` (`src` = data URI).
  - `x y w h` are numbers; the editor keeps w,h >= 44.
  - `script`: PocketTalk source, see script-language.md.
- Validation (`validateStack`): version is 1, at least one background and card, each card's `bg` exists, object types known, x/y/w/h numeric. `normalizeStack` fills missing `id/name/text/src/script` and `visible` (default true).
- Images are downscaled to at most 800px and stored as JPEG/PNG data URIs.
- Storage: localStorage key `pocketstack.v1` holds `{stack, cur}`.
