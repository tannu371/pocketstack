// The one themed picker for every "choose one of these" control. Never ship a native dropdown element (npm run lint fails on it).
// Two looks, one behavior:
//   'menu'      a button showing the current choice (icon, label, chevron). It opens a list in a bottom sheet on phones
//               and in a popover next to the button on wide screens. Rows are 44px or taller, with an icon or preview,
//               a plain label, an optional one-line hint and a check mark on the chosen row.
//   'segmented' side by side buttons for 5 choices or fewer.
// The list is a <dialog>, so it uses the app's dialog stack: Escape, tap outside and Android Back close only this list.

import { canAutofocus, makeSearchBox, rankItems, type SearchBox } from './stepsearch';

export const SVG_NS = 'http://www.w3.org/2000/svg';
export function icon(paths: string): SVGElement {
  const s = document.createElementNS(SVG_NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
  for (const d of paths.split('|')) { const p = document.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); s.appendChild(p); }
  return s;
}
export const CHECK_ICON = 'M5 12.5l4.5 4.5L19 7.5';
export const CHEVRON_ICON = 'M6 9l6 6 6-6';

export interface ChoiceOption {
  value: string; label: string; hint?: string; disabled?: boolean;
  icon?: string;                 // svg path data (see icon())
  preview?: () => Node;          // a small picture instead of an icon
}

// ---------- pure logic (unit tested) ----------
export const enabledAt = (opts: ChoiceOption[], i: number): boolean => i >= 0 && i < opts.length && !opts[i].disabled;
// The next enabled index from i in direction dir (1 or -1), wrapping around. -1 when nothing is enabled.
export function stepIndex(opts: ChoiceOption[], i: number, dir: 1 | -1): number {
  const n = opts.length;
  for (let k = 1; k <= n; k++) { const j = (((i + dir * k) % n) + n) % n; if (enabledAt(opts, j)) return j; }
  return -1;
}
export function edgeIndex(opts: ChoiceOption[], end: 'first' | 'last'): number {
  return end === 'first' ? stepIndex(opts, -1, 1) : stepIndex(opts, opts.length, -1);
}
// Type-ahead: the first enabled option, after `from` (wrapping), whose label starts with the typed text.
// Typing one letter again and again walks through the options that start with it.
export function typeAhead(opts: ChoiceOption[], typed: string, from: number): number {
  const t = typed.toLowerCase(); if (!t) return -1;
  const same = t.split('').every((ch) => ch === t[0]);
  const text = same ? t[0] : t;
  const start = same ? from + 1 : from; // a growing word keeps the current row if it still matches
  for (let k = 0; k < opts.length; k++) {
    const j = (((start + k) % opts.length) + opts.length) % opts.length;
    if (enabledAt(opts, j) && opts[j].label.toLowerCase().startsWith(text)) return j;
  }
  return -1;
}
// Key to a new index (or null when the key is not ours).
export function keyIndex(opts: ChoiceOption[], i: number, key: string): number | null {
  if (key === 'ArrowDown' || key === 'ArrowRight') return stepIndex(opts, i, 1);
  if (key === 'ArrowUp' || key === 'ArrowLeft') return stepIndex(opts, i, -1);
  if (key === 'Home') return edgeIndex(opts, 'first');
  if (key === 'End') return edgeIndex(opts, 'last');
  return null;
}

// ---------- the component ----------
export interface ChoiceHost { open(d: HTMLDialogElement): void; wire(d: HTMLDialogElement): void }
export interface ChoiceConfig {
  label: string;                       // plain name of the setting, for screen readers and the sheet title
  options: ChoiceOption[]; value: string;
  variant?: 'menu' | 'segmented';
  onChange: (value: string) => void;
  host?: ChoiceHost;                   // needed for 'menu'
  search?: boolean;                    // 'menu' only: show a search box in the list when it has more than 8 rows
}
export interface Choice { el: HTMLElement; set(value: string): void; setOptions(options: ChoiceOption[], value?: string): void; setDisabled(d: boolean): void; close(): void; dispose(): void }

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const wide = () => typeof matchMedia === 'function' && matchMedia('(min-width: 700px)').matches;

