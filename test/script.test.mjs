import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScript, runHandler } from '../src/script.js';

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
  const vars = {};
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
