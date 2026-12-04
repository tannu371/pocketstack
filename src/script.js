// PocketTalk: a small HyperTalk-inspired language. See docs/script-language.md.
const MAX_STEPS = 20000;

export class ScriptError extends Error {
  constructor(msg, line) { super(line ? 'Line ' + line + ': ' + msg : msg); this.line = line; }
}

function tokenize(text, line) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '-' && text[i + 1] === '-') break;
    if (c === '"') {
      const j = text.indexOf('"', i + 1);
      if (j < 0) throw new ScriptError('Missing closing quote', line);
      out.push({ t: 'str', v: text.slice(i + 1, j) });
      i = j + 1; continue;
    }
    if (/[0-9]/.test(c)) {
      const m = /^[0-9]+(\.[0-9]+)?/.exec(text.slice(i));
      out.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i));
      out.push({ t: 'word', v: m[0], l: m[0].toLowerCase() }); i += m[0].length; continue;
    }
    const two = text.slice(i, i + 2);
    if (two === '&&' || two === '<>' || two === '<=' || two === '>=') { out.push({ t: 'op', v: two }); i += 2; continue; }
    if ('&=<>+-*/(),'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new ScriptError('Unexpected character ' + c, line);
  }
  return out;
}

const KINDS = ['button', 'field', 'text', 'image'];
const PROPS = ['text', 'name', 'visible', 'left', 'top', 'width', 'height'];

class ExprParser {
  constructor(toks, line) { this.toks = toks; this.p = 0; this.line = line; }
  peek() { return this.toks[this.p]; }
  next() { return this.toks[this.p++]; }
  atEnd() { return this.p >= this.toks.length; }
  isWord(l) { const t = this.peek(); return t && t.t === 'word' && t.l === l; }
  isOp(v) { const t = this.peek(); return t && t.t === 'op' && t.v === v; }
  fail(m) { throw new ScriptError(m, this.line); }
  expr() { return this.or(); }
  or() { let l = this.and(); while (this.isWord('or')) { this.next(); l = { k: 'bin', op: 'or', l, r: this.and() }; } return l; }
  and() { let l = this.not(); while (this.isWord('and')) { this.next(); l = { k: 'bin', op: 'and', l, r: this.not() }; } return l; }
  not() { if (this.isWord('not')) { this.next(); return { k: 'not', e: this.not() }; } return this.cmp(); }
  cmp() {
    const l = this.cat();
    const t = this.peek();
    if (!t) return l;
    if (t.t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(t.v)) { this.next(); return { k: 'bin', op: t.v, l, r: this.cat() }; }
    if (t.t === 'word' && (t.l === 'contains' || t.l === 'is')) { this.next(); return { k: 'bin', op: t.l === 'is' ? '=' : 'contains', l, r: this.cat() }; }
    return l;
  }
  cat() {
    let l = this.add();
    while (this.isOp('&') || this.isOp('&&')) { const op = this.next().v; l = { k: 'bin', op, l, r: this.add() }; }
    return l;
  }
  add() {
    let l = this.mul();
    while (this.isOp('+') || this.isOp('-')) { const op = this.next().v; l = { k: 'bin', op, l, r: this.mul() }; }
    return l;
  }
  mul() {
    let l = this.unary();
    while (this.isOp('*') || this.isOp('/')) { const op = this.next().v; l = { k: 'bin', op, l, r: this.unary() }; }
    return l;
  }
  unary() { if (this.isOp('-')) { this.next(); return { k: 'bin', op: '-', l: { k: 'lit', v: 0 }, r: this.unary() }; } return this.primary(); }
  ref() {
    const t = this.next();
    if (t.l === 'me') return { k: 'ref', me: true };
    if (!KINDS.includes(t.l)) this.fail('Expected an object name');
    return { k: 'ref', kind: t.l, name: this.primary() };
  }
  primary() {
    const t = this.peek();
    if (!t) this.fail('Expected a value');
    if (t.t === 'str' || t.t === 'num') { this.next(); return { k: 'lit', v: t.v }; }
    if (t.t === 'op' && t.v === '(') { this.next(); const e = this.expr(); if (!this.isOp(')')) this.fail('Missing )'); this.next(); return e; }
    if (t.t === 'word') {
      if (t.l === 'true' || t.l === 'false') { this.next(); return { k: 'lit', v: t.l === 'true' }; }
      if (t.l === 'empty') { this.next(); return { k: 'lit', v: '' }; }
      if (t.l === 'me' || KINDS.includes(t.l)) return { k: 'get', ref: this.ref(), prop: 'text' };
      if (t.l === 'random') { this.next(); return { k: 'random', e: this.primary() }; }
      if (t.l === 'number' && this.toks[this.p + 1] && this.toks[this.p + 1].l === 'of') { this.p += 2; if (this.isWord('cards')) { this.next(); return { k: 'cardcount' }; } this.fail('Only "number of cards" is supported'); }
      this.next(); return { k: 'var', n: t.l };
    }
    this.fail('Unexpected ' + t.v);
  }
}