export function makeChoice(cfg: ChoiceConfig): Choice {
  let opts = cfg.options.slice(), value = cfg.value, disabled = false;
  const variant = cfg.variant || 'menu';
  const cur = () => opts.findIndex((o) => o.value === value);
  const visual = (o: ChoiceOption): Node | null => (o.preview ? o.preview() : o.icon ? icon(o.icon) : null);
  const withMark = (cls: string) => { const w = mk('span', cls); w.setAttribute('aria-hidden', 'true'); return w; };

  // ----- segmented -----
  if (variant === 'segmented') {
    const el = mk('div', 'seg choice-seg'); el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', cfg.label);
    const btns: HTMLButtonElement[] = [];
    const paint = () => {
      const c = cur();
      btns.forEach((b, i) => { const on = i === c; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (c < 0 && i === edgeIndex(opts, 'first')) ? 0 : -1; b.disabled = disabled || !!opts[i].disabled; b.classList.toggle('on-choice', on); });
    };
    const pick = (i: number) => { if (!enabledAt(opts, i) || disabled) return; value = opts[i].value; paint(); btns[i].focus(); cfg.onChange(value); };
    const build = () => {
      const had = btns.findIndex((b) => b === document.activeElement); // keep keyboard focus when the buttons are rebuilt
      el.textContent = ''; btns.length = 0;
      opts.forEach((o, i) => {
        const b = mk('button', 'btn choice-seg-btn'); b.type = 'button'; b.setAttribute('role', 'radio');
        const v = visual(o); if (v) b.appendChild(v);
        b.appendChild(mk('span', 'choice-label', o.label));
        if (o.hint) { b.title = o.hint; b.setAttribute('aria-label', o.label + '. ' + o.hint); }
        b.addEventListener('click', () => pick(i));
        b.addEventListener('keydown', (e) => { const j = keyIndex(opts, i, e.key); if (j !== null && j >= 0) { e.preventDefault(); pick(j); } });
        el.appendChild(b); btns.push(b);
      });
      paint();
      if (had >= 0 && btns[had]) btns[had].focus();
    };
    build();
    return { el, set(v) { value = v; paint(); }, setOptions(o, v) { opts = o.slice(); if (v !== undefined) value = v; build(); }, setDisabled(d) { disabled = d; paint(); }, close() { /* nothing to close */ }, dispose() { /* nothing outside el */ } };
  }

  // ----- menu -----
  const host = cfg.host as ChoiceHost;
  const el = mk('div', 'choice');
  const trigger = mk('button', 'btn choice-btn'); trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
  el.appendChild(trigger);
  const paintTrigger = () => {
    trigger.textContent = '';
    const o = opts[cur()];
    const v = o ? visual(o) : null; if (v) trigger.appendChild(v);
    const t = mk('span', 'choice-text'); t.appendChild(mk('span', 'choice-label', o ? o.label : 'Choose'));
    if (o && o.hint) { t.appendChild(document.createTextNode(' ')); t.appendChild(mk('small', 'choice-hint', o.hint)); } // the space keeps the visible text equal to the start of the aria-label
    trigger.appendChild(t);
    const ch = icon(CHEVRON_ICON); ch.setAttribute('class', 'choice-chev'); trigger.appendChild(ch);
    trigger.setAttribute('aria-label', (o ? o.label + (o.hint ? ' ' + o.hint : '') : 'none') + '. ' + cfg.label + '. Tap to change.'); // starts with the visible text (WCAG 2.5.3)
    trigger.disabled = disabled;
  };

  let dlg: HTMLDialogElement | null = null, list: HTMLElement | null = null, rows: HTMLElement[] = [], active = -1, typed = '', typedAt = 0;
  let shown = opts, query = '', sbox: SearchBox | null = null; // shown: the rows now on screen (all of them, or the ones the search keeps)
  const searching = () => !!cfg.search && opts.length > 8;
  const focusRow = (i: number) => { if (i < 0 || !rows[i]) return; active = i; rows.forEach((r, k) => { r.tabIndex = k === i ? 0 : -1; }); rows[i].focus(); rows[i].scrollIntoView({ block: 'nearest' }); };
  const choose = (i: number) => {
    if (!enabledAt(shown, i)) return;
    value = shown[i].value; paintTrigger();
    if (dlg) dlg.close();
    cfg.onChange(value); // fires even when the value is unchanged, so an action row (like "New...") works
  };
  const buildList = () => {
    if (!dlg) return;
    const l = list as HTMLElement; l.textContent = ''; rows = [];
    shown = query ? rankItems(opts, query) : opts;
    if (sbox) { sbox.el.hidden = !searching(); sbox.setCount(shown.length, !!query); }
    if (!shown.length) { const e = mk('div', 'pick-none'); e.append(mk('p', undefined, 'Nothing matches. Try another word.')); const b = mk('button', 'btn'); b.type = 'button'; b.textContent = 'Clear search'; b.addEventListener('click', () => { if (sbox) { sbox.clear(); query = ''; buildList(); sbox.input.focus(); } }); e.appendChild(b); l.appendChild(e); return; }
    shown.forEach((o, i) => {
      const r = mk('div', 'btn pick-opt'); r.setAttribute('role', 'option'); r.id = 'pick-' + Math.random().toString(36).slice(2, 8) + i;
      r.setAttribute('aria-selected', String(o.value === value)); if (o.disabled) r.setAttribute('aria-disabled', 'true');
      const v = visual(o); if (v) { const w = mk('span', 'pick-vis'); w.appendChild(v); r.appendChild(w); }
      const t = mk('span', 'choice-text'); t.appendChild(mk('span', 'choice-label', o.label)); if (o.hint) t.appendChild(mk('small', 'choice-hint', o.hint));
      r.appendChild(t);
      const ck = icon(CHECK_ICON); ck.setAttribute('class', 'choice-check'); r.appendChild(ck);
      r.tabIndex = -1;
      r.addEventListener('click', () => choose(i));
      r.addEventListener('focus', () => { active = i; });
      l.appendChild(r); rows.push(r);
    });
  };
  const place = () => {
    const d = dlg as HTMLDialogElement;
    d.style.top = d.style.left = d.style.bottom = d.style.right = d.style.width = d.style.maxHeight = '';
    d.classList.toggle('pop', wide());
    if (!wide()) return;
    const r = trigger.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, w = Math.min(Math.max(r.width, 280), vw - 16);
    const need = Math.min((list as HTMLElement).scrollHeight + 8, 420), below = vh - r.bottom - 8, above = r.top - 8;
    const flip = below < need && above > below, h = Math.min(need, flip ? above : below);
    d.style.width = w + 'px'; d.style.maxHeight = h + 'px';
    d.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
    d.style.top = (flip ? Math.max(8, r.top - 4 - h) : r.bottom + 4) + 'px';
  };
  const make = () => {
    const d = mk('dialog', 'pick'); d.setAttribute('aria-label', cfg.label);
    const head = mk('div', 'pick-head', cfg.label);
    list = mk('div', 'pick-list'); list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', cfg.label);
    if (cfg.search) {
      list.id = 'pl-' + Math.random().toString(36).slice(2, 8);
      sbox = makeSearchBox({ label: 'Search ' + cfg.label.toLowerCase(), listId: list.id, onInput: (t) => { query = t; buildList(); }, onEnter: () => { const k = shown.findIndex((o) => !o.disabled); if (k >= 0) choose(k); }, onDown: () => focusRow(edgeIndex(shown, 'first')), onEscape: () => false });
      d.append(head, sbox.el, list);
    } else d.append(head, list);
    document.body.appendChild(d);
    host.wire(d);
    list.addEventListener('keydown', (e) => {
      const ev = e as KeyboardEvent;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choose(active); return; }
      const j = keyIndex(shown, active, ev.key);
      if (j !== null) { ev.preventDefault(); focusRow(j); return; }
      if (!cfg.search && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        const now = Date.now(); typed = now - typedAt > 700 ? ev.key : typed + ev.key; typedAt = now;
        const k = typeAhead(shown, typed, active); if (k >= 0) { ev.preventDefault(); focusRow(k); }
      }
    });
    d.addEventListener('close', () => { trigger.setAttribute('aria-expanded', 'false'); trigger.focus(); setTimeout(() => { const a = document.activeElement; if (a === document.body || a === d || (a && d.contains(a)) || a === trigger.closest('dialog')) trigger.focus(); }, 0); }); // some browsers restore focus a moment later
    dlg = d;
  };
  const open = () => {
    if (disabled) return;
    if (!dlg) make();
    query = ''; if (sbox) sbox.clear(); buildList(); trigger.setAttribute('aria-expanded', 'true'); typed = '';
    host.open(dlg as HTMLDialogElement); place();
    if (sbox && searching() && canAutofocus()) { sbox.input.focus(); return; }
    const c = shown.findIndex((o) => o.value === value); focusRow(c >= 0 && enabledAt(shown, c) ? c : edgeIndex(shown, 'first'));
  };
  trigger.addEventListener('click', open);
  trigger.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  paintTrigger();
  return {
    el, set(v) { value = v; paintTrigger(); },
    setOptions(o, v) { opts = o.slice(); if (v !== undefined) value = v; paintTrigger(); },
    setDisabled(d) { disabled = d; paintTrigger(); },
    close() { if (dlg && dlg.hasAttribute('open')) dlg.close(); },
    // Take the list out of the page for good (a picker that is rebuilt often must not leave lists behind).
    dispose() { if (dlg) { const d = dlg; if (d.hasAttribute('open')) d.close(); setTimeout(() => d.remove(), 60); dlg = null; list = null; } }, // removed a moment later so its close event still runs
  };
}
