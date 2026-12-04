import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { bgFor, createShared, deleteShared, isCardOnly, newObject, newStack, parseStack, renameShared, serializeStack, sharedLayers, tidyLayers, useCardOnly, useShared, usersOf, type Stack } from '../src/format';
import { SAMPLES } from '../src/samples';

const twoCards = (): Stack => { const s = newStack('T'); s.cards.push({ id: 'c2', name: 'Card 2', bg: s.backgrounds[0].id, objects: [] }); return s; };
const sound = (s: Stack) => {
  assert.ok(s.backgrounds.length >= 1);
  for (const c of s.cards) assert.ok(s.backgrounds.some((b) => b.id === c.bg), 'every card has a background');
  for (const b of s.backgrounds) if (b.solo) { assert.equal(usersOf(s, b.id).length, 1, 'a solo layer has one card'); assert.equal(b.objects.length, 0, 'a solo layer is empty'); }
};

test('Just this card gives the card its own empty layer and leaves the shared one alone', () => {
  const s = twoCards(); s.backgrounds[0].objects.push(newObject('text'));
  useCardOnly(s, s.cards[0]);
  assert.ok(isCardOnly(s, s.cards[0])); assert.ok(!isCardOnly(s, s.cards[1]));
  assert.equal(s.backgrounds[0].objects.length, 1); sound(s);
  useCardOnly(s, s.cards[0]); assert.equal(s.backgrounds.length, 2, 'asking again changes nothing');
});

test('going back to a backdrop removes the unused Just this card layer', () => {
  const s = twoCards(); const shared = s.backgrounds[0].id;
  useCardOnly(s, s.cards[0]); useShared(s, s.cards[0], shared);
  assert.equal(s.backgrounds.length, 1); assert.equal(s.cards[0].bg, shared); sound(s);
});

test('create (empty or copy), rename and pick between several backdrops', () => {
  const s = twoCards(); s.backgrounds[0].objects.push(newObject('button'));
  const a = createShared(s, s.cards[0], '  Chapter 1 ', true);
  assert.equal(a.name, 'Chapter 1'); assert.equal(a.objects.length, 1); assert.notEqual(a.objects[0].id, s.backgrounds[0].objects[0].id);
  const b = createShared(s, s.cards[1], '', false); assert.match(b.name, /^Backdrop \d+$/); assert.equal(b.objects.length, 0);
  renameShared(s, a.id, 'Intro'); renameShared(s, a.id, '   '); assert.equal(a.name, 'Intro');
  assert.equal(sharedLayers(s).length, 3); sound(s);
});

test('delete moves cards to another backdrop, or to Just this card when none is left', () => {
  const s = twoCards(); const first = s.backgrounds[0].id;
  const a = createShared(s, s.cards[0], 'A', false);
  deleteShared(s, a.id); assert.equal(s.cards[0].bg, first); sound(s);
  deleteShared(s, first);
  assert.ok(s.cards.every((c) => isCardOnly(s, c))); assert.equal(s.backgrounds.length, 2); sound(s);
  assert.notEqual(s.cards[0].bg, s.cards[1].bg);
});

test('old stacks (v1 to v4, no solo flag) load with every background shared; objects of a solo layer move to the card', () => {
  for (const v of [1, 2, 3, 4]) {
    const old = { v, name: 'Old', backgrounds: [{ id: 'b', name: 'B', objects: [] }], cards: [{ id: 'c', bg: 'b', objects: [] }, { id: 'd', bg: 'b', objects: [] }] };
    const r = parseStack(JSON.stringify(old)); assert.equal(sharedLayers(r).length, 1); assert.equal(r.cards[0].bg, r.cards[1].bg);
  }
  const odd = { v: 5, name: 'X', backgrounds: [{ id: 'b', name: 'B', solo: true, objects: [newObject('text')] }], cards: [{ id: 'c', bg: 'b', objects: [] }, { id: 'd', bg: 'b', objects: [] }] };
  const r = parseStack(JSON.stringify(odd)); sound(r);
  assert.equal(r.cards[0].objects.length + r.cards[1].objects.length, 1, 'nothing is lost');
});

test('samples are unchanged by layer tidying', () => {
  for (const name of Object.keys(SAMPLES)) { const s = SAMPLES[name](); const before = JSON.stringify(s.backgrounds.map((b) => b.id)); tidyLayers(s); assert.equal(JSON.stringify(s.backgrounds.map((b) => b.id)), before); }
});

test('any run of layer actions keeps the stack sound and survives save and load', () => {
  const act = fc.record({ k: fc.integer({ min: 0, max: 5 }), card: fc.nat(2), pick: fc.nat(3), name: fc.string({ maxLength: 8 }) });
  fc.assert(fc.property(fc.array(act, { maxLength: 25 }), (acts) => {
    const s = twoCards(); s.cards.push({ id: 'c3', name: 'C3', bg: s.backgrounds[0].id, objects: [] });
    s.backgrounds[0].objects.push(newObject('text'));
    for (const a of acts) {
      const c = s.cards[a.card % s.cards.length]; const sh = sharedLayers(s); const t = sh[a.pick % Math.max(1, sh.length)];
      if (a.k === 0) useCardOnly(s, c); else if (a.k === 1 && t) useShared(s, c, t.id); else if (a.k === 2) createShared(s, c, a.name, a.pick % 2 === 0);
      else if (a.k === 3 && t) renameShared(s, t.id, a.name); else if (a.k === 4 && t) deleteShared(s, t.id); else if (a.k === 5) { s.cards.push({ ...JSON.parse(JSON.stringify(c)), id: 'n' + s.cards.length }); tidyLayers(s); }
      sound(s);
    }
    const back = parseStack(serializeStack(s)); sound(back); assert.deepEqual(back.cards.map((c) => isCardOnly(back, c)), s.cards.map((c) => isCardOnly(s, c)));
  }), { numRuns: 100 });
});

test('plain wording: new layers say Backdrop and Just this card, and samples share something on their backdrop', () => {
  const s = twoCards(); useCardOnly(s, s.cards[0]);
  assert.equal(bgFor(s, s.cards[0]).name, 'Just this card');
  assert.match(createShared(s, s.cards[1], '', false).name, /^Backdrop \d+$/);
  for (const name of ['Tiny Adventure', 'Flashcards', 'Reading Log']) assert.ok(SAMPLES[name]().backgrounds[0].objects.length > 0, name + ' teaches the backdrop');
  assert.ok(!SAMPLES['Tiny Adventure']().backgrounds.some((b) => /Parchment/.test(b.name)));
});
