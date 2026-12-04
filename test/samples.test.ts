import { test } from 'vitest';
import assert from 'node:assert/strict';
import { SAMPLES } from '../src/samples';
import { validateStack } from '../src/format';
import { parseScript, runHandler } from '../src/script';

// Minimal player: same object lookup and navigation rules as src/app.js.
function player(stack) {
  const P: any = { stack, cur: 0, vars: {}, alerts: [] };
  const card = () => P.stack.cards[P.cur];
  const objs = () => P.stack.backgrounds.find((b) => b.id === card().bg).objects.concat(card().objects);
  const find = (kind, name) => {
    const o = objs().find((x) => x.type === kind && x.name.toLowerCase() === String(name).toLowerCase());
    if (!o) throw new Error('no ' + kind + ' ' + name);
    return o;
  };
  const fire = (o, name) => {
    let go = null;
    const host = {
      get: (r, p) => (r.me ? o : find(r.kind, r.name))[p],
      set: (r, p, v) => { (r.me ? o : find(r.kind, r.name))[p] = p === 'visible' ? v === true : String(v); },
      go: (d, a) => { go = d === 'to' ? P.stack.cards.findIndex((c) => c.name.toLowerCase() === String(a).toLowerCase()) : 0; if (go < 0) throw new Error('no card ' + a); },
      beep() {}, ask: () => '', answer: (m) => P.alerts.push(m), cardCount: () => P.stack.cards.length,
    };
    const p = parseScript(o.script);
    assert.deepEqual(p.errors, [], o.name);
    runHandler(p, name, host, P.vars);
    if (go !== null) { P.cur = go; open(); }
  };
  const open = () => objs().filter((o) => o.script).forEach((o) => fire(o, 'openCard'));
  P.tap = (name) => fire(objs().find((o) => o.type === 'button' && o.name === name), 'mouseUp');
  P.type = (name, v) => { find('field', name).text = v; };
  P.text = (name) => find('text', name).text;
  P.open = open; P.objs = objs;
  return P;
}

test('every sample validates and all scripts parse', () => {
  for (const [name, make] of Object.entries(SAMPLES)) {
    const s = make();
    assert.ok(validateStack(s).ok, name);
    for (const o of s.backgrounds.concat(s.cards).flatMap((x) => x.objects)) assert.deepEqual(parseScript(o.script).errors, [], name + '/' + o.name);
  }
});

test('Reading Log keeps a running total across cards', () => {
  const P = player(SAMPLES['Reading Log']());
  P.open();
  P.type('Student', 'Ana'); P.type('Book', 'Matilda'); P.type('Pages', '30'); P.tap('Add entry');
  assert.equal(P.text('Status'), 'Saved. Total pages: 30');
  assert.equal(P.type('Pages', ''), undefined);
  P.type('Book', 'BFG'); P.type('Pages', '20'); P.tap('Add entry');
  P.tap('Summary tab');
  assert.equal(P.cur, 1);
  assert.equal(P.text('Entries'), 'Entries: 2');
  assert.equal(P.text('Pages total'), 'Total pages: 50');
  assert.equal(P.text('Average'), 'Average: 25 pages');
  assert.equal(P.text('Latest'), 'Latest: Ana read BFG (20 pages)');
  P.tap('Reset');
  assert.equal(P.vars.total, 0);
});

test('Reading Log rejects missing name or pages', () => {
  const P = player(SAMPLES['Reading Log']());
  P.open(); P.tap('Add entry');
  P.type('Student', 'Ana'); P.tap('Add entry');
  assert.equal(P.alerts.length, 2);
  assert.ok(!('total' in P.vars) || P.vars.total === 0);
});

test('Clinic Triage gives the right risk and advice', () => {
  const run = (fever, breathing, danger) => {
    const P = player(SAMPLES['Clinic Triage']());
    assert.equal(P.stack.cards.length, 6);
    P.open(); P.type('Name', 'Raj'); P.type('Age', '4'); P.tap('Start');
    for (const a of [fever, breathing, danger]) P.tap(a ? 'Yes' : 'No');
    return [P, P.text('Result')];
  };
  assert.match(run(false, false, false)[1], /^LOW/);
  assert.match(run(true, false, false)[1], /^MEDIUM/);
  assert.match(run(true, true, false)[1], /^HIGH RISK: fever/);
  const [P, r] = run(false, false, true);
  assert.match(r, /danger sign/);
  assert.equal(P.text('Patient line'), 'Patient: Raj, age 4');
  P.tap('Advice');
  assert.match(P.text('Advice'), /hospital/);
  P.tap('Reset');
  assert.equal(P.cur, 0);
  assert.equal(P.objs().find((o) => o.name === 'Name').text, '');
});

test('every built-in sample has a one-line description for the picker', async () => {
  const { SAMPLE_INFO } = await import('../src/samples');
  assert.deepEqual(Object.keys(SAMPLE_INFO).sort(), Object.keys(SAMPLES).sort());
  for (const t of Object.values(SAMPLE_INFO)) assert.ok(t.length > 10 && t.length <= 70);
});
