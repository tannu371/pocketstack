import { test } from 'vitest';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { parseScript, runHandler, ScriptError, checkLink, type Host } from '../src/script';
import { stepsToScript, scriptToSteps, counterName, stepWords, type Step, type Dir, type Value, type Obj, type Cond, type ActionEvent } from '../src/actions';
import { SAMPLES } from '../src/samples';

const RUNS = 300;

// ---------- generators ----------
const word = fc.stringOf(fc.constantFrom(...'abcXYZ019 .,!?\'-&'.split('')), { maxLength: 8 });
const names = fc.constantFrom('total', 'score', 'n1', 'a_b', '_x', 'pages');
const fieldNames = fc.constantFrom('Name', 'Age', 'my field');
const objs: fc.Arbitrary<Obj> = fc.oneof(
  fc.constant<Obj>({ kind: 'me' }),
  fc.record({ kind: fc.constantFrom('button', 'field', 'text', 'image' as const), name: fc.constantFrom('A', 'Answer', 'my box') }) as fc.Arbitrary<Obj>);
const num = fc.oneof(fc.nat(1000), fc.integer({ min: 0, max: 99 }).map((n) => n / 10));
const links = fc.constantFrom('https://example.com/a', 'mailto:a@b.co', 'tel:+15551234', 'javascript:alert(1)', 'ftp://x.y', 'https://', ' http://spaced.example ');
const values: fc.Arbitrary<Value> = fc.oneof(
  links.map((v): Value => ({ t: 'text', v })), fc.constant<Value>({ t: 'allfields' }),
  word.map((v): Value => ({ t: 'text', v })), num.map((v): Value => ({ t: 'num', v })),
  fieldNames.map((name): Value => ({ t: 'field', name })), names.map((name): Value => ({ t: 'counter', name })));
const numVals = num.map((v): Value => ({ t: 'num', v }));
const conds: fc.Arbitrary<Cond> = fc.record({ left: values, op: fc.constantFrom('is', 'isnot', 'contains', 'more', 'less' as const), right: values });
const leaf: fc.Arbitrary<Step> = fc.oneof(
  fc.constantFrom<Dir>('next', 'prev', 'first', 'last').map((dir): Step => ({ k: 'go', dir })),
  values.map((card): Step => ({ k: 'goCard', card })),
  objs.map((obj): Step => ({ k: 'show', obj })), objs.map((obj): Step => ({ k: 'hide', obj })),
  fc.record({ obj: objs, value: values }).map((r): Step => ({ k: 'setText', ...r })),
  fc.record({ counter: names, value: values }).map((r): Step => ({ k: 'remember', ...r })),
  fc.record({ counter: names, value: numVals }).map((r): Step => ({ k: 'addTo', ...r })),
  values.map((value): Step => ({ k: 'answer', value })),
  fc.record({ question: values }).map((r): Step => ({ k: 'ask', ...r })),
  fc.record({ question: values, keep: fc.oneof(names.map((name) => ({ kind: 'counter', name }) as const), objs) }).map((r): Step => ({ k: 'ask', ...r })),
  fc.constant<Step>({ k: 'beep' }),
  values.map((url): Step => ({ k: 'openLink', url })), values.map((value): Step => ({ k: 'copy', value })));
const steps = (depth: number): fc.Arbitrary<Step[]> => {
  const one: fc.Arbitrary<Step> = depth <= 0 ? leaf : fc.oneof(leaf, leaf, leaf,
    fc.record({ cond: conds, then: steps(depth - 1), else: steps(depth - 1) }).map((r): Step => ({ k: 'if', ...r })),
    fc.record({ count: fc.integer({ min: 0, max: 3 }), body: steps(depth - 1) }).map((r): Step => ({ k: 'repeat', count: { t: 'num', v: r.count }, body: r.body })));
  return fc.array(one, { maxLength: 4 });
};
const nonEmpty = steps(3).filter((l) => l.length > 0);
const events = fc.constantFrom<ActionEvent>('mouseUp', 'openCard');

