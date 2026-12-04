# Third-party notices

## Silkscreen (font), SIL Open Font License 1.1
- Used for titles, the card counter, dialog headings and stack buttons. One weight (Bold), latin subset, embedded as a base64 woff2 in the built page (`src/fonts/silkscreen-700.woff2`, 7.5 KB).
- Copyright 2001 The Silkscreen Project Authors (https://github.com/googlefonts/silkscreen).
- License text: `src/fonts/OFL.txt`. The font is embedded unmodified apart from the subset and woff2 packaging, is not sold alone and keeps its name.
- The file came from the npm package `@fontsource/silkscreen` 5.3.0 (copied once, not a dependency).

## Development tools (not shipped in the page)
TypeScript, Vite, vite-plugin-singlefile, lightningcss, browserslist, Vitest, fast-check and axe-core are dev dependencies used to build and test. Their code is not in `dist/pocketstack.html`; each is under its own open-source license (MIT, Apache-2.0 or MPL-2.0), listed in `package-lock.json`. Playwright is used for `npm run verify` but is not a dependency of this repo.

## Everything else
The player, editor, script interpreter, looks, sample stacks, icons and screenshots were written for this project during the hackathon submission period (2026-12-04) with Kiro Crew. No images, music or sample content from other projects are included. HyperCard is a trademark of Apple Inc.; PocketStack is not affiliated with or derived from it, and the name is used only to describe the idea.
