import { test } from 'vitest';
import assert from 'node:assert/strict';
import { newStack, newObject, validateStack, parseStack, serializeStack, jsonForHtml } from '../src/format';
import { SAMPLES } from '../src/samples';
import { parseScript } from '../src/script';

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
  t.cards[0].objects.push({ type: 'blob', x: 1, y: 1, w: 1, h: 1 } as any);
  assert.match(validateStack(t).errors[0], /unknown type/);
  assert.throws(() => parseStack('{nope'), /bad JSON/);
});

test('normalize fills defaults', () => {
  const s = newStack();
  s.cards[0].objects.push({ type: 'text', x: 0, y: 0, w: 10, h: 10 } as any);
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

import { FORMAT_VERSION } from '../src/format';

test('import rejects empty, non-object and structurally empty input', () => {
  assert.throws(() => parseStack(''), /bad JSON/);
  assert.throws(() => parseStack('null'), /Invalid stack/);
  assert.throws(() => parseStack('[]'), /Invalid stack/);
  assert.throws(() => parseStack('{}'), /Invalid stack/);
  assert.throws(() => parseStack(JSON.stringify({ v: 1, backgrounds: [], cards: [] })), /at least one background/);
});

test('version field: missing, old, future and string versions are refused', () => {
  const base = newStack();
  for (const v of [undefined, 0, FORMAT_VERSION + 1, String(FORMAT_VERSION), 1.5]) {
    const s = { ...base, v };
    assert.equal(validateStack(s).ok, false, String(v));
    assert.match(validateStack(s).errors[0], /unsupported version/);
  }
  assert.equal(newStack().v, FORMAT_VERSION);
});

test('every sample round-trips through serialize and parse unchanged', () => {
  for (const make of Object.values(SAMPLES)) {
    const once = parseStack(serializeStack(make()));
    assert.deepEqual(parseStack(serializeStack(once)), once);
  }
});

test('round-trip through jsonForHtml keeps hostile text intact', () => {
  const s = newStack('a</script>\u2028b');
  s.cards[0].objects.push(newObject('text', { text: '<img src=x onerror=1> & "q"' }));
  assert.deepEqual(parseStack(jsonForHtml(s)), s);
});

test('validation reports non-numeric geometry and non-list objects', () => {
  const s = newStack();
  s.cards[0].objects.push({ type: 'button', x: '1', y: NaN, w: 1, h: 1 } as any);
  const errs = validateStack(s).errors;
  assert.ok(errs.some((e) => /x must be a number/.test(e)));
  assert.ok(errs.some((e) => /y must be a number/.test(e)));
  const t = newStack(); (t.cards[0] as any).objects = 'nope';
  assert.match(validateStack(t).errors[0], /objects must be a list/);
});

test('normalize: blank names get defaults and visible:false is kept', () => {
  const s = newStack(); s.name = ''; s.cards[0].objects.push({ type: 'text', x: 0, y: 0, w: 1, h: 1, visible: false } as any);
  const n = parseStack(JSON.stringify(s));
  assert.equal(n.name, 'Untitled Stack');
  assert.equal(n.cards[0].objects[0].visible, false);
});

test('v1 stacks load and gain empty stack variables', () => {
  const old = { v: 1, name: 'Old', backgrounds: [{ id: 'b', objects: [] }], cards: [{ id: 'c', bg: 'b', objects: [] }] };
  const s = parseStack(JSON.stringify(old));
  assert.equal(s.v, FORMAT_VERSION);
  assert.deepEqual(s.vars, {});
});

test('stack variables are validated and survive JSON and HTML round-trips', () => {
  const s = newStack('V');
  s.vars = { total: 42, who: 'Ana <b>', ok: true };
  assert.equal(validateStack(s).ok, true);
  assert.deepEqual(parseStack(serializeStack(s)).vars, s.vars);
  assert.deepEqual(parseStack(jsonForHtml(s)).vars, s.vars);
  for (const bad of [[], null, 'x', { a: {} }, { a: null }, { a: NaN }]) {
    assert.equal(validateStack({ ...s, vars: bad }).ok, false, JSON.stringify(bad));
  }
});
