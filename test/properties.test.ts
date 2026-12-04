import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { parseScript, runHandler, ScriptError, type Host, type Vars } from '../src/script';
import { jsonForHtml, parseStack, serializeStack, FORMAT_VERSION, OBJECT_TYPES } from '../src/format';

const NUM_RUNS = 300;

const host = (): Host => ({
  get: () => '', set: () => {}, go: () => {}, beep: () => {},
  ask: () => 'x', answer: () => {}, cardCount: () => 3,
});

// Text made of real PocketTalk words and punctuation: reaches deep into the parser, unlike random characters.
const vocab = ['on', 'mouseUp', 'openCard', 'end', 'if', 'then', 'else', 'repeat', 'times', 'go', 'to', 'card', 'next', 'put', 'into', 'add', 'set', 'of', 'me',
  'button', 'field', 'show', 'hide', 'ask', 'answer', 'global', 'and', 'or', 'not', 'contains', 'random', 'number', 'cards', 'true', 'it',
  '"a b"', '"', '3', '0', '1.5', '&', '&&', '+', '-', '*', '/', '(', ')', ',', '=', '<>', '<=', '--', '\n', '\n', ' ', '\t'];
const gibberish = fc.array(fc.constantFrom(...vocab), { maxLength: 40 }).map((a) => a.join(' '));

test('parser never throws on random text', () => {
  fc.assert(fc.property(fc.oneof(fc.string(), fc.fullUnicodeString(), gibberish), (src) => {
    const p = parseScript(src);
    assert.ok(Array.isArray(p.errors));
  }), { numRuns: NUM_RUNS * 3 });
});

test('anything that parses runs, and fails only with ScriptError', () => {
  fc.assert(fc.property(gibberish, (src) => {
    const p = parseScript('on mouseUp\n' + src.replace(/\bon\b/gi, 'x') + '\nend mouseUp');
    if (p.errors.length) return;
    try { runHandler(p, 'mouseUp', host(), {}); } catch (e) { assert.ok(e instanceof ScriptError, String(e)); }
  }), { numRuns: NUM_RUNS * 3 });
});

// ---- arithmetic matches JS ----
type Node = { n: number } | { op: '+' | '-' | '*' | '/'; l: Node; r: Node } | { neg: Node };
const node: fc.Arbitrary<Node> = fc.letrec<{ node: Node }>((tie) => ({
  node: fc.oneof(
    { depthSize: 'small', maxDepth: 4 },
    fc.integer({ min: 0, max: 1000 }).map((n) => ({ n })),
    fc.record({ op: fc.constantFrom('+', '-', '*', '/') as fc.Arbitrary<'+' | '-' | '*' | '/'>, l: tie('node'), r: tie('node') }),
    fc.record({ neg: tie('node') }),
  ),
})).node;

const evalNode = (e: Node): number => {
  if ('n' in e) return e.n;
  if ('neg' in e) return 0 - evalNode(e.neg); // the language reads -x as 0 - x
  const a = evalNode(e.l), b = evalNode(e.r);
  return e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : a / b;
};
const hasZeroDivide = (e: Node): boolean => {
  if ('n' in e) return false;
  if ('neg' in e) return hasZeroDivide(e.neg);
  return hasZeroDivide(e.l) || hasZeroDivide(e.r) || (e.op === '/' && evalNode(e.r) === 0);
};
const PREC = { '+': 1, '-': 1, '*': 2, '/': 2 };
// minimal parentheses: exercises precedence and left associativity
function show(e: Node, parent = 0, right = false): string {
  if ('n' in e) return String(e.n);
  if ('neg' in e) return '- ' + show(e.neg, 3); // not '--': that starts a comment
  const p = PREC[e.op];
  const s = show(e.l, p) + ' ' + e.op + ' ' + show(e.r, p, true);
  return p < parent || (p === parent && right) ? '(' + s + ')' : s;
}
const full = (e: Node): string => ('n' in e ? String(e.n) : 'neg' in e ? '(-' + full(e.neg) + ')' : '(' + full(e.l) + ' ' + e.op + ' ' + full(e.r) + ')');

test('arithmetic matches JavaScript (minimal and full parentheses)', () => {
  fc.assert(fc.property(node, (e) => {
    fc.pre(!hasZeroDivide(e));
    const want = evalNode(e);
    for (const text of [show(e), full(e)]) {
      const vars: Vars = {};
      runHandler(parseScript('on mouseUp\n  put ' + text + ' into r\nend mouseUp'), 'mouseUp', host(), vars);
      assert.ok(vars.r === want, text + ' => ' + String(vars.r) + ', JS says ' + want);
    }
  }), { numRuns: NUM_RUNS });
});

test('division by zero is a ScriptError', () => {
  fc.assert(fc.property(fc.integer(), (n) => {
    assert.throws(() => runHandler(parseScript('on mouseUp\n  put ' + Math.abs(n) + ' / 0 into r\nend mouseUp'), 'mouseUp', host(), {}), ScriptError);
  }), { numRuns: 20 });
});

// ---- export/import round trip ----
const text = fc.oneof(fc.string(), fc.fullUnicodeString(), fc.constantFrom('</script><b>', '\u2028\u2029', '"\\', '__proto__', ''));
const obj = fc.record({
  id: fc.string({ minLength: 1 }), type: fc.constantFrom(...OBJECT_TYPES), name: text,
  x: fc.integer({ min: -1000, max: 1000 }), y: fc.integer({ min: -1000, max: 1000 }),
  w: fc.integer({ min: 0, max: 1000 }), h: fc.integer({ min: 0, max: 1000 }),
  text, src: fc.oneof(fc.constant(''), fc.base64String().map((b) => 'data:image/png;base64,' + (b || 'AAAA'))), visible: fc.boolean(), script: text,
});
const varsArb = fc.dictionary(fc.oneof(fc.string(), fc.constant('__proto__')), fc.oneof(text, fc.integer(), fc.double({ noNaN: true, noDefaultInfinity: true }).filter((d) => !Object.is(d, -0)), fc.boolean()));
const stackArb = fc.record({
  v: fc.constant(FORMAT_VERSION), name: text.filter((s) => s !== ''), vars: varsArb,
  backgrounds: fc.array(fc.record({ id: fc.constant('bg'), name: text.filter((s) => s !== ''), objects: fc.array(obj, { maxLength: 4 }) }), { minLength: 1, maxLength: 1 }),
  cards: fc.array(fc.record({ id: fc.string({ minLength: 1 }), name: text, bg: fc.constant('bg'), objects: fc.array(obj, { maxLength: 4 }) }), { minLength: 1, maxLength: 4 }),
});

test('export then import gives back the same stack (JSON and HTML-embedded)', () => {
  fc.assert(fc.property(stackArb, (s) => {
    assert.deepEqual(parseStack(serializeStack(s)), s);
    const embedded = jsonForHtml(s);
    assert.ok(!embedded.includes('<') && !embedded.includes('\u2028'));
    assert.deepEqual(parseStack(embedded), s);
  }), { numRuns: NUM_RUNS });
});