// ---------- stub host ----------
type Log = unknown[][];
function mkHost() {
  const log: Log = [];
  const fields: Record<string, unknown> = { Name: 'Ann', Age: '7', 'my field': '' };
  const host: Host = {
    get: (r, p) => ('me' in r ? 'ME' : p === 'text' ? fields[r.name] : ''),
    set: (r, p, v) => { log.push(['set', 'me' in r ? 'me' : r.name, p, v]); if (!('me' in r) && p === 'text') fields[r.name] = v; },
    go: (d, a) => log.push(['go', d, a]), beep: () => log.push(['beep']),
    ask: (qq) => { log.push(['ask', qq]); return 'Ann'; }, answer: (m) => { log.push(['answer', m]); },
    cardCount: () => 5,
    allFields: () => Object.entries(fields).map(([k, v]) => k + ': ' + (v === undefined ? '' : String(v))).join('\n'),
    openLink: (u) => { log.push(['open', u]); }, copy: (t) => { log.push(['copy', t]); },
  };
  return { host, log, fields };
}
const runScript = (src: string, event: ActionEvent) => {
  const h = mkHost(); const vars: Record<string, string | number | boolean> = {}; let error = false;
  try { runHandler(parseScript(src), event, h.host, vars); } catch (e) { if (!(e instanceof ScriptError)) throw e; error = true; }
  return { log: h.log, vars, error };
};

// ---------- reference: what each step is supposed to do ----------
const isNum = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));
const str = (v: unknown) => (v === undefined || v === null ? '' : typeof v === 'number' ? String(Math.round(v * 1e9) / 1e9) : String(v));
class Fail extends Error {}
function reference(list: Step[]) {
  const h = mkHost(); const vars: Record<string, unknown> = {};
  const ev = (v: Value): unknown => v.t === 'text' ? v.v : v.t === 'num' ? v.v : v.t === 'field' ? h.fields[v.name] : v.t === 'allfields' ? Object.entries(h.fields).map(([k, x]) => k + ': ' + (x === undefined ? '' : String(x))).join('\n') : (Object.prototype.hasOwnProperty.call(vars, v.name) ? vars[v.name] : v.name);
  const toNum = (v: unknown) => { if (!isNum(v)) throw new Fail(); return Number(v); };
  const nm = (o: Obj) => (o.kind === 'me' ? 'me' : o.name);
  const setText = (o: Obj, v: unknown) => { h.log.push(['set', nm(o), 'text', v]); if (o.kind !== 'me') h.fields[o.name] = v; };
  const keepTo = (t: NonNullable<Extract<Step, { k: 'ask' }>['keep']>, v: string) => { if (t.kind === 'counter') vars[t.name] = v; else { h.log.push(['set', nm(t), 'text', v]); if (t.kind !== 'me') h.fields[t.name] = v; } };
  const cmp = (c: Cond): boolean => {
    const a = ev(c.left), b = ev(c.right);
    if (c.op === 'contains') return str(a).toLowerCase().includes(str(b).toLowerCase());
    let d: number;
    if (isNum(a) && isNum(b)) d = Number(a) - Number(b); else { const x = str(a).toLowerCase(), y = str(b).toLowerCase(); d = x < y ? -1 : x > y ? 1 : 0; }
    return c.op === 'is' ? d === 0 : c.op === 'isnot' ? d !== 0 : c.op === 'more' ? d > 0 : d < 0;
  };
  const go = (l: Step[]) => {
    for (const s of l) {
      switch (s.k) {
        case 'go': h.log.push(['go', s.dir, undefined]); break;
        case 'goCard': h.log.push(['go', 'to', ev(s.card)]); break;
        case 'show': h.log.push(['set', nm(s.obj), 'visible', true]); break;
        case 'hide': h.log.push(['set', nm(s.obj), 'visible', false]); break;
        case 'setText': setText(s.obj, ev(s.value)); break;
        case 'remember': vars[s.counter] = ev(s.value); break;
        case 'addTo': vars[s.counter] = toNum(vars[s.counter] || 0) + toNum(ev(s.value)); break;
        case 'answer': h.log.push(['answer', str(ev(s.value))]); break;
        case 'ask': h.log.push(['ask', str(ev(s.question))]); vars.it = 'Ann'; if (s.keep) keepTo(s.keep, 'Ann'); break;
        case 'beep': h.log.push(['beep']); break;
        case 'openLink': { let u: string; try { u = checkLink(str(ev(s.url))); } catch (e) { throw new Fail(); } h.log.push(['open', u]); break; }
        case 'copy': h.log.push(['copy', str(ev(s.value))]); break;
        case 'if': go(cmp(s.cond) ? s.then : s.else); break;
        case 'repeat': { const n = Math.floor(toNum(ev(s.count))); for (let i = 0; i < n; i++) go(s.body); break; }
      }
    }
  };
  let error = false;
  try { go(list); } catch (e) { if (!(e instanceof Fail)) throw e; error = true; }
  return { log: h.log, vars, error };
}

