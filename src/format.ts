// Stack format v5 (v1 to v4 files still load). See docs/stack-format.md.
import { cleanTheme, type Theme } from './themes';
import { IMG_RE, cleanBack, type Back } from './backs';
export const FORMAT_VERSION = 5;
const OLDEST_VERSION = 1;
export const CARD_W = 360;
export const CARD_H = 560;
export const OBJECT_TYPES = ['button', 'field', 'text', 'image'] as const;

export type ObjectType = (typeof OBJECT_TYPES)[number];
export type VarValue = string | number | boolean;
export interface StackObject {
  id: string; type: ObjectType; name: string;
  x: number; y: number; w: number; h: number;
  text: string; src: string; visible: boolean; script: string;
}
// solo: a private, empty layer that belongs to one card ("Just this card"). Without it a background is shared by every card that uses it.
export interface Background { id: string; name: string; objects: StackObject[]; solo?: boolean }
export interface Card { id: string; name: string; bg: string; objects: StackObject[]; back?: Back }
export interface Stack { v: number; name: string; vars: Record<string, VarValue>; backgrounds: Background[]; cards: Card[]; theme?: Theme }
// Untrusted input being validated: any shape.
type Loose = any;

let uidCounter = 0;
export function uid(prefix: string): string {
  uidCounter += 1;
  return prefix + Date.now().toString(36) + uidCounter.toString(36) + Math.random().toString(36).slice(2, 5);
}

export function newObject(type: ObjectType, over?: Partial<StackObject>): StackObject {
  const base: StackObject = { id: uid('o'), type, name: '', x: 40, y: 40, w: 140, h: 48, text: '', src: '', visible: true, script: '' };
  if (type === 'button') { base.text = 'Button'; base.name = 'Button'; }
  if (type === 'field') { base.h = 48; base.w = 240; base.name = 'Field'; }
  if (type === 'text') { base.w = 240; base.h = 60; base.text = 'Some text'; base.name = 'Text'; }
  if (type === 'image') { base.w = 160; base.h = 120; base.name = 'Image'; }
  return Object.assign(base, over || {});
}

export function newCard(bg: string, name = ''): Card { return { id: uid('c'), name, bg, objects: [] }; }

export function newStack(name?: string): Stack {
  const bg = { id: uid('b'), name: 'Backdrop 1', objects: [] };
  const card = { id: uid('c'), name: 'Card 1', bg: bg.id, objects: [] };
  return { v: FORMAT_VERSION, name: name || 'Untitled Stack', vars: {}, backgrounds: [bg], cards: [card] };
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function checkObject(o: Loose, where: string, errors: string[]): void {
  if (!o || typeof o !== 'object') { errors.push(where + ': object is not an object'); return; }
  if (!(OBJECT_TYPES as readonly string[]).includes(o.type)) errors.push(where + ': unknown type ' + JSON.stringify(o.type));
  for (const k of ['x', 'y', 'w', 'h']) if (!isNum(o[k])) errors.push(where + ': ' + k + ' must be a number');
}

export function validateStack(input: unknown): { ok: boolean; errors: string[] } {
  const s: Loose = input;
  const errors: string[] = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['stack is not an object'] };
  if (!Number.isInteger(s.v) || s.v < OLDEST_VERSION || s.v > FORMAT_VERSION) errors.push('unsupported version ' + s.v);
  if (!Array.isArray(s.backgrounds) || s.backgrounds.length === 0) errors.push('needs at least one background');
  if (!Array.isArray(s.cards) || s.cards.length === 0) errors.push('needs at least one card');
  if (s.vars !== undefined) {
    if (!s.vars || typeof s.vars !== 'object' || Array.isArray(s.vars)) errors.push('vars must be an object');
    else for (const k of Object.keys(s.vars)) if (!['string', 'number', 'boolean'].includes(typeof s.vars[k]) || (typeof s.vars[k] === 'number' && !Number.isFinite(s.vars[k]))) errors.push('variable ' + k + ' must be text, a number or true/false');
  }
  if (s.theme !== undefined && (!s.theme || typeof s.theme !== 'object' || Array.isArray(s.theme))) errors.push('theme must be an object');
  if (errors.length) return { ok: false, errors };
  const bgIds = new Set<string>();
  s.backgrounds.forEach((b: Loose, i: number) => {
    if (!b || typeof b !== 'object') { errors.push('background ' + i + ': is not an object'); return; }
    if (!b.id) errors.push('background ' + i + ': missing id');
    bgIds.add(b.id);
    if (!Array.isArray(b.objects)) errors.push('background ' + i + ': objects must be a list');
    else b.objects.forEach((o: Loose, j: number) => checkObject(o, 'background ' + i + ' object ' + j, errors));
  });
  s.cards.forEach((c: Loose, i: number) => {
    if (!c || typeof c !== 'object') { errors.push('card ' + i + ': is not an object'); return; }
    if (!c.id) errors.push('card ' + i + ': missing id');
    if (!bgIds.has(c.bg)) errors.push('card ' + i + ': unknown background');
    if (!Array.isArray(c.objects)) errors.push('card ' + i + ': objects must be a list');
    else c.objects.forEach((o: Loose, j: number) => checkObject(o, 'card ' + i + ' object ' + j, errors));
  });
  return { ok: errors.length === 0, errors };
}

