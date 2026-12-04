---
inclusion: always
---
# Technology

- Vanilla TypeScript with ES modules and plain DOM. No framework, no runtime dependencies. Node >= 18 for tooling only.
- Dev tools only: Vite + vite-plugin-singlefile (inline JS and CSS into `dist/pocketstack.html`), lightningcss + browserslist (CSS fallbacks), Vitest, fast-check (property tests), TypeScript, axe-core (accessibility checks in `npm run verify`).
- `npm run lint` (tsc strict on `src`, relaxed on `test`, plus a no-network and no-native-select scan), `npm test`, `npm run build`; `npm run check` runs all three.
- `npm run verify` drives the built file in Chromium, Firefox and WebKit with Playwright (not a dependency; set `PLAYWRIGHT_CORE`).

## Hard rules
- No network at runtime: no fetch, XHR, WebSocket, CDN links or web fonts. The build (`scripts/check-dist.mjs`) fails on an external reference or a file over 500 KB.
- Never use `innerHTML` with user data; use `textContent`. Stack JSON embedded in HTML goes through `jsonForHtml`.
- Colors, spacing and fonts come from CSS variables in `src/style.css` and `src/looks.css`.
- Never ship a native `<select>`; use the themed picker `makeChoice` in `src/choice.ts`.
- Anything drawn on a rounded element (border, outline, focus ring, pseudo-element, clipped child) uses the same radius as the element.
- Every feature needs a fallback for the browserslist targets (`docs/browser-support.md`).
- A stack format change bumps `FORMAT_VERSION` and updates `docs/stack-format.md` and its tests.
- New logic gets a test in `test/*.test.ts`. No new runtime dependencies.
