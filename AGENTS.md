# PocketStack: agent rules

A HyperCard-style runtime + editor in the browser. A stack ships as ONE self-contained `.html` file that opens offline on a phone.

## Stack and layout
- Vanilla JS (ES modules, no framework, no runtime dependencies). Node >= 18 for tooling only.
- `src/format.js` stack format, `src/script.js` PocketTalk interpreter, `src/samples.js`, `src/app.js` UI, `src/style.css`, `src/index.html` template.
- `scripts/build.mjs` concatenates the modules (strips `import`/`export`) and inlines CSS + JS into `dist/pocketstack.html`.
- `docs/` is the project memory. Search it: `npm run search -- "your question"`. Read `docs/stack-format.md` before touching the format and `docs/script-language.md` before touching the interpreter.

## Hard rules
- No network at runtime: no fetch, XHR, WebSocket, CDN links, web fonts. `npm run lint` enforces this.
- Output is a single HTML file. Assets (images, fonts) are inlined as data URIs.
- Mobile first: works at 360px wide; every touch target is at least 44px; no hover-only features.
- Accessibility: real `<button>`/`<input>` in play mode, visible focus ring, aria labels, AA contrast, honor `prefers-reduced-motion` and `prefers-color-scheme`.
- Colors, spacing and fonts come from CSS variables in `src/style.css`.
- Never use `innerHTML` with user data; use `textContent`. Stack JSON embedded in HTML goes through `jsonForHtml`.
- Source files are concatenated into one scope: keep top-level names unique across `src/*.js`, and keep `export` forms simple (`export function|const|class`).
- Stack format changes bump `FORMAT_VERSION` and update `docs/stack-format.md` and its tests.

## Workflow
- `npm run lint`, `npm test`, `npm run build`; `npm run check` runs all three.
- Browser check: `PLAYWRIGHT_CORE=<path> npm run verify` (needs playwright-core and Chrome; not a dependency).
- New logic gets a test in `test/`. Keep changes small; no new dependencies.
