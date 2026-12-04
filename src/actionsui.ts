// The Actions area of the Props dialog: step cards a person edits, written as a script behind the scenes.
// The model and the script writer are in actions.ts. See .kiro/specs/actions-builder/design.md.
import { icon, makeChoice, type Choice, type ChoiceHost, type ChoiceOption } from './choice';
import { canAutofocus, makeSearchBox, rankItems, type SearchBox } from './stepsearch';
import { counterLabel, counterName, scriptToSteps, stepWords, stepsToScript, type ActionEvent, type Cond, type CondOp, type Dir, type Obj, type ObjKind, type Step, type Value } from './actions';

export interface ActionsCtx {
  host: ChoiceHost;
  open(d: HTMLDialogElement): void;
  wire(d: HTMLDialogElement): void;
  cards(): string[];
  objects(): { kind: ObjKind; name: string }[];
  counters(): string[];
  askName(): Promise<string | null>;
  tryIt(script: string, event: ActionEvent): Promise<string>;
}
export interface ActionsEditor { load(script: string, dflt: ActionEvent): void; textChanged(): void }

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const I = {
  up: 'M12 19V5|M6 11l6-6 6 6', down: 'M12 5v14|M6 13l6 6 6-6', del: 'M5 7h14|M9 7V4h6v3|M7 7l1 13h8l1-13', plus: 'M12 5v14|M5 12h14',
  next: 'M5 12h14|M13 6l6 6-6 6', prev: 'M19 12H5|M11 6l-6 6 6 6', first: 'M6 5v14|M18 12H9|M13 7l-5 5 5 5', last: 'M18 5v14|M6 12h9|M11 7l5 5-5 5', card: 'M6 3h12v18H6z|M9 8h6', pick: 'M5 5h14v14H5z|M9 12h6',
  show: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z|M12 9a3 3 0 100 6 3 3 0 000-6z', hide: 'M3 3l18 18|M10 6a9 9 0 0112 6 12 12 0 01-3 3.5|M6 7.5A12 12 0 002 12s4 7 10 7a9 9 0 004-1',
  text: 'M5 6h14|M12 6v12|M9 18h6', mem: 'M4 7h16v10H4z|M8 11h8', add: 'M12 5v14|M5 12h14', msg: 'M4 5h16v11H9l-5 4z', ask: 'M9 9a3 3 0 116 0c0 2-3 2-3 4|M12 17v1', beep: 'M4 10v4h4l5 4V6L8 10z|M16 9a4 4 0 010 6', iff: 'M6 4v8a4 4 0 004 4h8|M14 12l4 4-4 4', rep: 'M17 2l4 4-4 4|M3 11V9a3 3 0 013-3h15|M7 22l-4-4 4-4|M21 13v2a3 3 0 01-3 3H3',
  copy: 'M8 8h12v12H8z|M4 16V4h12', link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1|M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  button: 'M4 8h16v8H4z', field: 'M4 7h16v10H4z|M8 12h4', image: 'M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4', me: 'M4 8h16v8H4z|M8 12h8', count: 'M4 4h16v16H4z|M9 9v6|M13 9v6|M17 9v6', clear: 'M4 7h16|M9 7V4h6v3|M6 7l1 13h10l1-13', total: 'M5 5h14l-7 7 7 7H5',
};
const KIND_ICON: Record<string, string> = { button: I.button, field: I.field, text: I.text, image: I.image, me: I.me };
const KIND_WORD: Record<string, string> = { button: 'Button', field: 'Field', text: 'Text', image: 'Picture' };