// Fill defaults on a validated stack. Throws Error listing problems.
export function normalizeStack(input: unknown): Stack {
  const s: Loose = input;
  const r = validateStack(s);
  if (!r.ok) throw new Error('Invalid stack: ' + r.errors.slice(0, 3).join('; '));
  const fix = (o: Loose): StackObject => Object.assign({ id: uid('o'), name: '', text: '', src: '', visible: true, script: '' }, o, { visible: o.visible !== false });
  // A picture is a data: URI or nothing. An imported file must not make the page request a web address (privacy, offline rule).
  const clean = (o: Loose): StackObject => { const r = fix(o); if (typeof r.src !== 'string' || (r.src !== '' && !IMG_RE.test(r.src))) r.src = ''; return r; };
  s.v = FORMAT_VERSION; // v1 -> v2 added stack variables, v2 -> v3 added the optional theme, v3 -> v4 added the optional card background
  const theme = cleanTheme(s.theme); if (theme) s.theme = theme; else delete s.theme;
  s.vars = Object.fromEntries(Object.entries(s.vars || {})); // own properties only, so a "__proto__" key stays data
  s.name = String(s.name || 'Untitled Stack');
  s.backgrounds.forEach((b: Loose) => { b.name = String(b.name || 'Backdrop'); b.objects = b.objects.map(clean); if (b.solo === true) b.solo = true; else delete b.solo; });
  s.cards.forEach((c: Loose) => { c.name = String(c.name || ''); c.objects = c.objects.map(clean); const back = cleanBack(c.back); if (back) c.back = back; else delete c.back; });
  tidyLayers(s);
  return s;
}

// ---------- shared layers ("Just this card" or a named backdrop per card) ----------
export const usersOf = (s: Stack, bgId: string): Card[] => s.cards.filter((c) => c.bg === bgId);
export const sharedLayers = (s: Stack): Background[] => s.backgrounds.filter((b) => !b.solo);
export const bgFor = (s: Stack, c: Card): Background => s.backgrounds.find((b) => b.id === c.bg) || s.backgrounds[0];
export const isCardOnly = (s: Stack, c: Card): boolean => !!bgFor(s, c).solo;
const cloneObjects = (l: StackObject[]): StackObject[] => l.map((o) => Object.assign({}, o, { id: uid('o') }));
function addSolo(s: Stack, c: Card): void { const b: Background = { id: uid('b'), name: 'Just this card', objects: [], solo: true }; s.backgrounds.push(b); c.bg = b.id; }

// Keeps the layers consistent after any change: a solo layer has one card and no objects of its own (they move onto the card),
// an unused solo layer goes away, and there is always at least one background. Safe to call again and again.
export function tidyLayers(s: Stack): void {
  const seen = new Set<string>();
  for (const c of s.cards) {
    let b = s.backgrounds.find((x) => x.id === c.bg);
    if (!b) { b = s.backgrounds.find((x) => !x.solo); if (b) c.bg = b.id; else { addSolo(s, c); b = bgFor(s, c); } }
    if (b.solo) {
      if (seen.has(b.id)) { addSolo(s, c); b = bgFor(s, c); } // a second card on a solo layer gets a layer of its own
      seen.add(b.id);
      if (b.objects.length) { c.objects = b.objects.concat(c.objects); b.objects = []; }
    }
  }
  s.backgrounds = s.backgrounds.filter((b) => !b.solo || seen.has(b.id));
  if (!s.backgrounds.length) s.backgrounds.push({ id: uid('b'), name: 'Backdrop 1', objects: [] });
  for (const c of s.cards) if (!s.backgrounds.some((b) => b.id === c.bg)) c.bg = s.backgrounds[0].id;
}
export function useCardOnly(s: Stack, c: Card): void { if (isCardOnly(s, c)) return; addSolo(s, c); tidyLayers(s); }
export function useShared(s: Stack, c: Card, bgId: string): void {
  const b = s.backgrounds.find((x) => x.id === bgId && !x.solo); if (!b) return;
  c.bg = b.id; tidyLayers(s);
}
// A new backdrop for this card. copy: start from the objects of the layer the card uses now.
export function createShared(s: Stack, c: Card, name: string, copy: boolean): Background {
  const from = bgFor(s, c);
  const b: Background = { id: uid('b'), name: name.trim() || 'Backdrop ' + (sharedLayers(s).length + 1), objects: copy ? cloneObjects(from.objects) : [] };
  s.backgrounds.push(b); c.bg = b.id; tidyLayers(s); return b;
}
export function renameShared(s: Stack, bgId: string, name: string): void {
  const b = s.backgrounds.find((x) => x.id === bgId && !x.solo); if (b) b.name = name.trim() || b.name;
}
// Delete a backdrop. Cards that used it move to the first other shared background, or become "Just this card" when there is none.
export function deleteShared(s: Stack, bgId: string): void {
  const b = s.backgrounds.find((x) => x.id === bgId && !x.solo); if (!b) return;
  const other = s.backgrounds.find((x) => x !== b && !x.solo);
  s.backgrounds = s.backgrounds.filter((x) => x !== b);
  for (const c of s.cards) if (c.bg === bgId) { if (other) c.bg = other.id; else addSolo(s, c); }
  tidyLayers(s);
}

export function serializeStack(s: Stack): string { return JSON.stringify(s); }

// shortcut: a flat character limit, not a memory budget; raise it if real stacks with many pictures need more (localStorage holds about 5 MB anyway).
export const MAX_IMPORT_CHARS = 12_000_000;

export function parseStack(text: string): Stack {
  if (text.length > MAX_IMPORT_CHARS) throw new Error('This file is too big for PocketStack (over 12 MB). Your current stack was not changed.');
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('Not a valid stack file (bad JSON)'); }
  return normalizeStack(data);
}

// JSON safe to put inside a <script type="application/json"> element.
export function jsonForHtml(s: unknown): string {
  return JSON.stringify(s).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
