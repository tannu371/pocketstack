import test from 'node:test';
import assert from 'node:assert/strict';
import { newStack, newObject, validateStack, parseStack, serializeStack, jsonForHtml } from '../src/format.js';
import { SAMPLES } from '../src/samples.js';
import { parseScript } from '../src/script.js';

test('new stack is valid and round-trips', () => {
  const s = newStack('T');
  s.cards[0].objects.push(newObject('button', { text: 'Go' }));
  const back = parseStack(serializeStack(s));
  assert.deepEqual(back, s);
});

test('validation catches bad stacks', () => {
  assert.equal(validateStack(null).ok, false);
  assert.equal(validateStack({ v: 2 }).ok, false);
  const s = newStack();
  s.cards[0].bg = 'nope';
  assert.match(validateStack(s).errors[0], /unknown background/);
  const t = newStack();
  t.cards[0].objects.push({ type: 'blob', x: 1, y: 1, w: 1, h: 1 });
  assert.match(validateStack(t).errors[0], /unknown type/);
  assert.throws(() => parseStack('{nope'), /bad JSON/);
});

test('normalize fills defaults', () => {
  const s = newStack();
  s.cards[0].objects.push({ type: 'text', x: 0, y: 0, w: 10, h: 10 });
  const o = parseStack(JSON.stringify(s)).cards[0].objects[0];
  assert.equal(o.visible, true);
  assert.equal(o.script, '');
  assert.ok(o.id);
});

test('jsonForHtml never emits a literal "<"', () => {
  const s = newStack('</script><b>');
  const j = jsonForHtml(s);
  assert.ok(!j.includes('<'));
  assert.equal(JSON.parse(j).name, '</script><b>');
});

test('sample stacks are valid and every script parses cleanly', () => {
  for (const make of Object.values(SAMPLES)) {
    const s = parseStack(JSON.stringify(make()));
    for (const o of [...s.backgrounds.flatMap((b) => b.objects), ...s.cards.flatMap((c) => c.objects)]) {
      assert.deepEqual(parseScript(o.script).errors, [], o.name);
    }
  }
});
