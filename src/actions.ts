// The Actions builder model: a list of plain steps that is written as a PocketTalk script behind the scenes.
// Pure code, no DOM. See .kiro/specs/actions-builder/design.md and docs/script-language.md.
import { parseScript, type Expr, type Ref, type Stmt } from './script';

export type ActionEvent = 'mouseUp' | 'openCard';
export type Dir = 'next' | 'prev' | 'first' | 'last';
export type ObjKind = 'button' | 'field' | 'text' | 'image';
export type Obj = { kind: 'me' } | { kind: ObjKind; name: string };
export type Value = { t: 'text'; v: string } | { t: 'num'; v: number } | { t: 'field'; name: string } | { t: 'counter'; name: string } | { t: 'allfields' };
export type Target = Obj | { kind: 'counter'; name: string };
export type CondOp = 'is' | 'isnot' | 'contains' | 'more' | 'less';
export interface Cond { left: Value; op: CondOp; right: Value }
export type Step =
  | { k: 'go'; dir: Dir }
  | { k: 'goCard'; card: Value }
  | { k: 'show'; obj: Obj }
  | { k: 'hide'; obj: Obj }
  | { k: 'setText'; obj: Obj; value: Value }
  | { k: 'remember'; counter: string; value: Value }
  | { k: 'addTo'; counter: string; value: Value }
  | { k: 'answer'; value: Value }
  | { k: 'ask'; question: Value; keep?: Target }
  | { k: 'beep' }
  | { k: 'openLink'; url: Value }
  | { k: 'copy'; value: Value }
  | { k: 'if'; cond: Cond; then: Step[]; else: Step[] }
  | { k: 'repeat'; count: Value; body: Step[] };
export type StepsResult = { ok: true; event: ActionEvent; steps: Step[] } | { ok: false; reason: string };

export const OBJ_KINDS: readonly ObjKind[] = ['button', 'field', 'text', 'image'];
// Words PocketTalk already uses. A counter cannot have one of these names.
const RESERVED = new Set('it me all fields link open copy true false empty random number of cards card field button text image not and or contains is then else end times to into go show hide set put add global play beep ask answer if repeat on next prev previous first last name visible left top width height'.split(' '));

// "Total pages" -> "total_pages". Always a valid, one-word counter name.
export function counterName(label: string): string {
  let n = String(label).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30).replace(/_+$/, '');
  if (!n) n = 'counter';
  if (/^[0-9]/.test(n)) n = 'c_' + n;
  if (RESERVED.has(n)) n += '_';
  return n;
}
export const counterLabel = (name: string): string => name.replace(/_/g, ' ').trim() || name;

const nameCode = (n: string): string => (/^[a-z_][a-z0-9_]*$/.test(n) && !RESERVED.has(n) ? n : counterName(n));
const q = (s: string): string => '"' + String(s).replace(/"/g, "'").replace(/[\r\n]+/g, ' ') + '"';
const numText = (n: number): string => { const v = Number.isFinite(n) && n >= 0 ? n : 0; const s = String(v); return /e/i.test(s) ? v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '') : s; };
const valueCode = (v: Value): string => v.t === 'text' ? q(v.v) : v.t === 'num' ? numText(v.v) : v.t === 'field' ? 'field ' + q(v.name) : v.t === 'allfields' ? 'all fields' : nameCode(v.name);
const objCode = (o: Obj): string => o.kind === 'me' ? 'me' : o.kind + ' ' + q(o.name);
const targetCode = (t: Target): string => t.kind === 'counter' ? nameCode(t.name) : objCode(t);
const OPS: Record<CondOp, string> = { is: '=', isnot: '<>', contains: 'contains', more: '>', less: '<' };