// ---------- tests ----------
test('random steps become a script that parses with no error', () => {
  fc.assert(fc.property(events, nonEmpty, (ev, l) => {
    const src = stepsToScript(ev, l);
    assert.deepEqual(parseScript(src).errors, [], src);
  }), { numRuns: RUNS });
});

test('round trip: steps -> script -> the same steps', () => {
  fc.assert(fc.property(events, nonEmpty, (ev, l) => {
    const src = stepsToScript(ev, l);
    const r = scriptToSteps(src);
    assert.ok(r.ok, src);
    if (r.ok) { assert.equal(r.event, ev); assert.deepEqual(r.steps, l, src); assert.equal(stepsToScript(r.event, r.steps), src); }
  }), { numRuns: RUNS });
});

test('the generated script does what the steps say', () => {
  fc.assert(fc.property(events, nonEmpty, (ev, l) => {
    const a = runScript(stepsToScript(ev, l), ev), b = reference(l);
    assert.deepEqual(a.log, b.log);
    assert.equal(a.error, b.error);
    if (!a.error) assert.deepEqual(a.vars, b.vars);
  }), { numRuns: RUNS });
});

test('no steps is an empty script, and an empty script is no steps', () => {
  assert.equal(stepsToScript('mouseUp', []), '');
  assert.deepEqual(scriptToSteps('  \n'), { ok: true, event: 'mouseUp', steps: [] });
  assert.deepEqual(scriptToSteps('on openCard\nend openCard'), { ok: true, event: 'openCard', steps: [] });
});

test('quotes and line breaks in typed words cannot break the script', () => {
  const src = stepsToScript('mouseUp', [{ k: 'answer', value: { t: 'text', v: 'say "hi"\nnow' } }]);
  assert.deepEqual(parseScript(src).errors, []);
  assert.deepEqual(runScript(src, 'mouseUp').log, [['answer', "say 'hi' now"]]);
});

test('counter names are always one safe word', () => {
  fc.assert(fc.property(fc.string({ maxLength: 40 }), (s) => {
    const n = counterName(s);
    assert.match(n, /^[a-z_][a-z0-9_]*$/);
    const src = stepsToScript('mouseUp', [{ k: 'remember', counter: n, value: { t: 'num', v: 1 } }, { k: 'addTo', counter: n, value: { t: 'num', v: 2 } }]);
    assert.deepEqual(parseScript(src).errors, []);
    assert.equal(runScript(src, 'mouseUp').vars[n], 3);
    assert.equal(counterName(n), n);
  }), { numRuns: RUNS });
  assert.equal(counterName('Total pages'), 'total_pages');
  assert.equal(counterName('it'), 'it_');
  assert.equal(counterName('7 days'), 'c_7_days');
  assert.equal(counterName(''), 'counter');
});

test('scripts the builder cannot show return ok:false with a plain reason and are not changed', () => {
  const bad = [
    'on mouseUp\n  frobnicate now\nend mouseUp',
    'on mouseUp\n  -- a note\n  play beep\nend mouseUp',
    'on mouseUp\n  play beep\nend mouseUp\non openCard\n  play beep\nend openCard',
    'on mouseUp\n  play beep\nend mouseUp\non mouseUp\n  play beep\nend mouseUp',
    'on closeCard\n  play beep\nend closeCard',
    'on mouseUp\n  put 1 + 2 into n\nend mouseUp',
    'on mouseUp\n  put "a" & "b" into n\nend mouseUp',
    'on mouseUp\n  global a, b\nend mouseUp',
    'on mouseUp\n  set width of me to 50\nend mouseUp',
    'on mouseUp\n  if a = 1 and b = 2 then\n    play beep\n  end if\nend mouseUp',
    'on mouseUp\n  put it into n\nend mouseUp',
    'on mouseUp\n  go to card "Missing\nend mouseUp',
    'on mouseUp\n  go next card',
    'not a script at all',
  ];
  for (const s of bad) {
    const r = scriptToSteps(s);
    assert.equal(r.ok, false, s);
    if (!r.ok) assert.match((r as { reason: string }).reason, /^This script is custom/);
  }
  fc.assert(fc.property(fc.fullUnicodeString({ maxLength: 80 }), (s) => { scriptToSteps(s); }), { numRuns: RUNS });
});