interface Kind { id: string; group: string; label: string; hint: string; icon: string; syn: string[]; make(): Step }
export function makeActionsEditor(ctx: ActionsCtx, area: HTMLElement, ta: HTMLTextAreaElement, onText: () => void): ActionsEditor {
  let event: ActionEvent = 'mouseUp';
  let steps: Step[] = [];
  let custom = '';                       // why the script cannot be shown as steps ('' = it can)
  let made: string[] = [];               // counters named in this dialog before any step uses them
  let choices: Choice[] = [];
  const ids = new WeakMap<object, number>(); let idN = 0;
  const idOf = (o: object) => { let n = ids.get(o); if (!n) { n = ++idN; ids.set(o, n); } return n; };

  // ----- reading the stack -----
  const firstCounter = () => counters()[0] || 'count';
  const firstField = () => ctx.objects().find((o) => o.kind === 'field');
  function counters(): string[] {
    const set: string[] = [];
    const add = (n: string) => { if (n && n !== 'it' && !set.includes(n)) set.push(n); };
    const walk = (l: Step[]) => { for (const s of l) { if ('counter' in s) add(s.counter); if (s.k === 'ask' && s.keep && s.keep.kind === 'counter') add(s.keep.name); if (s.k === 'if') { walk(s.then); walk(s.else); } if (s.k === 'repeat') walk(s.body); } };
    walk(steps); ctx.counters().forEach(add); made.forEach(add);
    return set;
  }
  const otherObj = (): Obj => { const o = ctx.objects()[0]; return o ? { kind: o.kind, name: o.name } : { kind: 'me' }; };

  // ----- writing -----
  const write = () => { ta.value = stepsToScript(event, steps); onText(); };
  function change(key?: string) { write(); render(key); }

  // ----- small editors -----
  const choice = (label: string, options: ChoiceOption[], value: string, onChange: (v: string, c: Choice) => void, fk: string, variant?: 'segmented'): HTMLElement => {
    const c: Choice = makeChoice({ label, options, value, variant, host: ctx.host, search: true, onChange: (v) => onChange(v, c) });
    choices.push(c); const w = mk('div', 'act-pick'); w.dataset.fk = fk; w.appendChild(c.el); return w;
  };
  const objKey = (o: Obj) => (o.kind === 'me' ? 'me' : o.kind + '|' + o.name);
  const objFromKey = (k: string): Obj => { if (k === 'me') return { kind: 'me' }; const i = k.indexOf('|'); return { kind: k.slice(0, i) as ObjKind, name: k.slice(i + 1) }; };
  function objPicker(label: string, o: Obj, set: (o: Obj) => void, fk: string, extra?: ChoiceOption[], onExtra?: (v: string, c: Choice) => void): HTMLElement {
    const opts: ChoiceOption[] = [{ value: 'me', label: 'This button', hint: 'The one you are editing', icon: I.me }];
    for (const x of ctx.objects()) opts.push({ value: objKey({ kind: x.kind, name: x.name }), label: x.name, hint: KIND_WORD[x.kind], icon: KIND_ICON[x.kind] });
    if (!opts.some((x) => x.value === objKey(o))) opts.push({ value: objKey(o), label: (o as { name: string }).name, hint: 'Not on this card or backdrop', icon: KIND_ICON[o.kind] });
    return choice(label, opts.concat(extra || []), objKey(o), (v, c) => { if (extra && onExtra && extra.some((x) => x.value === v)) { onExtra(v, c); return; } set(objFromKey(v)); change(fk); }, fk);
  }
  function counterPicker(label: string, name: string, set: (n: string) => void, fk: string, none?: ChoiceOption): HTMLElement {
    const names = counters(); if (name && !names.includes(name)) names.push(name);
    const opts: ChoiceOption[] = (none ? [none] : []).concat(names.map((n) => ({ value: 'c:' + n, label: counterLabel(n), hint: 'Counter', icon: I.count })));
    opts.push({ value: 'new', label: 'New counter...', hint: 'Give it a name, like "Total"', icon: I.plus });
    return choice(label, opts, none && !name ? none.value : 'c:' + name, (v, c) => {
      if (v === 'new') { void ctx.askName().then((nm) => { if (nm === null || !nm.trim()) { c.set(none && !name ? none.value : 'c:' + name); return; } const n = counterName(nm); made.push(n); set(n); change(fk); }); return; }
      set(v.slice(2)); change(fk);
    }, fk);
  }
  function cardPicker(v: Value, set: (v: Value) => void, fk: string): HTMLElement {
    const names = ctx.cards(); const cur = v.t === 'text' ? v.v : '';
    const opts: ChoiceOption[] = names.map((n, i) => ({ value: 't:' + n, label: n || 'Card ' + (i + 1), hint: 'Card ' + (i + 1), icon: I.card }));
    let val = 't:' + cur;
    if (!opts.some((o) => o.value === val)) { opts.push({ value: val, label: v.t === 'num' ? 'Card number ' + v.v : v.t === 'text' ? cur || 'No card' : v.t === 'counter' ? 'Card named by ' + counterLabel(v.name) : 'Card named in a field', hint: 'Not in this stack', icon: I.card }); }
    return choice('Which card', opts, val, (nv) => { set({ t: 'text', v: nv.slice(2) }); change(fk); }, fk);
  }
  const KIND_LABEL: Record<Value['t'], string> = { text: 'Words', num: 'A number', field: 'Text of a field', counter: 'A counter', allfields: 'All fields on this card' };
  const KIND_ICON2: Record<Value['t'], string> = { text: I.text, num: I.count, field: I.field, counter: I.mem, allfields: I.field };
  // A value: typed words, a number, the text of a field, or a counter.
  function valueEditor(label: string, v: Value, kinds: Value['t'][], set: (v: Value) => void, fk: string): HTMLElement {
    const w = mk('div', 'act-val');
    const kopts = kinds.map((k): ChoiceOption => ({ value: k, label: KIND_LABEL[k], icon: KIND_ICON2[k] }));
    w.appendChild(choice(label + ': kind of value', kopts, v.t, (k) => {
      const nk = k as Value['t'];
      const f = firstField();
      set(nk === 'text' ? { t: 'text', v: '' } : nk === 'num' ? { t: 'num', v: 1 } : nk === 'allfields' ? { t: 'allfields' } : nk === 'field' ? { t: 'field', name: f ? f.name : '' } : { t: 'counter', name: firstCounter() });
      change(fk + 'k');
    }, fk + 'k'));
    if (v.t === 'text') {
      const i = mk('input'); i.type = 'text'; i.maxLength = 200; i.value = v.v; i.setAttribute('aria-label', label + ': the words'); i.dataset.fk = fk; i.autocomplete = 'off';
      i.addEventListener('input', () => { set({ t: 'text', v: i.value }); write(); }); w.appendChild(i);
    } else if (v.t === 'num') {
      const i = mk('input'); i.type = 'number'; i.min = '0'; i.step = 'any'; i.setAttribute('inputmode', 'decimal'); i.value = String(v.v); i.setAttribute('aria-label', label + ': the number'); i.dataset.fk = fk;
      i.addEventListener('input', () => { const n = Number(i.value); set({ t: 'num', v: Number.isFinite(n) && n >= 0 ? n : 0 }); write(); }); w.appendChild(i);
    } else if (v.t === 'field') {
      const fs = ctx.objects().filter((o) => o.kind === 'field');
      const opts: ChoiceOption[] = fs.map((o) => ({ value: o.name, label: o.name, hint: 'Field', icon: I.field }));
      if (!opts.some((o) => o.value === v.name)) opts.push({ value: v.name, label: v.name || 'No field yet', hint: 'Not on this card or backdrop', icon: I.field });
      w.appendChild(choice(label + ': which field', opts, v.name, (nv) => { set({ t: 'field', name: nv }); change(fk); }, fk));
    } else if (v.t === 'allfields') { w.appendChild(mk('span', 'help', 'One line for each field: Name: value')); } else w.appendChild(counterPicker(label + ': which counter', v.name, (n) => set({ t: 'counter', name: n }), fk));
    return w;
  }
  const ALL: Value['t'][] = ['text', 'num', 'field', 'counter'];
const WITH_ALL: Value['t'][] = ['text', 'num', 'field', 'counter', 'allfields'];
  const NUMS: Value['t'][] = ['num', 'field', 'counter'];
  const lead = (t: string) => mk('span', 'act-lead', t);

  // ----- one step -----
  function sentence(s: Step, fk: string): HTMLElement {
    const r = mk('div', 'act-sentence');
    const a = (...n: Node[]) => n.forEach((x) => r.appendChild(x));
    const key = (x: string) => fk + x;
    switch (s.k) {
      case 'go': a(lead('Go to the ' + (s.dir === 'prev' ? 'previous' : s.dir) + ' card')); break;
      case 'goCard': a(lead('Go to'), cardPicker(s.card, (v) => { s.card = v; }, key('c'))); break;
      case 'show': case 'hide': a(lead(s.k === 'show' ? 'Show' : 'Hide'), objPicker('Which thing to ' + s.k, s.obj, (o) => { s.obj = o; }, key('o'))); break;
      case 'setText': a(lead('Set the text of'), objPicker('Whose text to set', s.obj, (o) => { s.obj = o; }, key('o')), lead('to'), valueEditor('New text', s.value, WITH_ALL, (v) => { s.value = v; }, key('v'))); break;
      case 'remember': a(lead('Remember'), valueEditor('What to remember', s.value, ALL, (v) => { s.value = v; }, key('v')), lead('in'), counterPicker('Which counter to put it in', s.counter, (n) => { s.counter = n; }, key('n'))); break;
      case 'addTo': a(lead('Add'), valueEditor('What to add', s.value, NUMS, (v) => { s.value = v; }, key('v')), lead('to'), counterPicker('Which counter to add to', s.counter, (n) => { s.counter = n; }, key('n'))); break;
      case 'answer': a(lead('Show the message'), valueEditor('Message', s.value, WITH_ALL, (v) => { s.value = v; }, key('v'))); break;
      case 'ask': {
        a(lead('Ask'), valueEditor('Question', s.question, ALL, (v) => { s.question = v; }, key('v')), lead('and keep the answer in'));
        const none: ChoiceOption = { value: 'none', label: 'Nowhere', hint: 'The answer is not kept', icon: I.hide };
        const fields = ctx.objects().filter((o) => o.kind === 'field').map((o): ChoiceOption => ({ value: 'o:' + objKey(o), label: o.name, hint: 'Field', icon: I.field }));
        const names = counters(); if (s.keep && s.keep.kind === 'counter' && !names.includes(s.keep.name)) names.push(s.keep.name);
        const cur = !s.keep ? 'none' : s.keep.kind === 'counter' ? 'c:' + s.keep.name : 'o:' + objKey(s.keep);
        const opts = [none].concat(names.map((n): ChoiceOption => ({ value: 'c:' + n, label: counterLabel(n), hint: 'Counter', icon: I.count })), fields,
          [{ value: 'new', label: 'New counter...', hint: 'Give it a name, like "Name"', icon: I.plus }]);
        if (!opts.some((o) => o.value === cur)) opts.push({ value: cur, label: s.keep && s.keep.kind === 'me' ? 'This button' : (s.keep as { name: string }).name, hint: 'Not on this card or backdrop', icon: I.field });
        a(choice('Where to keep the answer', opts, cur, (v, c) => {
          if (v === 'new') { void ctx.askName().then((nm) => { if (nm === null || !nm.trim()) { c.set(cur); return; } const n = counterName(nm); made.push(n); s.keep = { kind: 'counter', name: n }; change(key('a')); }); return; }
          s.keep = v === 'none' ? undefined : v.startsWith('c:') ? { kind: 'counter', name: v.slice(2) } : objFromKey(v.slice(2));
          if (!s.keep) delete s.keep;
          change(key('a'));
        }, key('a')));
        break;
      }
      case 'beep': a(lead('Play a beep')); break;
      case 'openLink': a(lead('Open the web link'), valueEditor('Web address', s.url, ALL, (v) => { s.url = v; }, key('v')), mk('span', 'help act-hint', 'It asks before opening.')); break;
      case 'copy': a(lead('Copy'), valueEditor('What to copy', s.value, WITH_ALL, (v) => { s.value = v; }, key('v')), lead('to the clipboard')); break;
      case 'if': {
        const ops: ChoiceOption[] = [['is', 'is'], ['isnot', 'is not'], ['contains', 'contains'], ['more', 'is more than'], ['less', 'is less than']].map(([value, label]) => ({ value, label, icon: I.iff }));
        a(lead('If'), valueEditor('First value', s.cond.left, ALL, (v) => { s.cond.left = v; }, key('l')),
          choice('How to compare', ops, s.cond.op, (v) => { s.cond.op = v as CondOp; change(key('p')); }, key('p')),
          valueEditor('Second value', s.cond.right, ALL, (v) => { s.cond.right = v; }, key('r')), lead('then'));
        break;
      }
      case 'repeat': a(lead('Repeat'), valueEditor('How many times', s.count, NUMS, (v) => { s.count = v; }, key('v')), lead('times')); break;
    }
    return r;
  }
  function stepEl(list: Step[], i: number, depth: number): HTMLElement {
    const s = list[i], fk = 's' + idOf(s);
    const li = mk('li', 'act-step'); li.dataset.step = s.k; li.dataset.sid = fk;
    const top = mk('div', 'act-top');
    const ic = mk('span', 'act-ic'); ic.setAttribute('aria-hidden', 'true'); ic.appendChild(icon(KINDS.find((k) => k.id === s.k || (s.k === 'go' && k.id === 'go-' + s.dir))?.icon || I.next)); top.appendChild(ic);
    top.appendChild(sentence(s, fk));
    const tools = mk('div', 'act-tools');
    const words = stepWords(s);
    const btn = (cls: string, path: string, label: string, on: () => void, dis: boolean, k: string) => {
      const b = mk('button', 'btn ico-btn ' + cls); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.disabled = dis; b.dataset.fk = fk + k; b.appendChild(icon(path)); b.addEventListener('click', on); return b;
    };
    const move = (d: number, k: string) => () => { const j = i + d; [list[i], list[j]] = [list[j], list[i]]; change(fk + (j === 0 && d < 0 ? 'D' : j === list.length - 1 && d > 0 ? 'U' : k)); };
    tools.append(
      btn('act-up', I.up, 'Move up: ' + words, move(-1, 'U'), i === 0, 'U'),
      btn('act-down', I.down, 'Move down: ' + words, move(1, 'D'), i === list.length - 1, 'D'),
      btn('act-del', I.del, 'Delete step: ' + words, () => { list.splice(i, 1); change(list.length ? 's' + idOf(list[Math.min(i, list.length - 1)]) + 'D' : 'add'); }, false, 'X'));
    top.appendChild(tools); li.appendChild(top);
    if (s.k === 'if') {
      li.appendChild(mk('p', 'act-sub', 'Then do:')); li.appendChild(listEl(s.then, depth + 1, 'Add a step to "then"', fk + 't'));
      li.appendChild(mk('p', 'act-sub', 'Otherwise do:')); li.appendChild(listEl(s.else, depth + 1, 'Add a step to "otherwise"', fk + 'e'));
    } else if (s.k === 'repeat') { li.appendChild(mk('p', 'act-sub', 'Each time, do:')); li.appendChild(listEl(s.body, depth + 1, 'Add a step to the repeat', fk + 'b')); }
    return li;
  }
  function listEl(list: Step[], depth: number, addLabel: string, fk: string): HTMLElement {
    const w = mk('div', 'act-list' + (depth ? ' nested' : ''));
    if (list.length) { const ol = mk('ol', 'act-steps'); list.forEach((_, i) => ol.appendChild(stepEl(list, i, depth))); w.appendChild(ol); }
    else if (!depth) w.appendChild(mk('p', 'act-empty', 'No steps yet. Tap + Add a step.'));
    const b = mk('button', 'btn act-add' + (depth ? ' small' : ' primary')); b.type = 'button'; b.dataset.fk = depth ? fk + 'add' : 'add'; b.setAttribute('aria-label', addLabel);
    b.append(icon(I.plus), mk('span', undefined, 'Add a step'));
    b.addEventListener('click', () => openSheet(list, depth, b));
    w.appendChild(b);
    return w;
  }

  // ----- the sheet of steps -----
  const g = (id: string) => ({ move: 'Move around', show: 'Show and hide', change: 'Change things', mem: 'Remember', talk: 'Ask and tell', share: 'Share and open', decide: 'Decide', rep: 'Repeat' })[id] as string;
  const KINDS: Kind[] = [
    { id: 'go-next', group: g('move'), label: 'Go to the next card', hint: 'After the last card it wraps to the first.', icon: I.next, syn: ['next', 'forward', 'skip', 'advance'], make: () => ({ k: 'go', dir: 'next' }) },
    { id: 'go-prev', group: g('move'), label: 'Go to the previous card', hint: 'Back one card.', icon: I.prev, syn: ['back', 'previous', 'before', 'return'], make: () => ({ k: 'go', dir: 'prev' }) },
    { id: 'go-first', group: g('move'), label: 'Go to the first card', hint: 'Jump to the start.', icon: I.first, syn: ['start', 'beginning', 'home', 'top'], make: () => ({ k: 'go', dir: 'first' }) },
    { id: 'go-last', group: g('move'), label: 'Go to the last card', hint: 'Jump to the end.', icon: I.last, syn: ['end', 'finish', 'final'], make: () => ({ k: 'go', dir: 'last' }) },
    { id: 'goCard', group: g('move'), label: 'Go to a chosen card', hint: 'Pick one of your cards.', icon: I.card, syn: ['jump', 'open card', 'page', 'choose'], make: () => ({ k: 'goCard', card: { t: 'text', v: ctx.cards()[0] || '' } }) },
    { id: 'show', group: g('show'), label: 'Show something', hint: 'Make a hidden thing appear.', icon: I.show, syn: ['appear', 'reveal', 'unhide', 'visible'], make: () => ({ k: 'show', obj: otherObj() }) },
    { id: 'hide', group: g('show'), label: 'Hide something', hint: 'Make a thing disappear.', icon: I.hide, syn: ['disappear', 'vanish', 'conceal', 'invisible'], make: () => ({ k: 'hide', obj: otherObj() }) },
    { id: 'setText', group: g('change'), label: 'Set the text of something', hint: 'Change the words on a button, text or field.', icon: I.text, syn: ['write', 'change', 'label', 'fill', 'rename'], make: () => { const f = firstField(); return { k: 'setText', obj: f ? { kind: 'field', name: f.name } : { kind: 'me' }, value: { t: 'text', v: 'Hello' } }; } },
    { id: 'remember', group: g('mem'), label: 'Remember a number or words', hint: 'Keep it in a counter.', icon: I.mem, syn: ['store', 'save', 'keep', 'put', 'set'], make: () => ({ k: 'remember', counter: firstCounter(), value: { t: 'num', v: 0 } }) },
    { id: 'addTo', group: g('mem'), label: 'Add a number to a counter', hint: 'Count up, or add a field.', icon: I.add, syn: ['plus', 'increase', 'score', 'count', 'total'], make: () => ({ k: 'addTo', counter: firstCounter(), value: { t: 'num', v: 1 } }) },
    { id: 'answer', group: g('talk'), label: 'Show a message', hint: 'A small box with your words.', icon: I.msg, syn: ['say', 'alert', 'tell', 'popup', 'notice'], make: () => ({ k: 'answer', value: { t: 'text', v: 'Hello!' } }) },
    { id: 'ask', group: g('talk'), label: 'Ask a question', hint: 'The person types an answer.', icon: I.ask, syn: ['question', 'prompt', 'input', 'type', 'name'], make: () => ({ k: 'ask', question: { t: 'text', v: 'What is your name?' }, keep: { kind: 'counter', name: 'answer' } }) },
    { id: 'beep', group: g('talk'), label: 'Play a beep', hint: 'A short sound.', icon: I.beep, syn: ['sound', 'noise', 'audio', 'ping'], make: () => ({ k: 'beep' }) },
    { id: 'copy', group: g('share'), label: 'Copy my answers to the clipboard', hint: 'Copy words, a field or all fields so they can be pasted.', icon: I.copy, syn: ['clipboard', 'share', 'paste', 'answers'], make: () => ({ k: 'copy', value: { t: 'allfields' } }) },
    { id: 'openLink', group: g('share'), label: 'Open a web link', hint: 'Asks before it opens. Starts with https://', icon: I.link, syn: ['url', 'website', 'browse', 'web', 'address'], make: () => ({ k: 'openLink', url: { t: 'text', v: 'https://' } }) },
    { id: 'if', group: g('decide'), label: 'If ... then ... otherwise', hint: 'Do different things depending on a value.', icon: I.iff, syn: ['else', 'condition', 'check', 'when', 'compare'], make: () => ({ k: 'if', cond: { left: { t: 'counter', name: firstCounter() }, op: 'more', right: { t: 'num', v: 0 } } as Cond, then: [], else: [] }) },
    { id: 'repeat', group: g('rep'), label: 'Repeat a number of times', hint: 'Do the same steps again and again.', icon: I.rep, syn: ['loop', 'again', 'times', 'many'], make: () => ({ k: 'repeat', count: { t: 'num', v: 3 }, body: [] }) },
  ];
  interface Recipe { label: string; hint: string; icon: string; syn: string[]; need?: string; make(): Step[] }
  const RECIPES: Recipe[] = [
    { label: 'Count up each tap', hint: 'Adds 1 to a counter and shows it.', icon: I.count, syn: ['counter', 'increase', 'score', 'tally'], make: () => { const c = firstCounter(); return [{ k: 'addTo', counter: c, value: { t: 'num', v: 1 } }, { k: 'answer', value: { t: 'counter', name: c } }]; } },
    { label: 'Go to the next card', hint: 'One step.', icon: I.next, syn: ['next', 'forward', 'skip'], make: () => [{ k: 'go', dir: 'next' }] },
    { label: 'Show a message', hint: 'A box with your words.', icon: I.msg, syn: ['say', 'alert', 'tell', 'hello'], make: () => [{ k: 'answer', value: { t: 'text', v: 'Hello!' } }] },
    { label: 'Copy all answers', hint: 'Copies every field on this card as lines of text.', icon: I.copy, syn: ['clipboard', 'share', 'fields'], make: () => [{ k: 'copy', value: { t: 'allfields' } }] },
    { label: 'Clear a field', hint: 'Empties the first field.', icon: I.clear, syn: ['empty', 'erase', 'reset', 'blank'], need: 'Add a field to this card first.', make: () => { const f = firstField() as { name: string }; return [{ k: 'setText', obj: { kind: 'field', name: f.name }, value: { t: 'text', v: '' } }]; } },
    { label: 'Add the number in a field to a total', hint: 'Reads the first field and adds it.', icon: I.total, syn: ['sum', 'plus', 'total', 'add up'], need: 'Add a field to this card first.', make: () => { const f = firstField() as { name: string }; return [{ k: 'addTo', counter: 'total', value: { t: 'field', name: f.name } }]; } },
  ];
  let sheet: HTMLDialogElement | null = null; let sheetBody: HTMLElement; let sbox: SearchBox; let sheetGo: (query: string) => void = () => {}; let sheetFirst: () => void = () => {};
  function buildSheet() {
    const d = mk('dialog', 'pick act-sheet'); d.setAttribute('aria-label', 'Add a step');
    sheetBody = mk('div', 'pick-list'); sheetBody.id = 'actSheetList'; sheetBody.setAttribute('role', 'group'); sheetBody.setAttribute('aria-label', 'Steps you can add');
    sbox = makeSearchBox({
      label: 'Search steps', listId: 'actSheetList', onInput: (t) => sheetGo(t), onEnter: () => sheetFirst(),
      onDown: () => { const f = d.querySelector<HTMLElement>('.act-opt:not(:disabled)'); if (f) f.focus(); }, onEscape: () => false,
    });
    const foot = mk('div', 'act-sheet-foot'); const cancel = mk('button', 'btn'); cancel.type = 'button'; cancel.textContent = 'Cancel'; cancel.addEventListener('click', () => d.close()); foot.appendChild(cancel);
    d.append(mk('div', 'pick-head', 'Add a step'), sbox.el, sheetBody, foot); document.body.appendChild(d); ctx.wire(d); sheet = d;
    d.addEventListener('keydown', (e) => {
      const ev = e as KeyboardEvent; if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      const bs = Array.from(d.querySelectorAll<HTMLButtonElement>('.act-opt:not(:disabled)')); const i = bs.indexOf(document.activeElement as HTMLButtonElement);
      if (i < 0) return; // in the search box: the box's own keys handle it
      ev.preventDefault();
      if (i === 0 && ev.key === 'ArrowUp') { sbox.input.focus(); return; }
      bs[(i + (ev.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
    });
  }
  interface Row { label: string; group: string; hint: string; syn: string[]; icon: string; need?: string; run(): void }
  function openSheet(list: Step[], depth: number, from: HTMLElement) {
    if (!sheet) buildSheet();
    const d = sheet as HTMLDialogElement;
    const add = (made2: Step[]) => { list.push(...made2); const last = made2[made2.length - 1]; change('s' + idOf(last) + 'D'); focusFirstIn('s' + idOf(made2[0])); };
    const rows: Row[] = [];
    for (const r of RECIPES) rows.push({ label: r.label, group: 'Recipes', hint: r.hint, syn: r.syn, icon: r.icon, need: r.need && !firstField() ? r.need : undefined, run: () => add(r.make()) });
    for (const k of KINDS) { if (depth >= 3 && (k.id === 'if' || k.id === 'repeat')) continue; rows.push({ label: k.label, group: k.group, hint: k.hint, syn: k.syn, icon: k.icon, run: () => add([k.make()]) }); }
    let first: Row | null = null;
    const paint = (query: string) => {
      sheetBody.textContent = ''; first = null;
      const q = query.trim();
      const shown = q ? rankItems(rows, q) : rows;
      sbox.setCount(shown.length, !!q);
      sheetBody.setAttribute('role', q ? 'listbox' : 'group');
      const opt = (r: Row) => {
        const b = mk('button', 'btn pick-opt act-opt'); b.type = 'button'; b.disabled = !!r.need; if (q) b.setAttribute('role', 'option');
        const v = mk('span', 'pick-vis'); v.appendChild(icon(r.icon)); const t = mk('span', 'choice-text');
        t.append(mk('span', 'choice-label', r.label), document.createTextNode(' '), mk('small', 'choice-hint', r.need || r.hint));
        b.append(v, t);
        if (q) { const tag = mk('span', 'act-tag', r.group); b.appendChild(tag); }
        b.addEventListener('click', () => { d.close(); r.run(); }); sheetBody.appendChild(b);
        if (!first && !r.need) first = r;
      };
      if (q) {
        if (!shown.length) { const e = mk('div', 'pick-none'); e.appendChild(mk('p', undefined, 'Nothing matches. Try another word.')); const c = mk('button', 'btn'); c.type = 'button'; c.textContent = 'Clear search'; c.addEventListener('click', () => { sbox.clear(); paint(''); sbox.input.focus(); }); e.appendChild(c); sheetBody.appendChild(e); }
        shown.forEach(opt);
      } else {
        let cur = '';
        for (const r of shown) { if (r.group !== cur) { cur = r.group; const h = mk('div', 'act-group', cur); h.setAttribute('role', 'presentation'); sheetBody.appendChild(h); } opt(r); }
      }
    };
    sheetGo = paint; sheetFirst = () => { const f = first as Row | null; if (f) { d.close(); f.run(); } };
    sbox.clear(); paint('');
    // a phone's keyboard covers half the screen: keep the sheet inside what is left
    const vv = window.visualViewport; const fit = () => { d.style.maxHeight = vv ? Math.max(240, Math.floor(vv.height * 0.92)) + 'px' : ''; };
    if (vv) { vv.addEventListener('resize', fit); fit(); }
    ctx.open(d);
    if (canAutofocus()) sbox.input.focus(); else (sheetBody.querySelector('.act-opt:not(:disabled)') as HTMLElement).focus(); // no autofocus on touch: the keyboard would pop up
    d.addEventListener('close', () => { if (vv) vv.removeEventListener('resize', fit); d.style.maxHeight = ''; setTimeout(() => { if (!area.contains(document.activeElement as Node) && from.isConnected) from.focus(); }, 0); }, { once: true });
  }

  // ----- the whole area -----
  const EVENT_OPTS: ChoiceOption[] = [{ value: 'mouseUp', label: 'When tapped', hint: 'The person taps this', icon: I.pick }, { value: 'openCard', label: 'When this card opens', hint: 'Runs as the card appears', icon: I.card }];
  function focusFirstIn(sid: string) { const el = area.querySelector('[data-sid="' + sid + '"] .act-sentence'); if (el) setTimeout(() => (el.querySelector('input, button') as HTMLElement | null)?.focus(), 0); }
  function render(key?: string) {
    for (const c of choices) c.dispose();
    choices = []; area.textContent = '';
    const head = mk('h3', undefined, 'Actions'); head.id = 'pActionsH'; area.appendChild(head);
    if (custom) {
      const n = mk('div', 'act-custom'); n.setAttribute('role', 'note');
      n.appendChild(mk('p', 'act-note', 'This button uses a custom script. Edit it under Advanced.')); n.appendChild(mk('p', 'help', custom));
      area.appendChild(n); return;
    }
    area.appendChild(choice('When should this happen?', EVENT_OPTS, event, (v) => { event = v as ActionEvent; change('ev'); }, 'ev', 'segmented'));
    area.appendChild(mk('p', 'act-when', event === 'mouseUp' ? 'When tapped, do this:' : 'When this card opens, do this:'));
    area.appendChild(listEl(steps, 0, 'Add a step', ''));
    const row = mk('div', 'act-tryrow');
    const t = mk('button', 'btn'); t.type = 'button'; t.dataset.fk = 'try'; t.append(icon('M8 5v14l11-7z'), mk('span', undefined, 'Try it')); t.disabled = !steps.length;
    t.setAttribute('aria-label', 'Try it: run these steps now on a copy. Nothing is changed.');
    const res = mk('span', 'help act-result', 'Runs on a copy. Nothing changes.'); res.setAttribute('role', 'status');
    t.addEventListener('click', () => { void ctx.tryIt(ta.value, event).then((m) => { res.textContent = m; }); }); row.appendChild(t); row.appendChild(res);
    area.appendChild(row);
    if (key) { const el = area.querySelector('[data-fk="' + key + '"]'); if (el) { const f = (el.matches('button, input') ? el : el.querySelector('button, input')) as HTMLButtonElement | null; if (f && !f.disabled) f.focus(); else { const fb = (el.parentElement && el.parentElement.querySelector('.ico-btn:not(:disabled)')) as HTMLElement | null; if (fb) fb.focus(); } } }
  }

  function load(script: string, dflt: ActionEvent) {
    made = [];
    const r = scriptToSteps(script);
    if (r.ok) { event = script.trim() ? r.event : dflt; steps = r.steps; custom = ''; } else { custom = (r as { reason: string }).reason; steps = []; }
    render();
  }
  return { load, textChanged() { load(ta.value, event); } };
}