function lines(steps: Step[], pad: string, out: string[]): void {
  for (const s of steps) {
    switch (s.k) {
      case 'go': out.push(pad + 'go ' + (s.dir === 'prev' ? 'previous' : s.dir) + ' card'); break;
      case 'goCard': out.push(pad + 'go to card ' + valueCode(s.card)); break;
      case 'show': out.push(pad + 'show ' + objCode(s.obj)); break;
      case 'hide': out.push(pad + 'hide ' + objCode(s.obj)); break;
      case 'setText': out.push(pad + 'set text of ' + objCode(s.obj) + ' to ' + valueCode(s.value)); break;
      case 'remember': out.push(pad + 'put ' + valueCode(s.value) + ' into ' + nameCode(s.counter)); break;
      case 'addTo': out.push(pad + 'add ' + valueCode(s.value) + ' to ' + nameCode(s.counter)); break;
      case 'answer': out.push(pad + 'answer ' + valueCode(s.value)); break;
      case 'ask': out.push(pad + 'ask ' + valueCode(s.question)); if (s.keep) out.push(pad + 'put it into ' + targetCode(s.keep)); break;
      case 'beep': out.push(pad + 'play beep'); break;
      case 'openLink': out.push(pad + 'open link ' + valueCode(s.url)); break;
      case 'copy': out.push(pad + 'copy ' + valueCode(s.value)); break;
      case 'if':
        out.push(pad + 'if ' + valueCode(s.cond.left) + ' ' + OPS[s.cond.op] + ' ' + valueCode(s.cond.right) + ' then');
        lines(s.then, pad + '  ', out);
        if (s.else.length) { out.push(pad + 'else'); lines(s.else, pad + '  ', out); }
        out.push(pad + 'end if'); break;
      case 'repeat': out.push(pad + 'repeat ' + valueCode(s.count) + ' times'); lines(s.body, pad + '  ', out); out.push(pad + 'end repeat'); break;
    }
  }
}

// No steps -> an empty script, so a button with nothing to do keeps an empty script.
export function stepsToScript(event: ActionEvent, steps: Step[]): string {
  if (!steps.length) return '';
  const out: string[] = ['on ' + event];
  lines(steps, '  ', out);
  out.push('end ' + event);
  return out.join('\n');
}

// ---------- script -> steps ----------
class Unsupported extends Error {}
const no = (why: string): never => { throw new Unsupported(why); };

function hasComment(text: string): boolean {
  for (const ln of text.split('\n')) {
    let inStr = false;
    for (let i = 0; i < ln.length; i++) {
      if (ln[i] === '"') inStr = !inStr;
      else if (!inStr && ln[i] === '-' && ln[i + 1] === '-') return true;
    }
  }
  return false;
}

function value(e: Expr): Value {
  if (e.k === 'lit') {
    if (typeof e.v === 'string') return { t: 'text', v: e.v };
    if (typeof e.v === 'number') return { t: 'num', v: e.v };
    return no('it uses true or false');
  }
  if (e.k === 'allfields') return { t: 'allfields' };
  if (e.k === 'var') { if (RESERVED.has(e.n)) return no('it uses the last answer'); return { t: 'counter', name: e.n }; }
  if (e.k === 'get' && e.ref.kind === 'field' && e.prop === 'text' && e.ref.name && e.ref.name.k === 'lit' && typeof e.ref.name.v === 'string') return { t: 'field', name: e.ref.name.v };
  return no('it joins words or does math');
}
function obj(r: Ref): Obj {
  if (r.me) return { kind: 'me' };
  if (r.kind && (OBJ_KINDS as readonly string[]).includes(r.kind) && r.name && r.name.k === 'lit' && typeof r.name.v === 'string') return { kind: r.kind as ObjKind, name: r.name.v };
  return no('it picks something by a calculated name');
}
const cmpOps: Record<string, CondOp> = { '=': 'is', '<>': 'isnot', contains: 'contains', '>': 'more', '<': 'less' };

function convert(list: Stmt[]): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    switch (s.k) {
      case 'go':
        if (s.dir === 'to') out.push({ k: 'goCard', card: value(s.e as Expr) });
        else out.push({ k: 'go', dir: s.dir as Dir });
        break;
      case 'set':
        if (s.prop === 'visible') {
          if (s.e.k !== 'lit' || typeof s.e.v !== 'boolean') return no('it changes whether something shows');
          out.push({ k: s.e.v ? 'show' : 'hide', obj: obj(s.ref) });
        } else if (s.prop === 'text') out.push({ k: 'setText', obj: obj(s.ref), value: value(s.e) });
        else return no('it changes the ' + s.prop + ' of something');
        break;
      case 'put': {
        if (s.e.k === 'var' && s.e.n === 'it') return no('it uses the last answer');
        if (s.target.ref) out.push({ k: 'setText', obj: obj(s.target.ref), value: value(s.e) });
        else out.push({ k: 'remember', counter: counterOf(s.target.v as string), value: value(s.e) });
        break;
      }
      case 'add':
        if (s.target.ref) return no('it adds to the words of something');
        out.push({ k: 'addTo', counter: counterOf(s.target.v as string), value: value(s.e) });
        break;
      case 'answer': out.push({ k: 'answer', value: value(s.e) }); break;
      case 'ask': {
        const step: Step = { k: 'ask', question: value(s.e) };
        const nx = list[i + 1];
        if (nx && nx.k === 'put' && nx.e.k === 'var' && nx.e.n === 'it') { step.keep = nx.target.ref ? obj(nx.target.ref) : { kind: 'counter', name: counterOf(nx.target.v as string) }; i++; }
        out.push(step); break;
      }
      case 'beep': out.push({ k: 'beep' }); break;
      case 'open': out.push({ k: 'openLink', url: value(s.e) }); break;
      case 'copy': out.push({ k: 'copy', value: value(s.e) }); break;
      case 'global': return no('it sets up counters with a global line');
      case 'if': {
        const c = s.cond;
        if (c.k !== 'bin' || !cmpOps[c.op]) return no('it checks something the steps cannot show');
        out.push({ k: 'if', cond: { left: value(c.l), op: cmpOps[c.op], right: value(c.r) }, then: convert(s.then), else: convert(s.else) });
        break;
      }
      case 'repeat': out.push({ k: 'repeat', count: value(s.count), body: convert(s.body) }); break;
    }
  }
  return out;
}
function counterOf(n: string): string { if (RESERVED.has(n)) return no('it uses the last answer'); return n; }