test('words for every step are plain', () => {
  fc.assert(fc.property(nonEmpty, (l) => {
    const walk = (a: Step[]) => { for (const s of a) { assert.ok(stepWords(s).length > 0); assert.doesNotMatch(stepWords(s), /variable|handler/i); if (s.k === 'if') { walk(s.then); walk(s.else); } if (s.k === 'repeat') walk(s.body); } };
    walk(l);
  }), { numRuns: 100 });
});

test('every script in every sample converts to steps or says why not, never throws, and keeps its behavior', () => {
  let converted = 0, custom = 0;
  for (const make of Object.values(SAMPLES)) {
    const st = make();
    const objects = [...st.backgrounds.flatMap((b) => b.objects), ...st.cards.flatMap((c) => c.objects)];
    for (const o of objects) {
      if (!o.script) continue;
      const r = scriptToSteps(o.script);
      if (!r.ok) { custom++; assert.ok((r as { reason: string }).reason.length > 5); continue; }
      converted++;
      const back = stepsToScript(r.event, r.steps);
      assert.deepEqual(parseScript(back).errors, [], back);
      const again = scriptToSteps(back);
      assert.ok(again.ok); if (again.ok) assert.deepEqual(again.steps, r.steps);
      const norm = (x: ReturnType<typeof runScript>) => JSON.stringify(x.log.map((e) => (e[0] === 'set' ? [e[0], e[1], e[2], str(e[3])] : e)));
      assert.equal(norm(runScript(back, r.event)), norm(runScript(o.script, r.event)), o.name);
    }
  }
  assert.ok(converted >= 20, 'converted ' + converted);
  console.log('samples: ' + converted + ' scripts convert, ' + custom + ' stay custom');
});

test('open link and copy: what a script may open, and what the builder writes', () => {
  assert.equal(checkLink(' https://example.com/a?b=1#c '), 'https://example.com/a?b=1#c');
  for (const ok of ['http://a.b', 'mailto:me@x.org', 'tel:+1 555'.replace(' ', ''), 'HTTPS://EXAMPLE.COM']) assert.equal(checkLink(ok), ok);
  for (const bad of ['', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'ftp://x.y', 'blob:https://a/b', 'vbscript:x', 'java\nscript:alert(1)', 'https://', 'example.com', '//evil.example', 'https://a b', 'x'.repeat(2049)]) assert.throws(() => checkLink(bad), ScriptError, bad);
  assert.equal(checkLink('https://a.co/' + 'x'.repeat(2048 - 13)).length, 2048);
  const r = runScript('on mouseUp\n  open link "https://example.com"\n  copy "Name: " & field "Name" & " ok"\n  copy all fields\nend mouseUp', 'mouseUp');
  assert.deepEqual(r.log, [['open', 'https://example.com'], ['copy', 'Name: Ann ok'], ['copy', 'Name: Ann\nAge: 7\nmy field: ']]);
  assert.equal(runScript('on mouseUp\n  open link "javascript:alert(1)"\n  beep\nend mouseUp', 'mouseUp').error, true);
  assert.deepEqual(runScript('on mouseUp\n  open link "javascript:alert(1)"\n  play beep\nend mouseUp', 'mouseUp').log, []);
  assert.ok(parseScript('on mouseUp\n  open "x"\nend mouseUp').errors.length > 0);
  // a host with no link or copy support stops with a plain error, it does not crash
  const bare: Host = { get: () => '', set: () => {}, go: () => {}, beep: () => {}, ask: () => '', answer: () => {}, cardCount: () => 1 };
  assert.throws(() => runHandler(parseScript('on mouseUp\n  copy "x"\nend mouseUp'), 'mouseUp', bare), ScriptError);
  assert.throws(() => runHandler(parseScript('on mouseUp\n  open link "https://a.b"\nend mouseUp'), 'mouseUp', bare), ScriptError);
  // the builder writes the same words and reads them back
  const steps: Step[] = [{ k: 'openLink', url: { t: 'text', v: 'https://example.com' } }, { k: 'copy', value: { t: 'allfields' } }, { k: 'copy', value: { t: 'field', name: 'Name' } }];
  const src = stepsToScript('mouseUp', steps);
  assert.equal(src, 'on mouseUp\n  open link "https://example.com"\n  copy all fields\n  copy field "Name"\nend mouseUp');
  assert.deepEqual(scriptToSteps(src), { ok: true, event: 'mouseUp', steps });
});
