# PocketStack: agent rules

A HyperCard-style runtime + editor in the browser. A stack ships as ONE self-contained `.html` file that opens offline on a phone.

## Stack and layout
- Vanilla TypeScript (ES modules, plain DOM; no React, Zustand or Tailwind, no runtime dependencies). Dev tools only: Vite, vite-plugin-singlefile, Vitest, fast-check, TypeScript. Node >= 18.
- `src/format.ts` stack format, `src/script.ts` PocketTalk interpreter, `src/samples.ts`, `src/app.ts` UI, `src/style.css`, `src/pocketstack.html` template.
- `npm run build` runs Vite with vite-plugin-singlefile (`vite.config.ts`) to inline CSS + JS into `dist/pocketstack.html`, then `scripts/check-dist.mjs` fails if the file is not alone in `dist/`, is over 500 KB, or has external references.
- `docs/` is the project memory. Search it: `npm run search -- "your question"`. Read `docs/stack-format.md` before touching the format and `docs/script-language.md` before touching the interpreter.

## Hard rules
- No network at runtime: no fetch, XHR, WebSocket, CDN links, web fonts. `npm run lint` enforces this.
- Output is a single HTML file. Assets (images, fonts) are inlined as data URIs.
- Mobile first: works at 360px wide; every touch target is at least 44px; no hover-only features.
- Accessibility: real `<button>`/`<input>` in play mode, visible focus ring, aria labels, AA contrast, honor `prefers-reduced-motion` and `prefers-color-scheme`.
- Colors, spacing and fonts come from CSS variables in `src/style.css`.
- Never ship a native select; use the themed picker (`makeChoice` in `src/choice.ts`). Lint and `test/choice.test.ts` fail on one.
- Rounded corners: borders, outlines, pseudo-elements and children follow the element's radius (`verify-ui` checks every look).
- Never use `innerHTML` with user data; use `textContent`. Stack JSON embedded in HTML goes through `jsonForHtml`.
- Stack format changes bump `FORMAT_VERSION` and update `docs/stack-format.md` and its tests.

## Browser support
- Targets: `browserslist` in package.json (Chrome/Edge/Firefox >= 90, Safari/iOS >= 14, Samsung >= 15). Rule: no feature without a fallback for these targets; see `docs/browser-support.md`.

## Workflow
- `npm run lint` (tsc --noEmit on src strict and test relaxed, plus the no-network scan), `npm test` (vitest run), `npm run build`; `npm run check` runs all three.
- Browser check: `PLAYWRIGHT_CORE=<path> npm run verify` (needs playwright-core; ENGINES=chromium,firefox,webkit picks engines; CHROME=<path> uses a system Chrome; not a dependency).
- New logic gets a test in `test/*.test.ts` (Vitest; fast-check for properties). Keep changes small; no new dependencies.
