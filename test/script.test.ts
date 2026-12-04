import { test } from 'vitest';
import assert from 'node:assert/strict';
import { parseScript, runHandler, ScriptError } from '../src/script';

function mkHost() {
  const log = [];
  const fields = { score: '0', name: '' };
  return {
    log, fields,
    get: (r, p) => (r.me ? 'ME' : p === 'text' ? fields[r.name] : ''),
    set: (r, p, v) => { log.push(['set', r.me ? 'me' : r.name, p, v]); if (!r.me && p === 'text') fields[r.name] = v; },
    go: (d, a) => log.push(['go', d, a]),
    beep: () => log.push(['beep']),
    ask: (q) => { log.push(['ask', q]); return 'Ann'; },
    answer: (m) => log.push(['answer', m]),
    cardCount: () => 5,
  };
}
const run = (src, name = 'mouseUp', host = mkHost(), vars = {}) => { const p = parseScript(src); assert.deepEqual(p.errors, []); runHandler(p, name, host, vars); return host; };

test('go commands', () => {
  const h = run('on mouseUp\n go next card\n go to card 3\n go to card "Home"\n go previous card\nend mouseUp');
  assert.deepEqual(h.log, [['go', 'next', undefined], ['go', 'to', 3], ['go', 'to', 'Home'], ['go', 'prev', undefined]]);
});

test('show, hide, set, beep', () => {
  const h = run('on mouseUp\n hide button "A"\n show button "A"\n set text of me to "hi"\n play beep\nend mouseUp');
  assert.deepEqual(h.log, [['set', 'A', 'visible', false], ['set', 'A', 'visible', true], ['set', 'me', 'text', 'hi'], ['beep']]);
});

test('ask, answer, put into field, concat', () => {
  const h = run('on mouseUp\n ask "Name?"\n put "Hi " & it into field "name"\n answer field "name"\nend mouseUp');
  assert.equal(h.fields.name, 'Hi Ann');
  assert.deepEqual(h.log.at(-1), ['answer', 'Hi Ann']);
});

test('if/else, comparison, math', () => {
  const h = run('on mouseUp\n put 2 + 3 * 4 into n\n if n = 14 then\n  answer "yes"\n else\n  answer "no"\n end if\n if field "name" contains "x" then\n answer "bad"\n end if\nend mouseUp');
  assert.deepEqual(h.log, [['answer', 'yes']]);
});

test('repeat and add, variables persist', () => {
  const vars: any = {};
  run('on mouseUp\n repeat 3 times\n add 2 to total\n end repeat\nend mouseUp', 'mouseUp', mkHost(), vars);
  assert.equal(vars.total, 6);
});

test('handler names are case-insensitive; missing handler is a no-op', () => {
  const p = parseScript('on MOUSEUP\n beep\nend mouseUp');
  assert.equal(runHandler(p, 'mouseUp', mkHost()), true);
  assert.equal(runHandler(p, 'openCard', mkHost()), false);
});

test('syntax errors report line numbers', () => {
  const p = parseScript('on mouseUp\n frobnicate\n go to\nend mouseUp');
  assert.equal(p.errors.length, 2);
  assert.equal(p.errors[0].line, 2);
  assert.match(p.errors[0].msg, /Unknown command/);
  assert.equal(parseScript('on mouseUp\n beep').errors.length, 1);
  assert.equal(parseScript('on mouseUp\n answer "oops\nend mouseUp').errors[0].line, 2);
});

test('runtime errors and loop guard', () => {
  const p = parseScript('on mouseUp\n put "a" + 1 into x\nend mouseUp');
  assert.throws(() => runHandler(p, 'mouseUp', mkHost()), /Line 2.*not a number/);
  const q = parseScript('on mouseUp\n repeat 99999999 times\n beep\n end repeat\nend mouseUp');
  assert.throws(() => runHandler(q, 'mouseUp', mkHost()), /too long/);
});

