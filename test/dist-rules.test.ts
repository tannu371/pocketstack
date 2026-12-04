import { test } from 'vitest';
import assert from 'node:assert/strict';
import { distProblems } from '../scripts/dist-rules.mjs';

const icon = `<link rel="icon" href="data:image/svg+xml,%3Csvg%3E%3C/svg%3E">`;

test('check-dist allows an inline data: icon link', () => {
  assert.deepEqual(distProblems(`<head>${icon}<link rel="apple-touch-icon" href="data:image/png;base64,AAAA"></head>`), []);
});

test('check-dist rejects every other link, script src and external reference', () => {
  for (const bad of [
    '<link rel="stylesheet" href="./style.css">',
    '<link rel="icon" href="/favicon.ico">',
    '<link rel="icon" href="https://x.test/i.png">',
    '<link rel="preload" href="data:text/css,a">',
    '<link rel="stylesheet" href="data:text/css,a">',
    '<link rel="icon">',
    '<script src="app.js"></script>',
    '<img src="https://x.test/a.png">',
    '<style>@import url(a.css)</style>',
  ]) assert.notDeepEqual(distProblems(icon + bad), [], bad);
});
