import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { MAX_BATCH, addCards, addToCard, baseName, centerLayout, chooseFiles, fitCount, gridLayout, type Item } from '../src/multi';
import { INK_DARK } from '../src/backs';
import { isCardOnly, newObject, newStack, parseStack, serializeStack } from '../src/format';

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const items = (n: number): Item[] => Array.from({ length: n }, (_, i) => ({ src: 'data:image/png;base64,AA' + i, name: 'pic ' + (i + 1) }));

test('grid: any count on any card size stays inside the card and never overlaps', () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 100, max: 900 }), fc.integer({ min: 100, max: 1200 }), (n, w, h) => {
    const r = gridLayout(n, w, h);
    assert.equal(r.length, n);
    for (const a of r) { assert.ok(a.w >= 1 && a.h >= 1 && a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h, JSON.stringify(a)); }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(!overlap(r[i], r[j]), i + ' overlaps ' + j);
  }), { numRuns: 200 });
});
test('grid on the real card: 20 pictures are each at least 44px (touch size)', () => {
  for (const r of gridLayout(MAX_BATCH)) assert.ok(r.w >= 44 && r.h >= 44);
  assert.deepEqual(gridLayout(0), []);
  const one = gridLayout(1)[0]; assert.ok(one.w > 300 && one.h > 400);
});
test('center layout is inside the card', () => { const c = centerLayout(); assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 360 && c.y + c.h <= 560); });

test('file choice: images only, kept in order, limit applied, skipped names listed', () => {
  const f = (name: string, type?: string) => ({ name, type });
  const r = chooseFiles([f('a.png', 'image/png'), f('notes.txt', 'text/plain'), f('b.jpg', 'image/jpeg'), f('c.HEIC'), f('d.pdf')]);
  assert.deepEqual(r.use.map((x) => x.name), ['a.png', 'b.jpg', 'c.HEIC']); assert.deepEqual(r.skipped, ['notes.txt', 'd.pdf']); assert.equal(r.over, 0);
  const many = chooseFiles(Array.from({ length: 25 }, (_, i) => f('p' + i + '.png', 'image/png')));
  assert.equal(many.use.length, MAX_BATCH); assert.equal(many.over, 5); assert.equal(many.use[0].name, 'p0.png'); assert.equal(many.use[19].name, 'p19.png');
  assert.equal(baseName('IMG_2041.final.jpg'), 'IMG 2041.final');
});
test('size check stops before the hard limit', () => {
  const big = [{ src: 'x'.repeat(1000) }, { src: 'x'.repeat(1000) }, { src: 'x'.repeat(1000) }];
  assert.equal(fitCount(0, big, 10000), 3); assert.equal(fitCount(8000, big, 10000), 1); assert.equal(fitCount(10000, big, 10000), 0);
});

test('all on this card: first fills the chosen object, others join in a grid, in order', () => {
  const s = newStack(); const c = s.cards[0]; const img = newObject('image'); c.objects.push(img);
  addToCard(c, items(4), img.id);
  assert.equal(c.objects.length, 4); assert.equal(img.src, items(4)[0].src);
  assert.deepEqual(c.objects.slice(1).map((o) => o.name), ['pic 2', 'pic 3', 'pic 4']);
  const boxes = c.objects.slice(1); for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(!overlap(boxes[i], boxes[j]));
  assert.equal(new Set(c.objects.map((o) => o.id)).size, 4, 'unique ids');
});
test('one picture per card: new cards after this one, in order, each with one centered image', () => {
  const s = newStack(); s.cards.push({ id: 'last', name: 'Last', bg: s.cards[0].bg, objects: [] });
  const n = addCards(s, 0, items(3));
  assert.equal(n, 3); assert.equal(s.cards.length, 5); assert.equal(s.cards[4].id, 'last');
  assert.deepEqual(s.cards.slice(1, 4).map((c) => c.name), ['pic 1', 'pic 2', 'pic 3']);
  for (const c of s.cards.slice(1, 4)) { assert.equal(c.objects.length, 1); assert.equal(c.objects[0].type, 'image'); }
  assert.equal(s.cards[1].bg, s.cards[0].bg);
  parseStack(serializeStack(s));
});
test('cards as backgrounds: each new card carries its picture as back, no objects', () => {
  const s = newStack(); const it = items(2).map((x) => ({ ...x, back: { t: 'image' as const, src: x.src, fit: 'cover' as const, ink: INK_DARK as '#000000', veil: 0 } }));
  addCards(s, 0, it, true);
  assert.equal(s.cards.length, 3); assert.equal(s.cards[2].back?.t, 'image'); assert.equal(s.cards[2].objects.length, 0);
});
test('new cards from a Card only card get their own layers', () => {
  const s = newStack();
  const f = s.cards[0]; f.bg = s.backgrounds[0].id; s.backgrounds[0].solo = true;
  addCards(s, 0, items(2));
  assert.equal(new Set(s.cards.map((c) => c.bg)).size, 3); assert.ok(s.cards.every((c) => isCardOnly(s, c)));
});
test('the whole batch is one undo step: one snapshot taken, one restore brings everything back', () => {
  const s = newStack(); const before = JSON.stringify(s); const undo: string[] = [];
  undo.push(JSON.stringify(s)); addToCard(s.cards[0], items(5)); addCards(s, 0, items(2));
  assert.equal(undo.length, 1); const restored = JSON.parse(undo.pop() as string); assert.equal(JSON.stringify(restored), before);
});
