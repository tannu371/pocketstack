import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build: src/pocketstack.html + TS + CSS -> one self-contained dist/pocketstack.html.
export default defineConfig({
  root: 'src',
  base: './',
  plugins: [viteSingleFile()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2020',
    modulePreload: { polyfill: false }, // the polyfill uses fetch; no network at runtime
    rollupOptions: { input: 'src/pocketstack.html' },
  },
  test: {
    root: '.',
    include: ['test/**/*.test.ts'],
  },
});
