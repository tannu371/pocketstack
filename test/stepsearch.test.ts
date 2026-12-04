import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { matchScore, rankItems, type Searchable } from '../src/stepsearch';

const items: (Searchable & { id: string })[] = [
  { id: 'next', label: 'Go to the next card', group: 'Move around', hint: 'After the last card it wraps to the first.', syn: ['next', 'forward', 'skip'] },
  { id: 'msg', label: 'Show a message', group: 'Ask and tell', hint: 'A small box with your words.', syn: ['say', 'alert', 'tell'] },
  { id: 'add', label: 'Add a number to a counter', group: 'Remember', hint: 'Count up, or add a field.', syn: ['plus', 'increase', 'score', 'count'] },
  { id: 'copy', label: 'Copy my answers to the clipboard', group: 'Share and open', hint: 'Copy words or all fields.', syn: ['clipboard', 'share'] },
  { id: 'link', label: 'Open a web link', group: 'Share and open', hint: 'Asks before it opens.', syn: ['url', 'website', 'browse'] },
  { id: 'count', label: 'Count up each tap', group: 'Recipes', hint: 'Adds 1 to a counter.', syn: ['tally'] },
  { id: 'show', label: 'Show something', group: 'Show and hide', hint: 'Make a hidden thing appear.', syn: ['reveal'] },
];
const first = (q: string) => rankItems(items, q)[0]?.id;
const initials = (l: string) => l.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toLowerCase()).join('');

test('the examples from the request', () => {
  assert.equal(first('sm'), 'msg');
  for (const q of ['gtn', 'gn', 'gtnc']) assert.ok(rankItems(items, q).some((x) => x.id === 'next'), q);
  assert.ok(rankItems(items, 'aac').some((x) => x.id === 'add'));
  assert.ok(rankItems(items, 'cou').map((x) => x.id).includes('add'));
  assert.equal(first('cou'), 'count'); // a label that starts with it wins
  for (const [q, id] of [['forward', 'next'], ['skip', 'next'], ['alert', 'msg'], ['increase', 'add'], ['clipboard', 'copy'], ['url', 'link'], ['browse', 'link']] as const) assert.ok(rankItems(items, q).some((x) => x.id === id), q);
  assert.deepEqual(rankItems(items, 'zzqq'), []);
  assert.equal(rankItems(items, '  ').length, items.length);
  assert.equal(rankItems(items, 'SHOW A MESSAGE')[0].id, 'msg');
});

test('every step is found by its full label, its initials and each synonym', () => {
  for (const it of items) {
    assert.ok(rankItems(items, it.label).some((x) => x.id === it.id), it.label);
    assert.equal(rankItems(items, it.label)[0].id, it.id, 'the full label ranks first: ' + it.label);
    assert.ok(rankItems(items, initials(it.label)).some((x) => x.id === it.id), 'initials ' + it.label);
    for (const s of it.syn || []) assert.ok(rankItems(items, s).some((x) => x.id === it.id), 'synonym ' + s);
  }
});

test('results are only real matches, and the order is stable', () => {
  fc.assert(fc.property(fc.stringOf(fc.constantFrom(...'abcgmnstop '.split('')), { maxLength: 6 }), (q) => {
    const r = rankItems(items, q);
    for (const x of r) assert.notEqual(matchScore(x, q), null);
    for (const x of items) if (!r.includes(x)) assert.equal(matchScore(x, q), null);
    assert.deepEqual(rankItems(items, q).map((x) => x.id), r.map((x) => x.id));
    const scores = r.map((x) => matchScore(x, q) as number);
    assert.deepEqual(scores, scores.slice().sort((a, b) => a - b));
    for (let i = 1; i < r.length; i++) if (scores[i] === scores[i - 1]) assert.ok(items.indexOf(r[i]) > items.indexOf(r[i - 1]), 'ties keep the list order');
  }), { numRuns: 300 });
});
