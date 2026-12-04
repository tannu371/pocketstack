import { test } from 'vitest';
import assert from 'node:assert/strict';
import { APPS } from '../src/apps';
import { APP_IMG } from '../src/app-images';
import { SAMPLES } from '../src/samples';
import { STARTERS as SAMPLE_STARTERS } from '../src/starters';
import { scriptToSteps, stepsToScript } from '../src/actions';
import { validateStack } from '../src/format';
import { parseScript, runHandler } from '../src/script';

// Minimal player: same object lookup and navigation rules as src/app.js.
function player(stack) {
  const P: any = { stack, cur: 0, vars: stack.vars, alerts: [] };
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
  P.btn = (name) => find('button', name).text;
  P.visible = (kind, name) => find(kind, name).visible;
  P.go = (name) => { P.cur = P.stack.cards.findIndex((c) => c.name === name); open(); };
  P.open = open; P.objs = objs;
  return P;
}


const make = (name: string) => APPS.find((a) => a.name === name)!.make();
const start = (name: string) => { const P = player(make(name)); P.open(); return P; };
const objectsOf = (s) => s.backgrounds.concat(s.cards).flatMap((x) => x.objects);

test('there are six apps and the old samples are untouched', () => {
  assert.equal(APPS.length, 6);
  assert.equal(Object.keys(SAMPLES).length, 4);
  for (const a of APPS) assert.ok(a.info.length > 10 && a.info.length < 90, a.name);
});

test('every app validates, parses, stays small and has no outside links', () => {
  let images = 0;
  for (const a of APPS) {
    const s = a.make();
    assert.ok(validateStack(s).ok, a.name);
    assert.ok(s.cards.length >= 4 && s.cards.length <= 7, a.name + ' cards');
    assert.equal(s.cards[0].name, 'Home'); assert.ok(s.cards.some((c) => c.name === 'Idea'));
    const json = JSON.stringify(s);
    assert.ok(json.length < 60 * 1024, a.name + ' is ' + json.length + ' bytes');
    assert.ok(!/https?:|\/\/[a-z]/i.test(json.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '')), a.name + ' has a link');
    const names = new Set(s.cards.map((c) => c.name));
    for (const o of objectsOf(s)) {
      assert.deepEqual(parseScript(o.script).errors, [], a.name + '/' + o.name);
      for (const m of o.script.matchAll(/go to card "([^"]+)"/g)) assert.ok(names.has(m[1]), a.name + ' goes to missing card ' + m[1]);
      if (o.src) { assert.ok(o.src.length < 15 * 1024, a.name + '/' + o.name); images += o.src.length; assert.ok(/^data:image\/png;base64,/.test(o.src)); }
    }
    for (const c of s.cards) for (const o of s.backgrounds[0].objects.concat(c.objects)) assert.ok(o.type !== 'button' || o.h >= 44, a.name + '/' + o.name + ' is under 44px high');
  }
  assert.ok(images < 120 * 1024, 'images ' + images);
  assert.ok(Object.keys(APP_IMG).every((k) => APP_IMG[k].length < 6 * 1024 * 4 / 3));
});

test('every app builds the same stack each time', () => {
  for (const a of APPS) assert.equal(JSON.stringify(a.make()), JSON.stringify(a.make()));
});

test('Calm Circle: the feed ends after 5 posts and time is counted', () => {
  const P = start('Calm Circle'); P.go('Feed');
  assert.equal(P.text('Pos'), 'Post 1 of 5'); assert.equal(P.text('Author'), 'Maya');
  P.tap('Thanks'); assert.equal(P.btn('Thanks'), 'Thanks 4');
  for (let i = 2; i <= 5; i++) { P.tap('Next'); assert.equal(P.text('Pos'), 'Post ' + i + ' of 5'); }
  assert.equal(P.visible('image', 'Pic5'), true); assert.equal(P.visible('image', 'Pic1'), false);
  P.tap('Next');
  assert.equal(P.text('Body'), 'You are all caught up. Go outside.');
  assert.equal(P.visible('button', 'Next'), false); assert.equal(P.visible('button', 'Thanks'), false);
  P.tap('Rest');
  assert.equal(P.text('Spent'), 'Today: 1 min 0 sec'); // 5 Next taps and 1 Thanks tap, about 10 seconds each
  assert.match(P.text('Nudge'), /Under 3 minutes/);
  P.go('Feed'); P.tap('Again');
  for (let i = 0; i < 12; i++) P.tap('Next');
  P.go('Me'); assert.match(P.text('Nudge'), /3 minutes. Lovely/);
});

