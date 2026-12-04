import { test } from 'vitest';
import assert from 'node:assert/strict';
import { STARTERS, STARTER_INFO } from '../src/starters';
import { SAMPLES } from '../src/samples';
import { validateStack, parseStack } from '../src/format';
import { parseScript, runHandler } from '../src/script';
const TICKS = ['Passport', 'Phone charger', 'Water bottle', 'Snacks', 'Umbrella', 'Notebook'];

// Same minimal player as test/samples.test.ts: object lookup and navigation like src/app.ts.
function player(stack) {
  const P: any = { stack, cur: 0, vars: JSON.parse(JSON.stringify(stack.vars || {})) };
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
      beep() {}, ask: () => '', answer() {}, cardCount: () => P.stack.cards.length,
    };
    const p = parseScript(o.script);
    assert.deepEqual(p.errors, [], o.name);
    runHandler(p, name, host, P.vars);
    if (go !== null) { P.cur = go; open(); }
  };
  const open = () => objs().filter((o) => o.script).forEach((o) => fire(o, 'openCard'));
  P.tap = (name) => fire(objs().find((o) => o.type === 'button' && o.name === name), 'mouseUp');
  P.text = (name) => objs().find((o) => o.name === name).text;
  P.label = (name) => objs().find((o) => o.type === 'button' && o.name === name).text;
  P.open = open;
  return P;
}
const RIGHT = [1, 3, 2, 1, 3]; // right answer button number on each question card

test('every starter validates, parses with no script errors and stays small', () => {
  assert.deepEqual(Object.keys(STARTER_INFO).sort(), Object.keys(STARTERS).sort());
  for (const [name, make] of Object.entries(STARTERS)) {
    const s = make();
    assert.ok(validateStack(s).ok, name);
    assert.ok(!(name in SAMPLES), 'starters stay out of the samples list');
    assert.ok(STARTER_INFO[name].length > 10 && STARTER_INFO[name].length <= 70);
    for (const o of s.backgrounds.concat(s.cards).flatMap((x) => x.objects)) {
      assert.deepEqual(parseScript(o.script).errors, [], name + '/' + o.name);
      assert.ok(o.w >= 44 && o.h >= 44 || o.type === 'text', name + '/' + o.name + ' touch size');
      assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.w <= 360 && o.y + o.h <= 560, name + '/' + o.name + ' inside the card');
    }
    const json = JSON.stringify(s);
    assert.ok(json.length < 20000, name);
    assert.equal(parseStack(json).name, name);
  }
});

test('Quiz Maker scores 5 of 5 with right answers and 0 with wrong ones', () => {
  const run = (pick) => {
    const P = player(STARTERS['Quiz Maker']());
    assert.equal(P.stack.cards.length, 6);
    P.open();
    for (let i = 0; i < 5; i++) { P.tap('Answer ' + pick(i)); P.tap('Next'); }
    return P;
  };
  let P = run((i) => RIGHT[i]);
  assert.equal(P.stack.cards[P.cur].name, 'Result');
  assert.equal(P.text('Score'), 'You scored 5 of 5');
  assert.match(P.text('Message'), /Perfect/);
  P = run((i) => (RIGHT[i] % 3) + 1);
  assert.equal(P.text('Score'), 'You scored 0 of 5');
  assert.match(P.text('Message'), /Keep going/);
});

test('Quiz Maker shows feedback and middle scores get their own message', () => {
  const P = player(STARTERS['Quiz Maker']());
  P.open();
  P.tap('Answer 2');
  assert.equal(P.text('Feedback'), 'Not quite');
  P.tap('Next');
  P.tap('Answer 3');
  assert.equal(P.text('Feedback'), 'Correct');
  for (let i = 2; i < 5; i++) { P.tap('Next'); P.tap('Answer ' + RIGHT[i]); }
  P.tap('Next');
  assert.equal(P.text('Score'), 'You scored 4 of 5');
  assert.match(P.text('Message'), /Good work/);
});

test('Quiz Maker cannot be scored twice on one card, even right after a wrong tap', () => {
  const P = player(STARTERS['Quiz Maker']());
  P.open();
  P.tap('Answer 1'); P.tap('Answer 1'); P.tap('Answer 1');
  assert.equal(P.vars.score, 1);
  assert.match(P.text('Feedback'), /Already answered/);
  P.tap('Next'); P.tap('Answer 1'); P.tap('Answer 3');
  assert.equal(P.vars.score, 1);
});

test('Quiz Maker Try again resets the score and returns to card 1', () => {
  const P = player(STARTERS['Quiz Maker']());
  P.open();
  for (let i = 0; i < 5; i++) { P.tap('Answer ' + RIGHT[i]); P.tap('Next'); }
  P.tap('Try again');
  assert.equal(P.cur, 0);
  assert.equal(P.vars.score, 0);
  for (let i = 0; i < 5; i++) { P.tap('Answer ' + RIGHT[i]); P.tap('Next'); }
  assert.equal(P.text('Score'), 'You scored 5 of 5');
});

test('Quiz Maker first card explains how to edit', () => {
  const P = player(STARTERS['Quiz Maker']());
  assert.match(P.text('How to edit'), /How to edit this quiz/);
});

test('Checklist counts done items and Clear all resets', () => {
  const P = player(STARTERS['Checklist']());
  P.open();
  assert.equal(P.text('Count'), 'Done: 0 of 6');
  P.tap('Tick Passport'); P.tap('Tick Water bottle');
  assert.equal(P.text('Count'), 'Done: 2 of 6');
  assert.equal(P.label('Tick Passport'), '[x]');
  P.tap('Tick Passport');
  assert.equal(P.label('Tick Passport'), '[ ]');
  assert.equal(P.text('Count'), 'Done: 1 of 6');
  for (let i = 1; i <= 6; i++) if (i !== 3) P.tap('Tick ' + TICKS[i - 1]);
  assert.equal(P.text('Count'), 'Done: 6 of 6');
  P.tap('Clear all');
  assert.equal(P.text('Count'), 'Done: 0 of 6');
  for (let i = 1; i <= 6; i++) assert.equal(P.label('Tick ' + TICKS[i - 1]), '[ ]');
  P.tap('Tick Phone charger');
  assert.equal(P.text('Count'), 'Done: 1 of 6');
  assert.equal(P.label('Tick Phone charger'), '[x]');
});

test('Mini Blog moves between Home, posts and About, with Home on every card', () => {
  const P = player(STARTERS['Mini Blog']());
  assert.equal(P.stack.cards.length, 4);
  P.open();
  P.tap('Read post 1'); assert.equal(P.stack.cards[P.cur].name, 'Post 1');
  P.tap('Back'); assert.equal(P.stack.cards[P.cur].name, 'Home');
  P.tap('Read post 2'); assert.equal(P.stack.cards[P.cur].name, 'Post 2');
  P.tap('Home'); assert.equal(P.cur, 0);
  P.tap('About me'); assert.equal(P.stack.cards[P.cur].name, 'About');
  P.tap('Home'); assert.equal(P.cur, 0);
  const s = STARTERS['Mini Blog']();
  assert.ok(s.cards.some((c) => c.objects.some((o) => o.type === 'image' && o.src.startsWith('data:image/png;base64,'))));
  assert.equal(s.backgrounds.length, 1);
});
