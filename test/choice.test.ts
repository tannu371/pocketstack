import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { edgeIndex, keyIndex, stepIndex, typeAhead, type ChoiceOption } from '../src/choice';

const o = (label: string, disabled = false): ChoiceOption => ({ value: label.toLowerCase(), label, disabled });
const opts = [o('Apple'), o('Banana', true), o('Avocado'), o('Cherry'), o('Apricot', true)];

test('arrows wrap around and skip disabled options', () => {
  assert.equal(stepIndex(opts, 0, 1), 2); assert.equal(stepIndex(opts, 3, 1), 0);
  assert.equal(stepIndex(opts, 0, -1), 3); assert.equal(stepIndex(opts, 2, -1), 0);
  assert.equal(stepIndex(opts, -1, 1), 0);
});
test('Home and End pick the first and last enabled option', () => {
  assert.equal(keyIndex(opts, 2, 'Home'), 0); assert.equal(keyIndex(opts, 0, 'End'), 3);
  assert.equal(edgeIndex(opts, 'last'), 3); assert.equal(keyIndex(opts, 0, 'x'), null);
  assert.equal(keyIndex(opts, 0, 'ArrowDown'), 2); assert.equal(keyIndex(opts, 0, 'ArrowUp'), 3);
});
test('nothing enabled gives -1', () => {
  const dead = [o('A', true), o('B', true)];
  assert.equal(stepIndex(dead, 0, 1), -1); assert.equal(edgeIndex(dead, 'first'), -1); assert.equal(typeAhead(dead, 'a', 0), -1);
  assert.equal(stepIndex([], 0, 1), -1);
});
test('type-ahead finds a label, skips disabled ones, repeats a letter to cycle, wraps', () => {
  assert.equal(typeAhead(opts, 'c', 0), 3);
  assert.equal(typeAhead(opts, 'a', 0), 2, 'same letter moves to the next match, Apricot is disabled');
  assert.equal(typeAhead(opts, 'a', 2), 0, 'wraps');
  assert.equal(typeAhead(opts, 'av', 0), 2); assert.equal(typeAhead(opts, 'ap', 0), 0, 'a growing word keeps the current row');
  assert.equal(typeAhead(opts, 'ban', 0), -1); assert.equal(typeAhead(opts, 'z', 0), -1); assert.equal(typeAhead(opts, '', 0), -1);
});
test('never ship a native select: no <select> in src', () => {
  for (const f of readdirSync('src').filter((n) => /\.(ts|html|css)$/.test(n))) {
    const t = readFileSync('src/' + f, 'utf8');
    assert.ok(!/<select\b/i.test(t) && !/createElement\(\s*['"]select['"]/i.test(t) && !(f.endsWith('.css') && /(^|[\s,}])select\s*[{,]/m.test(t.replace(/\/\*[\s\S]*?\*\//g, ''))), 'native select found in src/' + f);
  }
});