test('Calm Circle: posting needs words and a mood', () => {
  const P = start('Calm Circle'); P.go('Post');
  P.tap('Post it'); assert.match(P.text('Sent'), /Write a few kind words/);
  P.tap('Chip Tired'); assert.equal(P.text('Mood line'), 'Feeling: Tired');
  P.type('Message', 'Slow day.'); P.tap('Post it');
  assert.match(P.text('Sent'), /Thank you/); assert.equal(P.vars.last, 'Slow day. (Tired)');
});

test('Table for Many: totals, fee split, same as last time, ETA', () => {
  const P = start('Table for Many'); P.go('Order');
  P.tap('Friend Me'); P.tap('Pizza'); P.tap('Salad');
  P.tap('Friend Ana'); P.tap('Noodles');
  P.tap('Friend Ben'); P.tap('Burger');
  assert.equal(P.text('Live'), 'Me $19  Ana $9  Ben $10  Cy $0');
  P.go('Group');
  assert.equal(P.text('Row1'), 'Me: $19 + $2 fee = $21'); assert.equal(P.text('Row4'), 'Cy: not eating');
  assert.equal(P.text('Fee'), 'Delivery fee $6 is shared by 3 people.');
  P.go('Order'); P.tap('Friend Cy'); P.tap('Tacos'); P.go('Group');
  assert.equal(P.text('Row4'), 'Cy: $7 + $1.5 fee = $8.5');
  P.go('Order'); P.tap('Order');
  assert.equal(P.cur, P.stack.cards.findIndex((c) => c.name === 'Done'));
  assert.equal(P.vars.prevd, 5); assert.ok(P.vars.eta >= 29 && P.vars.eta <= 36, 'eta ' + P.vars.eta);
  P.tap('New order'); assert.equal(P.vars.tot1, 0);
  P.tap('Same'); assert.equal(P.vars.tot1, 19); assert.equal(P.vars.dishes, 5);
});

test('Real Monthly Cost: dealbreakers grey homes and the real cost can reverse the order', () => {
  const P = start('Real Monthly Cost'); P.go('Rules'); P.tap('Show');
  assert.equal(P.text('Row1'), 'Elm St $1450. True cost $1670. Fits you.');
  assert.match(P.text('Row2'), /True cost \$1750/);
  assert.equal(P.text('Row3'), 'Lake View $1800. No: $300 over your rent');
  assert.equal(P.text('Row5'), 'Mill Row $1100. No: 5 min too far');
  assert.equal(P.visible('image', 'Grey3'), true); assert.equal(P.visible('image', 'Pic3'), false); assert.equal(P.visible('button', 'Star3'), false);
  assert.ok(1200 < 1450 && P.vars.true2 > P.vars.true1, 'the cheaper sticker loses');
  P.tap('Star2'); P.tap('Star1'); assert.equal(P.btn('Star1'), '\u2605');
  P.go('Shortlist');
  assert.equal(P.text('Best'), 'Best for you: Elm St'); assert.equal(P.text('TA'), '$1670'); assert.equal(P.text('CB'), '$550');
});

test('Real Monthly Cost: a time value that is not a multiple of 15 still gives whole dollars', () => {
  const P = start('Real Monthly Cost'); P.go('Rules'); P.type('TimeValue', '17'); P.tap('Show');
  assert.match(String(P.vars.true2), /^\d+$/); assert.equal(P.vars.true2, 1200 + 623); // 50 x 44 x 17 / 60 = 623.33
});

test('Safe Ride Code: fare split and the code check', () => {
  const P = start('Safe Ride Code'); P.go('Book');
  P.type('Km', '10'); P.tap('Type Plus'); P.tap('Riders 3'); P.tap('Check');
  assert.equal(P.text('Fare'), 'Fare $23. Each of 3 pays $8 (rounded up).');
  P.tap('Go'); assert.match(P.text('Fare'), /Type where from/);
  P.type('Pickup', 'Home'); P.type('Dropoff', 'Station'); P.tap('Go');
  assert.equal(P.stack.cards[P.cur].name, 'Ride');
  const code = P.vars.code; assert.ok(code >= 1001 && code <= 9999); assert.equal(P.text('Code'), String(code));
  P.tap('Driver view'); P.type('Code entry', String(code + 1)); P.tap('Check'); assert.match(P.text('Verdict'), /Wrong person/);
  P.type('Code entry', String(code)); P.tap('Check'); assert.match(P.text('Verdict'), /^Verified/);
  P.tap('Back'); P.tap('Share');
  assert.match(P.text('Msg'), /^I am riding with Dev\. Plate KA-\d+-\d+, Plus, from Home to Station\. Fare \$23\.$/);
  assert.ok(!P.text('Msg').includes(String(code)));
});