function parseExprAll(toks, line) {
  const p = new ExprParser(toks, line);
  const e = p.expr();
  if (!p.atEnd()) throw new ScriptError('Unexpected "' + (p.peek().v) + '"', line);
  return e;
}

function parseStatement(toks, line) {
  const w = toks[0].l;
  const rest = toks.slice(1);
  const sub = () => new ExprParser(rest, line);
  switch (w) {
    case 'go': {
      const p = sub();
      if (p.isWord('to')) p.next();
      const t = p.peek();
      if (t && t.t === 'word' && ['next', 'prev', 'previous', 'first', 'last'].includes(t.l)) {
        p.next(); if (p.isWord('card')) p.next();
        if (!p.atEnd()) p.fail('Unexpected text after go');
        return { k: 'go', dir: t.l === 'previous' ? 'prev' : t.l, line };
      }
      if (!p.isWord('card')) p.fail('Say: go next card, go to card 3, or go to card "name"');
      p.next();
      const e = p.expr();
      if (!p.atEnd()) p.fail('Unexpected text after go');
      return { k: 'go', dir: 'to', e, line };
    }
    case 'show': case 'hide': { const p = sub(); const r = p.ref(); if (!p.atEnd()) p.fail('Unexpected text'); return { k: 'set', ref: r, prop: 'visible', e: { k: 'lit', v: w === 'show' }, line }; }
    case 'set': {
      const p = sub(); const pt = p.next();
      if (!pt || !PROPS.includes(pt.l)) p.fail('Unknown property. Use: ' + PROPS.join(', '));
      if (!p.isWord('of')) p.fail('Say: set <property> of <object> to <value>');
      p.next(); const r = p.ref();
      if (!p.isWord('to')) p.fail('Missing "to"');
      p.next(); const e = p.expr();
      if (!p.atEnd()) p.fail('Unexpected text');
      return { k: 'set', ref: r, prop: pt.l, e, line };
    }
    case 'put': case 'add': {
      const idx = rest.findIndex((t) => t.t === 'word' && t.l === (w === 'put' ? 'into' : 'to'));
      if (idx < 1) throw new ScriptError('Say: ' + (w === 'put' ? 'put <value> into <field or variable>' : 'add <number> to <variable>'), line);
      const e = parseExprAll(rest.slice(0, idx), line);
      const tt = rest.slice(idx + 1);
      const tp = new ExprParser(tt, line);
      let target;
      if (tt[0] && tt[0].t === 'word' && (tt[0].l === 'me' || KINDS.includes(tt[0].l))) target = { ref: tp.ref() };
      else if (tt[0] && tt[0].t === 'word' && tt.length === 1) target = { v: tt[0].l };
      else tp.fail('Put it into a field or a variable');
      if (target.ref && !tp.atEnd()) tp.fail('Unexpected text');
      return { k: w, e, target, line };
    }
    case 'global': {
      // All variables already live for the whole stack; `global` just makes sure they exist (empty) so they do not read as their own name.
      const names = [];
      for (const t of rest) { if (t.t === 'word') names.push(t.l); else if (!(t.t === 'op' && t.v === ',')) throw new ScriptError('Say: global name, name', line); }
      if (!names.length) throw new ScriptError('Say: global name, name', line);
      return { k: 'global', names, line };
    }
    case 'play': case 'beep': return { k: 'beep', line };
    case 'ask': return { k: 'ask', e: parseExprAll(rest, line), line };
    case 'answer': return { k: 'answer', e: parseExprAll(rest, line), line };
    default: throw new ScriptError('Unknown command "' + toks[0].v + '"', line);
  }
}