// {ok:true, event, steps} when every line can be shown as a step. {ok:false, reason} otherwise; the text is never touched.
export function scriptToSteps(text: string): StepsResult {
  const src = String(text || '');
  if (!src.trim()) return { ok: true, event: 'mouseUp', steps: [] };
  try {
    if (hasComment(src)) return no('it has a note (a line with --)');
    const p = parseScript(src);
    if (p.errors.length) return no('it has a mistake on line ' + p.errors[0].line);
    const names = Object.keys(p.handlers);
    if (names.length !== 1 || (src.match(/^\s*on\s/gim) || []).length !== 1) return no('it does more than one thing');
    const ev = names[0] === 'mouseup' ? 'mouseUp' : names[0] === 'opencard' ? 'openCard' : null;
    if (!ev) return no('it runs at a time the steps do not cover');
    return { ok: true, event: ev, steps: convert(p.handlers[names[0]]) };
  } catch (e) {
    if (e instanceof Unsupported) return { ok: false, reason: 'This script is custom: ' + e.message + '.' };
    return { ok: false, reason: 'This script is custom.' };
  }
}

// Plain words for a step, used for screen reader names.
export function valueWords(v: Value): string {
  return v.t === 'text' ? '"' + v.v + '"' : v.t === 'num' ? String(v.v) : v.t === 'field' ? 'the text of ' + v.name : v.t === 'allfields' ? 'all fields on this card' : counterLabel(v.name);
}
export const objWords = (o: Obj): string => (o.kind === 'me' ? 'this button' : o.name);
export function stepWords(s: Step): string {
  switch (s.k) {
    case 'go': return 'Go to the ' + (s.dir === 'prev' ? 'previous' : s.dir) + ' card';
    case 'goCard': return 'Go to card ' + valueWords(s.card);
    case 'show': return 'Show ' + objWords(s.obj);
    case 'hide': return 'Hide ' + objWords(s.obj);
    case 'setText': return 'Set the text of ' + objWords(s.obj) + ' to ' + valueWords(s.value);
    case 'remember': return 'Remember ' + valueWords(s.value) + ' in ' + counterLabel(s.counter);
    case 'addTo': return 'Add ' + valueWords(s.value) + ' to ' + counterLabel(s.counter);
    case 'answer': return 'Show the message ' + valueWords(s.value);
    case 'ask': return 'Ask ' + valueWords(s.question);
    case 'beep': return 'Play a beep';
    case 'openLink': return 'Open the web link ' + valueWords(s.url);
    case 'copy': return 'Copy ' + valueWords(s.value) + ' to the clipboard';
    case 'if': return 'If ' + valueWords(s.cond.left) + ' ' + ({ is: 'is', isnot: 'is not', contains: 'contains', more: 'is more than', less: 'is less than' } as Record<CondOp, string>)[s.cond.op] + ' ' + valueWords(s.cond.right);
    case 'repeat': return 'Repeat ' + valueWords(s.count) + ' times';
  }
}

// Counter names a script puts or adds to (any script, even one the builder cannot show), so a picker can list them.
export function scriptCounters(text: string): string[] {
  const out: string[] = [];
  const walk = (l: Stmt[]) => {
    for (const s of l) {
      if ((s.k === 'put' || s.k === 'add') && s.target.v && !RESERVED.has(s.target.v) && !out.includes(s.target.v)) out.push(s.target.v);
      if (s.k === 'if') { walk(s.then); walk(s.else); }
      if (s.k === 'repeat') walk(s.body);
    }
  };
  try { const p = parseScript(String(text || '')); for (const h of Object.keys(p.handlers)) walk(p.handlers[h]); } catch (e) { /* a script that cannot be read has no counters to list */ }
  return out;
}
