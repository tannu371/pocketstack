import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';
import browserslist from 'browserslist';
import { browserslistToTargets } from 'lightningcss';
// @ts-expect-error plain .mjs build helper
import { colorMixPlugin } from './scripts/css-compat.mjs';

// Targets come from "browserslist" in package.json (one list for JS and CSS).
const list = browserslist();
// esbuild knows chrome, edge, firefox, safari and ios. Android Chrome and WebView follow chrome; Samsung Internet 15 is Chromium 90.
const minVer: Record<string, number> = {};
for (const q of list) {
  const [n, v] = q.split(' ');
  const e = ({ ios_saf: 'ios', and_chr: 'chrome', samsung: 'chrome' } as Record<string, string>)[n] || n;
  if (!['chrome', 'edge', 'firefox', 'safari', 'ios'].includes(e)) continue;
  const major = n === 'samsung' ? 90 : parseFloat(v);
  minVer[e] = Math.min(minVer[e] ?? 999, major);
}
const jsTargets = Object.entries(minVer).map(([k, v]) => k + v);

// Build: src/pocketstack.html + TS + CSS -> one self-contained dist/pocketstack.html.
export default defineConfig({
  root: 'src',
  base: './',
  plugins: [colorMixPlugin(), viteSingleFile()],
  css: { transformer: 'lightningcss', lightningcss: { targets: browserslistToTargets(list) } },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: jsTargets,
    cssMinify: 'lightningcss',
    modulePreload: { polyfill: false }, // the polyfill uses fetch; no network at runtime
    rollupOptions: { input: 'src/pocketstack.html' },
  },
  test: {
    root: '.',
    include: ['test/**/*.test.ts'],
  },
});