// Returns { handlers: {name: stmts[]}, errors: [{line,msg}] }
export function parseScript(src) {
  const lines = String(src || '').split('\n');
  const errors = [];
  const handlers = {};
  let i = 0;

  function block(stops, until) {
    const out = [];
    while (i < lines.length) {
      const ln = i + 1;
      let toks;
      try { toks = tokenize(lines[i], ln); } catch (e) { errors.push({ line: ln, msg: e.message }); i++; continue; }
      if (!toks.length) { i++; continue; }
      const w = toks[0].t === 'word' ? toks[0].l : '';
      if (stops.includes(w)) return { out, stop: w, toks };
      i++;
      try {
        if (w === 'if') {
          const cond = parseExprAll(toks.slice(1).filter((t, k, a) => !(k === a.length - 1 && t.l === 'then')), ln);
          const a = block(['else', 'end'], until);
          let els = [];
          let cur = a;
          if (cur && cur.stop === 'else') { i++; const b = block(['end'], until); els = b ? b.out : []; cur = b; }
          if (!cur || cur.stop !== 'end') { errors.push({ line: ln, msg: 'Missing "end if"' }); } else i++;
          out.push({ k: 'if', cond, then: a ? a.out : [], else: els, line: ln });
        } else if (w === 'repeat') {
          const ts = toks.slice(1).filter((t) => !(t.l === 'times'));
          const count = parseExprAll(ts, ln);
          const a = block(['end'], until);
          if (!a || a.stop !== 'end') errors.push({ line: ln, msg: 'Missing "end repeat"' }); else i++;
          out.push({ k: 'repeat', count, body: a ? a.out : [], line: ln });
        } else if (w === 'on' || w === 'end' || w === 'else') {
          throw new ScriptError('Unexpected "' + w + '"', ln);
        } else {
          out.push(parseStatement(toks, ln));
        }
      } catch (e) { if (e instanceof ScriptError) errors.push({ line: ln, msg: e.message }); else throw e; }
    }
    return { out, stop: null };
  }

  while (i < lines.length) {
    const ln = i + 1;
    let toks;
    try { toks = tokenize(lines[i], ln); } catch (e) { errors.push({ line: ln, msg: e.message }); i++; continue; }
    if (!toks.length) { i++; continue; }
    if (toks[0].l !== 'on' || !toks[1] || toks[1].t !== 'word') { errors.push({ line: ln, msg: 'Start with: on mouseUp' }); i++; continue; }
    const name = toks[1].l;
    i++;
    const b = block(['end'], name);
    if (!b || b.stop !== 'end') errors.push({ line: ln, msg: 'Missing "end ' + toks[1].v + '"' }); else i++;
    handlers[name] = b ? b.out : [];
  }
  return { handlers, errors };
}

const toStr = (v) => (v === undefined || v === null ? '' : typeof v === 'number' ? String(Math.round(v * 1e9) / 1e9) : String(v));
const isNumLike = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));
const toNum = (v) => { if (!isNumLike(v)) throw new ScriptError('"' + toStr(v) + '" is not a number'); return Number(v); };

