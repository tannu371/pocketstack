import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { INK_DARK, INK_LIGHT, PRESETS, blendOver, cleanBack, inkFor, readableOverPicture, resolveBack, worstContrast } from '../src/backs';
import { FORMAT_VERSION, newStack, parseStack } from '../src/format';

test('the gallery has colors, gradients, patterns and textures, with unique ids', () => {
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
  for (const g of ['color', 'gradient', 'pattern', 'texture']) assert.ok(PRESETS.filter((p) => p.group === g).length >= 4, g);
  for (const id of ['dots', 'grid', 'lines', 'graph', 'notebook', 'checker', 'stripes', 'paper', 'linen', 'noise']) assert.ok(PRESETS.some((p) => p.id === id), id);
});

test('auto text color reads at 4.5:1 or more on every preset, for any custom color, and over any picture', () => {
  for (const p of PRESETS) assert.ok(worstContrast(p.colors, resolveBack({ t: 'preset', id: p.id })!.ink) >= 4.5, p.id);
  const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => '#' + n.toString(16).padStart(6, '0'));
  fc.assert(fc.property(hex, (c) => worstContrast([c], inkFor([c])) >= 4.5), { numRuns: 300 });
  fc.assert(fc.property(fc.array(hex, { minLength: 1, maxLength: 40 }), (px) => {
    const r = readableOverPicture(px);
    return worstContrast(px.map((p) => blendOver(p, r.ink, r.veil)), r.ink) >= 4.5 && r.veil >= 0 && r.veil <= 0.9;
  }), { numRuns: 200 });
  assert.equal(inkFor(['#000000']), INK_LIGHT); assert.equal(inkFor(['#ffffff']), INK_DARK);
});

test('cleanBack keeps good backgrounds and drops bad ones', () => {
  assert.deepEqual(cleanBack({ t: 'color', color: '#ABCDEF' }), { t: 'color', color: '#abcdef' });
  assert.deepEqual(cleanBack({ t: 'preset', id: 'dots' }), { t: 'preset', id: 'dots' });
  for (const bad of [null, 5, {}, { t: 'color', color: 'red' }, { t: 'preset', id: 'nope' }, { t: 'image', src: 'https://x/y.png', fit: 'cover' }, { t: 'image', src: 'data:image/png;base64,AA") ;x{', fit: 'cover' }, { t: 'image', src: 'data:text/html;base64,AAAA' }]) assert.equal(cleanBack(bad), undefined);
  const img = cleanBack({ t: 'image', src: 'data:image/png;base64,iVBORw0KGgo=', fit: 'weird', ink: 'red', veil: 7 });
  assert.deepEqual(img, { t: 'image', src: 'data:image/png;base64,iVBORw0KGgo=', fit: 'cover', ink: INK_DARK, veil: 0.9 });
});

test('stack format v4+: card back round-trips, bad backs are dropped, v3 stacks still load', () => {
  assert.ok(FORMAT_VERSION >= 4);
  const s = newStack(); s.cards[0].back = { t: 'preset', id: 'graph' };
  assert.deepEqual(parseStack(JSON.stringify(s)).cards[0].back, { t: 'preset', id: 'graph' });
  const bad = JSON.parse(JSON.stringify(s)); bad.cards[0].back = { t: 'image', src: 'javascript:alert(1)' };
  assert.equal('back' in parseStack(JSON.stringify(bad)).cards[0], false);
  const v3 = { v: 3, name: 'Old', backgrounds: [{ id: 'b', objects: [] }], cards: [{ id: 'c', bg: 'b', objects: [] }] };
  const r = parseStack(JSON.stringify(v3)); assert.equal(r.v, FORMAT_VERSION); assert.equal('back' in r.cards[0], false);
});