test('go to card out of range: host error surfaces with the line number', () => {
  const host = mkHost();
  (host as any).go = (d, a) => { if (a > 5) throw new ScriptError('There is no card "' + a + '"'); };
  const p = parseScript('on mouseUp\n beep\n go to card 99\nend mouseUp');
  assert.throws(() => runHandler(p, 'mouseUp', host), /Line 3: There is no card "99"/);
});

test('unknown command, stray end and bad property are parse errors', () => {
  assert.match(parseScript('on mouseUp\n explode\nend mouseUp').errors[0].msg, /Unknown command "explode"/);
  assert.match(parseScript('on mouseUp\n set color of me to 1\nend mouseUp').errors[0].msg, /Unknown property/);
  assert.match(parseScript('on mouseUp\n end if\nend mouseUp').errors[0].msg, /Start with: on/);
  assert.match(parseScript('beep').errors[0].msg, /Start with: on/);
});

test('empty script has no handlers and no errors', () => {
  for (const src of ['', '   \n\n', '-- only a comment', undefined]) {
    const p = parseScript(src);
    assert.deepEqual(p, { handlers: {}, errors: [] });
  }
});

test('set and show/hide on fields, me, and numeric properties', () => {
  const h = run('on mouseUp\n set width of field "name" to 100\n hide me\n show field "name"\n set visible of text "t" to false\nend mouseUp');
  assert.deepEqual(h.log, [['set', 'name', 'width', 100], ['set', 'me', 'visible', false], ['set', 'name', 'visible', true], ['set', 't', 'visible', false]]);
});

test('put into field stores text; add into field does math on its text', () => {
  const h = run('on mouseUp\n put 5 into field "score"\n add 2 to field "score"\n put empty into field "name"\nend mouseUp');
  assert.equal(h.fields.score, '7');
  assert.equal(h.fields.name, '');
});

test('add to a non-numeric field is a runtime error with line', () => {
  const h = mkHost(); h.fields.name = 'abc';
  const p = parseScript('on mouseUp\n add 1 to field "name"\nend mouseUp');
  assert.throws(() => runHandler(p, 'mouseUp', h), /Line 2.*not a number/);
});

test('divide by zero and missing end repeat are reported', () => {
  const p = parseScript('on mouseUp\n put 1 / 0 into x\nend mouseUp');
  assert.throws(() => runHandler(p, 'mouseUp', mkHost()), /Line 2: Divide by zero/);
  assert.match(parseScript('on mouseUp\n repeat 2 times\n beep\nend mouseUp').errors[0].msg, /Missing "end mouseUp"/);
});

test('global declares variables that persist across handlers (cards) in one vars object', () => {
  const vars = {};
  const h = mkHost();
  runHandler(parseScript('on mouseUp\n  global count, label\n  add 2 to count\n  put "x" into label\nend mouseUp'), 'mouseUp', h, vars);
  assert.deepEqual(vars, { count: 2, label: 'x' });
  runHandler(parseScript('on openCard\n  global count\n  add 3 to count\nend openCard'), 'openCard', h, vars);
  assert.equal(vars.count, 5);
  // a declared but unset global is empty, not its own name
  runHandler(parseScript('on mouseUp\n  global fresh\n  put fresh & "!" into field "name"\nend mouseUp'), 'mouseUp', h, {});
  assert.equal(h.fields.name, '!');
});

test('global needs names and rejects junk', () => {
  assert.match(parseScript('on mouseUp\n  global\nend mouseUp').errors[0].msg, /global/);
  assert.match(parseScript('on mouseUp\n  global 3\nend mouseUp').errors[0].msg, /global/);
});

test('commands that need an object but get none are parse errors, not crashes', () => {
  for (const cmd of ['hide', 'show', 'set text of', 'put 1 into', 'add 1 to']) {
    const p = parseScript('on mouseUp\n  ' + cmd + '\nend mouseUp');
    assert.equal(p.errors.length, 1, cmd);
  }
});