// host: { get(ref,prop), set(ref,prop,val), go(dir,arg), beep(), ask(q), answer(m), cardCount() }
// ref: {me:true} | {kind,name}. vars: persistent object of variables.
export function runHandler(parsed, name, host, vars) {
  const stmts = parsed.handlers[String(name).toLowerCase()];
  if (!stmts) return false;
  vars = vars || {};
  let steps = 0;
  const tick = (line) => { if (++steps > MAX_STEPS) throw new ScriptError('Script ran too long (loop?)', line); };

  const refOf = (r) => (r.me ? { me: true } : { kind: r.kind, name: toStr(ev(r.name)) });
  function ev(e) {
    switch (e.k) {
      case 'lit': return e.v;
      case 'var': return Object.prototype.hasOwnProperty.call(vars, e.n) ? vars[e.n] : (e.n === 'it' ? '' : e.n);
      case 'get': return host.get(refOf(e.ref), e.prop);
      case 'random': return 1 + Math.floor(Math.random() * Math.max(1, toNum(ev(e.e))));
      case 'cardcount': return host.cardCount();
      case 'not': return !truthy(ev(e.e));
      case 'bin': {
        if (e.op === 'and') return truthy(ev(e.l)) && truthy(ev(e.r));
        if (e.op === 'or') return truthy(ev(e.l)) || truthy(ev(e.r));
        const a = ev(e.l), b = ev(e.r);
        switch (e.op) {
          case '&': return toStr(a) + toStr(b);
          case '&&': return toStr(a) + ' ' + toStr(b);
          case '+': return toNum(a) + toNum(b);
          case '-': return toNum(a) - toNum(b);
          case '*': return toNum(a) * toNum(b);
          case '/': { const d = toNum(b); if (d === 0) throw new ScriptError('Divide by zero'); return toNum(a) / d; }
          case 'contains': return toStr(a).toLowerCase().includes(toStr(b).toLowerCase());
          default: {
            let c;
            if (isNumLike(a) && isNumLike(b)) c = Number(a) - Number(b);
            else { const x = toStr(a).toLowerCase(), y = toStr(b).toLowerCase(); c = x < y ? -1 : x > y ? 1 : 0; }
            return { '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[e.op];
          }
        }
      }
    }
    throw new ScriptError('Bad expression');
  }
  const truthy = (v) => (typeof v === 'string' ? v.toLowerCase() === 'true' : !!v);

  function exec(list) {
    for (const s of list) {
      tick(s.line);
      try { one(s); } catch (e) { if (e instanceof ScriptError && !e.line) throw new ScriptError(e.message, s.line); throw e; }
    }
  }
  function one(s) {
    switch (s.k) {
      case 'go': host.go(s.dir, s.e ? ev(s.e) : undefined); break;
      case 'set': host.set(refOf(s.ref), s.prop, ev(s.e)); break;
      case 'put': { const v = ev(s.e); if (s.target.ref) host.set(refOf(s.target.ref), 'text', toStr(v)); else vars[s.target.v] = v; break; }
      case 'add': {
        const n = toNum(ev(s.e));
        if (s.target.ref) { const r = refOf(s.target.ref); host.set(r, 'text', toStr(toNum(host.get(r, 'text')) + n)); } else vars[s.target.v] = toNum(vars[s.target.v] || 0) + n;
        break;
      }
      case 'global': for (const n of s.names) if (!Object.prototype.hasOwnProperty.call(vars, n)) vars[n] = ''; break;
      case 'beep': host.beep(); break;
      case 'ask': vars.it = toStr(host.ask(toStr(ev(s.e)))); break;
      case 'answer': host.answer(toStr(ev(s.e))); break;
      case 'if': exec(truthy(ev(s.cond)) ? s.then : s.else); break;
      case 'repeat': { const n = Math.floor(toNum(ev(s.count))); for (let k = 0; k < n; k++) { tick(s.line); exec(s.body); } break; }
    }
  }
  exec(stmts);
  return true;
}