test('Think Twice Cart: budget math, impulse check and sleep on it', () => {
  const P = start('Think Twice Cart'); P.go('Setup'); P.tap('Save');
  P.go('Shop'); P.tap('Kettle');
  assert.equal(P.vars.left, 275); assert.equal(P.vars.msg, 'Added Kettle. $275 left. That is 1.7 hours of work.');
  P.go('Shop'); assert.match(P.text('Info'), /Added Kettle/);
  P.tap('Headset'); assert.equal(P.stack.cards[P.cur].name, 'Check'); assert.match(P.text('Line'), /Headset \$120 is 8 hours/);
  P.tap('Buy'); assert.match(P.text('Verdict'), /Answer all 3/);
  P.tap('Yes1'); P.tap('Yes2'); P.tap('Yes3'); P.tap('Buy'); assert.match(P.text('Verdict'), /wait/); assert.equal(P.vars.spent, 25);
  P.tap('Sleep'); assert.equal(P.vars.wish, 1); assert.equal(P.vars.saved, 120); assert.match(P.vars.msg, /Come back tomorrow/);
  P.tap('Shoes'); P.tap('No1'); P.tap('Yes2'); P.tap('Yes3'); P.tap('Buy');
  assert.equal(P.vars.spent, 110); assert.equal(P.vars.left, 190);
  P.tap('Watch'); P.tap('Yes1'); P.tap('Sleep'); P.go('Cart');
  assert.equal(P.text('Total'), '2 items. Total $110.'); assert.equal(P.text('Left'), 'Budget left: $190.');
  assert.equal(P.text('Saved'), 'You slept on 2 items and kept $270 for now.');
});

test('Think Twice Cart: going over budget is said plainly', () => {
  const P = start('Think Twice Cart'); P.go('Setup'); P.type('Budget', '30'); P.type('Limit', '500'); P.tap('Save'); P.go('Shop');
  P.tap('Watch'); assert.match(P.vars.msg, /Over budget by \$120/);
});

test('Trip Phrases: boxes move up and back, and low boxes come up more', () => {
  const P = start('Trip Phrases'); P.go('Learn');
  const first = P.vars.cur; assert.ok(first >= 1 && first <= 8);
  assert.equal(P.visible('image', 'Pic' + first), true);
  P.tap('Got it'); assert.equal(P.vars['box' + first], 2);
  P.vars.cur = first; P.tap('Got it'); assert.equal(P.vars['box' + first], 3);
  P.vars.cur = first; P.tap('Again'); assert.equal(P.vars['box' + first], 1);
  assert.equal(P.vars.streak, 0); assert.equal(P.vars.sprint, 3);
  // weighted pick: with phrase 1 in box 3 and the rest in box 1, phrase 1 shows up about a third as often
  P.vars.box1 = 3; let ones = 0;
  for (let i = 0; i < 400; i++) { P.vars.need = 'yes'; P.go('Learn'); if (P.vars.cur === 1) ones++; }
  assert.ok(ones > 5 && ones < 40, 'phrase 1 came up ' + ones + ' of 400');
  P.go('Boxes'); assert.equal(P.text('R1'), '\u00BFD\u00F3nde est\u00E1 el ba\u00F1o? (box 3)');
});

test('Checklist toggle buttons have an accessible name and say if they are ticked', () => {
  const s = SAMPLE_STARTERS.Checklist();
  const ticks = s.cards[0].objects.filter((o) => o.type === 'button' && /^Tick /.test(o.name));
  assert.equal(ticks.length, 6);
  for (const t of ticks) { assert.ok(!/\p{L}{2}/u.test(t.text)); assert.match(t.name, /^Tick [A-Za-z ]+$/); }
  assert.ok(new Set(ticks.map((t) => t.name)).size === 6);
});

test('every starter and app script shows as steps or gives a plain reason for the custom-script note, never an error', () => {
  let steps = 0, custom = 0;
  const stacks = [...Object.values(SAMPLE_STARTERS).map((m) => m()), ...APPS.map((a) => a.make())];
  for (const st of stacks) for (const o of objectsOf(st)) {
    if (!o.script) continue;
    const r = scriptToSteps(o.script);
    if (!r.ok) { custom++; assert.ok((r as { reason: string }).reason.length > 5, st.name + '/' + o.name); continue; }
    steps++;
    assert.deepEqual(parseScript(stepsToScript(r.event, r.steps)).errors, [], st.name + '/' + o.name);
  }
  assert.ok(steps > 40 && custom > 0, steps + ' as steps, ' + custom + ' custom');
  console.log('starters and apps: ' + steps + ' scripts as steps, ' + custom + ' custom');
});
