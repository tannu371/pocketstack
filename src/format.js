// Stack format v2 (v1 files still load). See docs/stack-format.md.
export const FORMAT_VERSION = 2;
const OLDEST_VERSION = 1;
export const CARD_W = 360;
export const CARD_H = 560;
export const OBJECT_TYPES = ['button', 'field', 'text', 'image'];

let uidCounter = 0;
export function uid(prefix) {
  uidCounter += 1;
  return prefix + Date.now().toString(36) + uidCounter.toString(36) + Math.random().toString(36).slice(2, 5);
}

export function newObject(type, over) {
  const base = { id: uid('o'), type, name: '', x: 40, y: 40, w: 140, h: 48, text: '', src: '', visible: true, script: '' };
  if (type === 'button') { base.text = 'Button'; base.name = 'Button'; }
  if (type === 'field') { base.h = 48; base.w = 240; base.name = 'Field'; }
  if (type === 'text') { base.w = 240; base.h = 60; base.text = 'Some text'; base.name = 'Text'; }
  if (type === 'image') { base.w = 160; base.h = 120; base.name = 'Image'; }
  return Object.assign(base, over || {});
}

export function newStack(name) {
  const bg = { id: uid('b'), name: 'Background 1', objects: [] };
  const card = { id: uid('c'), name: 'Card 1', bg: bg.id, objects: [] };
  return { v: FORMAT_VERSION, name: name || 'Untitled Stack', vars: {}, backgrounds: [bg], cards: [card] };
}

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

function checkObject(o, where, errors) {
  if (!o || typeof o !== 'object') { errors.push(where + ': object is not an object'); return; }
  if (!OBJECT_TYPES.includes(o.type)) errors.push(where + ': unknown type ' + JSON.stringify(o.type));
  for (const k of ['x', 'y', 'w', 'h']) if (!isNum(o[k])) errors.push(where + ': ' + k + ' must be a number');
}

export function validateStack(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['stack is not an object'] };
  if (!Number.isInteger(s.v) || s.v < OLDEST_VERSION || s.v > FORMAT_VERSION) errors.push('unsupported version ' + s.v);
  if (!Array.isArray(s.backgrounds) || s.backgrounds.length === 0) errors.push('needs at least one background');
  if (!Array.isArray(s.cards) || s.cards.length === 0) errors.push('needs at least one card');
  if (s.vars !== undefined) {
    if (!s.vars || typeof s.vars !== 'object' || Array.isArray(s.vars)) errors.push('vars must be an object');
    else for (const k of Object.keys(s.vars)) if (!['string', 'number', 'boolean'].includes(typeof s.vars[k]) || (typeof s.vars[k] === 'number' && !Number.isFinite(s.vars[k]))) errors.push('variable ' + k + ' must be text, a number or true/false');
  }
  if (errors.length) return { ok: false, errors };
  const bgIds = new Set();
  s.backgrounds.forEach((b, i) => {
    if (!b.id) errors.push('background ' + i + ': missing id');
    bgIds.add(b.id);
    if (!Array.isArray(b.objects)) errors.push('background ' + i + ': objects must be a list');
    else b.objects.forEach((o, j) => checkObject(o, 'background ' + i + ' object ' + j, errors));
  });
  s.cards.forEach((c, i) => {
    if (!c.id) errors.push('card ' + i + ': missing id');
    if (!bgIds.has(c.bg)) errors.push('card ' + i + ': unknown background');
    if (!Array.isArray(c.objects)) errors.push('card ' + i + ': objects must be a list');
    else c.objects.forEach((o, j) => checkObject(o, 'card ' + i + ' object ' + j, errors));
  });
  return { ok: errors.length === 0, errors };
}

// Fill defaults on a validated stack. Throws Error listing problems.
export function normalizeStack(s) {
  const r = validateStack(s);
  if (!r.ok) throw new Error('Invalid stack: ' + r.errors.slice(0, 3).join('; '));
  const fix = (o) => Object.assign({ id: uid('o'), name: '', text: '', src: '', visible: true, script: '' }, o, { visible: o.visible !== false });
  s.v = FORMAT_VERSION; // v1 -> v2: adds stack variables
  s.vars = Object.assign({}, s.vars);
  s.name = String(s.name || 'Untitled Stack');
  s.backgrounds.forEach((b) => { b.name = String(b.name || 'Background'); b.objects = b.objects.map(fix); });
  s.cards.forEach((c) => { c.name = String(c.name || ''); c.objects = c.objects.map(fix); });
  return s;
}

export function serializeStack(s) { return JSON.stringify(s); }

export function parseStack(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error('Not a valid stack file (bad JSON)'); }
  return normalizeStack(data);
}

// JSON safe to put inside a <script type="application/json"> element.
export function jsonForHtml(s) {
  return JSON.stringify(s).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
