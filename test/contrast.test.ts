import { test } from 'vitest';
import assert from 'node:assert/strict';
import { parseColor, blendOver, ratioOver, worstRatio, isLargeText } from '../scripts/contrast.mjs';

test('parseColor reads rgb, rgba, slash alpha and color(srgb)', () => {
  assert.deepEqual(parseColor('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30, a: 1 });
  assert.deepEqual(parseColor('rgba(10 20 30 / 50%)'), { r: 10, g: 20, b: 30, a: 0.5 });
  assert.equal(parseColor('color(srgb 1 0 0 / .25)').r, 255);
  assert.equal(parseColor('nope'), null);
});

test('translucent text is blended over its background before measuring', () => {
  const white = { r: 255, g: 255, b: 255, a: 1 };
  assert.ok(Math.abs(ratioOver({ r: 0, g: 0, b: 0, a: 1 }, white) - 21) < 1e-9);
  assert.equal(ratioOver({ r: 255, g: 255, b: 255, a: 0.5 }, white), 1);
  const half = blendOver({ r: 0, g: 0, b: 0, a: 0.5 }, white);
  assert.equal(Math.round(half.r), 128);
  assert.ok(ratioOver({ r: 0, g: 0, b: 0, a: 0.5 }, white) < 21 / 2);
});

test('worstRatio reports the weakest pixel and can skip outliers; large text rule', () => {
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const px = [[255, 255, 255], [255, 255, 255], [20, 20, 20]];
  assert.ok(worstRatio(black, px, 0) < 1.5);
  assert.ok(worstRatio(black, [...px, ...px, ...px, [255, 255, 255]], 0.35) > 15);
  assert.equal(isLargeText(24, 400), true);
  assert.equal(isLargeText(19, 700), true);
  assert.equal(isLargeText(19, 400), false);
});
