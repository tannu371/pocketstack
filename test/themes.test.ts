import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { LOOKS, SWATCHES, cleanTheme, contrast, isLookId, onAccent } from '../src/themes';
import { jsonForHtml, newStack, parseStack, serializeStack } from '../src/format';

const NUM_RUNS = 300;
const css = readFileSync(new URL('../src/looks.css', import.meta.url), 'utf8');

test('on-accent text always has at least 4.5:1 contrast, for any color', () => {
  const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => '#' + n.toString(16).padStart(6, '0'));
  fc.assert(fc.property(hex, (c) => { assert.ok(contrast(c, onAccent(c)) >= 4.5, c); }), { numRuns: NUM_RUNS });
  for (const c of ['#000000', '#ffffff', '#777777', '#767676', '#808080']) assert.ok(contrast(c, onAccent(c)) >= 4.5, c);
});

test('contrast ratio is 21 for black on white and 1 for equal colors', () => {
  assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 1e-9);
  assert.equal(contrast('#336699', '#336699'), 1);
});

test('the 10 swatches have the plain names and valid colors', () => {
  assert.deepEqual(SWATCHES.map((s) => s.name), ['Tomato', 'Sunset', 'Honey', 'Lime', 'Mint', 'Ocean', 'Sky', 'Grape', 'Rose', 'Slate']);
  for (const s of SWATCHES) assert.match(s.hex, /^#[0-9a-f]{6}$/);
});

test('there are 17 looks with unique ids and plain names, and every id is a known pack', () => {
  assert.equal(LOOKS.length, 17);
  assert.equal(new Set(LOOKS.map((l) => l.id)).size, 17);
  assert.deepEqual(LOOKS.map((l) => l.name), ['Paper & Ink', 'Squishy', 'Bold Blocks', 'Soft Pillow', 'Real Life', 'Clean Paper', 'Tidy Boxes', 'Flat Color', 'Cards & Shadows', 'Frosted Glass', 'Water Drops', 'Northern Lights', 'Midnight', 'Chunky Outline', 'Shiny 2000', 'Neon Control Room', 'Floating Layers']);
  for (const l of LOOKS) {
    assert.ok(isLookId(l.id));
    if (l.id !== 'paper') assert.ok(css.includes('[data-look="' + l.id + '"]'), 'no CSS pack for ' + l.id);
  }
  assert.equal(isLookId('nope'), false);
  assert.deepEqual(LOOKS.filter((l) => l.dark).map((l) => l.id), ['aurora', 'midnight', 'neon']);
});

test('theme field round-trips through export and import; bad themes are cleaned; old stacks still load', () => {
  const s = newStack('T');
  s.theme = { look: 'neon', accent: '#ff00aa' };
  assert.deepEqual(parseStack(serializeStack(s)).theme, s.theme);
  assert.deepEqual(parseStack(jsonForHtml(s)).theme, s.theme);
  const old = { v: 2, name: 'Old', backgrounds: [{ id: 'b', objects: [] }], cards: [{ id: 'c', bg: 'b', objects: [] }] };
  assert.equal(parseStack(JSON.stringify(old)).theme, undefined);
  assert.equal('theme' in parseStack(JSON.stringify(old)), false);
  const odd = { ...old, theme: { look: 'gone', accent: 'red' } };
  assert.deepEqual(parseStack(JSON.stringify(odd)).theme, { look: 'paper' });
  assert.throws(() => parseStack(JSON.stringify({ ...old, theme: 'dark' })), /theme must be an object/);
  fc.assert(fc.property(fc.constantFrom(...LOOKS.map((l) => l.id)), fc.option(fc.integer({ min: 0, max: 0xffffff }).map((n) => '#' + n.toString(16).padStart(6, '0')), { nil: undefined }), (look, accent) => {
    const t = accent ? { look, accent } : { look };
    assert.deepEqual(cleanTheme(t), t);
    const st = newStack(); st.theme = t;
    assert.deepEqual(parseStack(serializeStack(st)).theme, t);
  }), { numRuns: 100 });
});

// ---- text contrast of every look, read from the real CSS ----
function block(re: RegExp): Record<string, string> {
  const m = re.exec(css); const out: Record<string, string> = {};
  if (m) for (const d of m[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[d[1]] = d[2].trim();
  return out;
}
function tokens(id: string, scheme: 'light' | 'dark'): Record<string, string> {
  const t = { ...block(/:root, \[data-look\] \{([^}]*)\}/) };
  if (scheme === 'dark') Object.assign(t, block(/\[data-look\]\[data-scheme="dark"\] \{([^}]*)\}/));
  if (id !== 'paper') Object.assign(t, block(new RegExp('\\[data-look="' + id + '"\\] \\{([^}]*)\\}')), block(new RegExp('\\[data-look="' + id + '"\\]\\[data-scheme="' + scheme + '"\\] \\{([^}]*)\\}')));
  return t;
}
function color(t: Record<string, string>, name: string): string | null {
  let v = t[name]; let n = 0;
  while (v && v.startsWith('var(') && n++ < 5) v = t[v.slice(4, -1)];
  return v && /^#[0-9a-f]{6}$/i.test(v) ? v : null;
}

test('every look keeps text at 4.5:1 or better, in each scheme it can show', () => {
  const pairs: [string, string][] = [['--ink', '--surface'], ['--ink', '--field-bg'], ['--ink', '--btn-bg'], ['--ink-soft', '--surface'], ['--bar-ink', '--paper-2'], ['--on-accent', '--accent'], ['--danger', '--surface']];
  let checked = 0; const bad: string[] = [];
  for (const l of LOOKS) for (const scheme of (l.dark ? ['dark'] : ['light', 'dark']) as ('light' | 'dark')[]) {
    const t = tokens(l.id, scheme);
    for (const [a, b] of pairs) {
      const fa = color(t, a), fb = color(t, b);
      if (!fa || !fb) continue;
      checked++;
      if (contrast(fa, fb) < 4.5) bad.push(l.id + ' ' + scheme + ' ' + a + ' ' + fa + ' on ' + b + ' ' + fb + ' = ' + contrast(fa, fb).toFixed(2));
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(checked > 100, 'checked ' + checked);
});
