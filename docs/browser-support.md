# Browser support

PocketStack must open and work offline in the last three years of: Chrome, Edge, Firefox, Safari (macOS and iOS 14+), Samsung Internet and Android WebView. Input: touch, mouse and keyboard.

The one list lives in `package.json` ("browserslist"): chrome >= 90, edge >= 90, firefox >= 90, safari >= 14, ios_saf >= 14, samsung >= 15 (and Android Chrome/WebView). The build reads it twice: esbuild `build.target` for JS (optional chaining, `??` and similar are rewritten) and lightningcss for CSS (vendor prefixes, `inset`, nesting and range syntax rewritten).

## Rule
No feature without a fallback for these targets. Add the fallback in the same change and a test or a verify step for it.

## Fallbacks
| Feature | Where it may be missing | Fallback |
|---|---|---|
| `color-mix()` | Safari < 16.2, Chrome < 111, Firefox < 113 | Build rewrites to `rgba(var(--x-rgb), N)` (`scripts/css-compat.mjs`) |
| `backdrop-filter` | Firefox < 103, old WebView | `-webkit-` prefix added; `@supports not` makes panels nearly solid so text stays readable |
| `dvh` units | Safari < 15.4, Chrome < 108 | `vh` first, then `--vh` set by JS (`setViewportUnit`) |
| `<dialog>` | Safari < 15.4, some in-app browsers | `installDialogShim` in `src/compat.ts` |
| `clip-path`, 3D transforms | very old WebView | `@supports` guards: plain rectangles, flat card (Cinema Scroll) |
| `:focus-visible` | Safari < 15.4 | `:focus` ring first, then `:focus:not(:focus-visible)` removes it |
| flex `gap` | Safari < 14.1 | `supportsFlexGap` check, margin fallback |
| `Blob.text()` | Safari < 14.1 | `readText` uses FileReader |
| `localStorage` throws | Safari private mode, blocked cookies | `createStore` keeps data in memory and the user is told once that saving is off |
| `alert` / `prompt` | in-app browsers block them | in-page dialogs (ask/answer) |
| Download via `<a download>` | iOS Safari, in-app browsers, WebView | `chooseExportRoute`: download, else `navigator.share` with a File, else open the file in the page with a "long-press to save" hint |
| Import | no File System Access API needed | plain `<input type=file>` |
| Missing essentials | anything older | a plain-language message instead of a blank page (`missingFeatures`) |
| `history.pushState` / Back to close a dialog | file:// restrictions, in-app browsers | wrapped in try/catch; without it Back leaves the page, X, Done, Escape and tap-outside still close |
| `<dialog>` backdrop tap | engines using the shim | the shim has no `::backdrop`, so a capture click listener closes the top dialog |
| Drag and drop of a picture | touch phones have none | the zone is also a normal file picker (Photos, Camera, Files) |
| `conic-gradient`, inline SVG `feTurbulence` in backgrounds | Safari < 12.1 | textures and the checker pattern fall back to their plain base color |
| `prefers-reduced-motion` | any | all animation, scanlines, aurora and 3D camera moves are off or still |

## How it was tested
`npm run verify` runs the same flow in each engine at 390x844, then the look loop (15 looks, light and dark): open, play, swipe, edit, change look and color, run a sample script, export HTML and JSON, re-import, no overflow, targets >= 44px, no console errors, no network requests, measured text contrast, storage failure, share fallback, keyboard focus.

Verified on this machine (macOS, Playwright 1.59):
| Engine | Version | Result |
|---|---|---|
| Chromium (Google Chrome) | 158 | verify green |
| Firefox | 148.0.2 | verify green |
| WebKit (Safari engine) | 26.4 | verify green |

Notes on the harness: Playwright's Firefox has no mobile mode and drops mouse input when touch is on, so Firefox runs without `isMobile`/`hasTouch`. WebKit needs Option+Tab to focus buttons (Safari default). Firefox needs `MOZ_DISABLE_CONTENT_SANDBOX=1` when run inside another sandbox.

## Rounded focus rings
Focus and selection outlines follow `border-radius` in Chrome 94+, Firefox 88+ and Safari 16.4+. Older Safari (14 to 16.3) draws them square; this is not worked around.

## Unverified
- Real devices: iOS Safari 14-15, Samsung Internet, Android WebView, Edge. These follow the engines above (Edge = Chromium, Samsung and WebView = Chromium) but were not run.
- Old engine versions (Chrome 90, Safari 14, Firefox 90) were not run. Their rows in the table above come from MDN/caniuse knowledge, not tests.
- Real touch input in Firefox, and in-app browsers (Instagram, WeChat) were simulated by user agent only.
