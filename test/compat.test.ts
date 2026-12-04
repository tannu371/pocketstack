import { test } from 'vitest';
import assert from 'node:assert/strict';
import { chooseExportRoute, createStore, looksInApp, readText } from '../src/compat';
import { parseScript, runHandler, runHandlerAsync, ScriptError } from '../src/script';
import { colorMixFallback } from '../scripts/css-compat.mjs';

const fakeStorage = (fail: 'open' | 'set' | 'none'): Storage => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { if (fail !== 'none') throw new Error('QuotaExceeded or SecurityError'); m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), key: () => null, length: 0,
  } as unknown as Storage;
};

test('store works in memory and says so when localStorage throws', () => {
  const blocked = createStore(() => { throw new Error('SecurityError'); });
  assert.equal(blocked.persistent, false);
  assert.equal(blocked.set('a', '1'), false);
  assert.equal(blocked.get('a'), '1'); // still readable this visit
  assert.equal(blocked.get('missing'), null);
  const full = createStore(() => fakeStorage('set')); // private mode: opens, but every write throws
  assert.equal(full.persistent, false);
  assert.equal(full.set('k', 'v'), false);
  assert.equal(full.get('k'), 'v');
  const ok = createStore(() => fakeStorage('none'));
  assert.equal(ok.persistent, true);
  assert.equal(ok.set('k', 'v'), true);
  assert.equal(ok.get('k'), 'v');
});

test('export route: download, then share with a File, then a link in the page', () => {
  const good = { downloadAttr: true, blobUrl: true, inApp: false, canShareFiles: true };
  assert.equal(chooseExportRoute(good), 'download');
  assert.equal(chooseExportRoute({ ...good, inApp: true }), 'share');
  assert.equal(chooseExportRoute({ ...good, downloadAttr: false }), 'share');
  assert.equal(chooseExportRoute({ ...good, blobUrl: false }), 'share');
  assert.equal(chooseExportRoute({ ...good, inApp: true, canShareFiles: false }), 'page');
  assert.equal(chooseExportRoute({ downloadAttr: false, blobUrl: false, inApp: false, canShareFiles: false }), 'page');
});

test('in-app browsers and Android WebViews are recognised, normal ones are not', () => {
  assert.equal(looksInApp('Mozilla/5.0 (iPhone) AppleWebKit Mobile [FBAN/FBIOS;FBAV/400.0]'), true);
  assert.equal(looksInApp('Mozilla/5.0 (Linux; Android 12; Pixel 6 Build/SD1A; wv) AppleWebKit Chrome/110 Mobile Safari'), true);
  assert.equal(looksInApp('Mozilla/5.0 (iPhone; CPU iPhone OS 16_0) AppleWebKit Version/16.0 Mobile Safari/604.1'), false);
  assert.equal(looksInApp('Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/115.0'), false);
});

test('readText uses Blob.text when present and FileReader when it is not', async () => {
  assert.equal(await readText(new Blob(['hello'])), 'hello');
  const old = new Blob(['{"a":1}']); Object.defineProperty(old, 'text', { value: undefined });
  const real = (globalThis as any).FileReader;
  (globalThis as any).FileReader = class { onload: any; result = ''; readAsText() { this.result = '{"a":1}'; setTimeout(() => this.onload()); } };
  try { assert.equal(await readText(old), '{"a":1}'); } finally { (globalThis as any).FileReader = real; }
});

test('color-mix() becomes rgba(var(--x-rgb)) with a matching --x-rgb next to each hex token', () => {
  const css = ':root { --shade: #102030; --gridc: color-mix(in srgb, var(--shade) 45%, transparent); }';
  const out = colorMixFallback(css);
  assert.ok(out.includes('--shade: #102030; --shade-rgb: 16, 32, 48;'));
  assert.ok(out.includes('rgba(var(--shade-rgb), 0.45)'));
  assert.ok(!out.includes('color-mix'));
  assert.throws(() => colorMixFallback('a { b: color-mix(in oklab, red, blue); }'), /unsupported color-mix/);
});

test('scripts can wait for an in-page dialog: runHandlerAsync pauses at ask and answer', async () => {
  const p = parseScript('on mouseUp\n  ask "Name?"\n  answer "Hi " & it\nend mouseUp');
  const log: string[] = [];
  const host: any = { get: () => '', set() {}, go() {}, beep() {}, cardCount: () => 1,
    ask: (q: string) => new Promise((r) => setTimeout(() => { log.push('ask ' + q); r('Zed'); }, 5)),
    answer: (m: string) => new Promise<void>((r) => setTimeout(() => { log.push('answer ' + m); r(); }, 5)) };
  assert.equal(await runHandlerAsync(p, 'mouseUp', host), true);
  assert.deepEqual(log, ['ask Name?', 'answer Hi Zed']);
  assert.throws(() => runHandler(p, 'mouseUp', host), ScriptError);
  assert.equal(await runHandlerAsync(p, 'nothing', host), false);
});
