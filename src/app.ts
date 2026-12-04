// PocketStack app: player + editor. Runs fully offline, no network calls.
import { CARD_W, CARD_H, jsonForHtml, newObject, newStack, normalizeStack, parseStack, uid, type Card, type ObjectType, type Stack, type StackObject } from './format';
import { SAMPLES, SAMPLE_INFO } from './samples';
import { STARTERS, STARTER_INFO } from './starters';
import { APPS } from './apps';
import { HELP_STEPS } from './help';
import { INK_DARK, PRESETS, readableOverPicture, resolveBack, presetById, type Back, type BackFit } from './backs';
import { DEFAULT_LOOK, LOOKS, SWATCHES, cleanTheme, lookById, onAccent, phosphor, type Theme } from './themes';
import { makeActionsEditor } from './actionsui';
import { scriptCounters, type ActionEvent, type ObjKind } from './actions';
import { ScriptError, parseScript, runHandlerAsync, type Host, type HostRef, type Parsed } from './script';
import { SVG_NS, icon, makeChoice, type Choice, type ChoiceOption } from './choice';
import { bgFor, createShared, deleteShared, isCardOnly, renameShared, sharedLayers, useCardOnly, useShared, usersOf } from './format';
import { MAX_BATCH, SOFT_BYTES, addCards, addToCard, baseName, chooseFiles, fitCount, stackBytes, type Item } from './multi';
import { chooseExportRoute, createStore, detectExportEnv, installDialogShim, missingFeatures, readText, setViewportUnit, supportsFlexGap } from './compat';

const PRISTINE = '<!DOCTYPE html>\n' + document.documentElement.outerHTML; // template for "Export HTML"
const LS_KEY = 'pocketstack.v1';
const LS_THEME = 'pocketstack.theme';
const LS_LOOK = 'pocketstack.look';
const LS_HELP = 'pocketstack.helpseen';
// The template (pocketstack.html) guarantees every id used below exists; elements are typed loosely on purpose.
const $ = (id: string): any => document.getElementById(id);
const MIN_SIZE = 44;

interface State {
  stack: Stack; cur: number; mode: 'play' | 'edit'; layer: 'card' | 'bg'; sel: string | null;
  undo: string[]; redo: string[]; scale: number; embedded: boolean;
  edited: boolean; unsaved: boolean; // unsaved: changed since it was opened or last exported
}
const S: State = { stack: newStack(), cur: 0, mode: 'play', layer: 'card', sel: null, undo: [], redo: [], scale: 1, embedded: false, edited: false, unsaved: false };

// ---------- storage ----------
// localStorage can throw (Safari private mode, blocked cookies): the store then keeps everything in memory for this visit.
const store = createStore(() => localStorage);
const lsGet = (k: string): string | null => store.get(k);
const lsSet = (k: string, v: string): boolean => store.set(k, v);
let warnedSave = false;
function persist() {
  if (S.embedded && !S.edited) return;
  if (!lsSet(LS_KEY, JSON.stringify({ stack: S.stack, cur: S.cur })) && !warnedSave) { warnedSave = true; toast('Saving is off in this browser, so your work will be lost when you close the page. Use Menu > Export to keep it.', 9000); }
}
let toastTimer: ReturnType<typeof setTimeout> | undefined;
function toast(msg: string, ms = 3500): void {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

// ---------- in-page dialogs (replace prompt/alert/confirm, which in-app browsers block) ----------
interface DlgOpts { text: string; input?: string; cancel?: boolean; ok?: string; link?: { href: string; name: string; label: string; hint: string } }
let dlgQueue: Promise<unknown> = Promise.resolve();
function uiDialog(o: DlgOpts): Promise<{ ok: boolean; value: string }> {
  const show = () => new Promise<{ ok: boolean; value: string }>((resolve) => {
    const d = $('msgDlg'), inp = $('msgInput'), form = $('msgForm');
    $('msgText').textContent = o.text;
    inp.hidden = o.input === undefined; inp.value = o.input || ''; inp.setAttribute('aria-label', o.text);
    $('msgCancel').hidden = !o.cancel; $('msgOk').textContent = o.ok || (o.link ? 'Close' : 'OK');
    const lw = $('msgLinkWrap'); lw.hidden = !o.link;
    if (o.link) { const a = $('msgLink'); a.href = o.link.href; a.download = o.link.name; a.textContent = o.link.label; $('msgHint').textContent = o.link.hint; }
    let result = { ok: false, value: '' };
    const onSubmit = (e: Event) => { e.preventDefault(); result = { ok: true, value: inp.value }; d.close(); };
    const onCancel = () => { result = { ok: false, value: '' }; d.close(); };
    const onClose = () => { form.removeEventListener('submit', onSubmit); $('msgCancel').removeEventListener('click', onCancel); d.removeEventListener('close', onClose); resolve(result); };
    form.addEventListener('submit', onSubmit); $('msgCancel').addEventListener('click', onCancel); d.addEventListener('close', onClose);
    openDlg(d);
    (o.input !== undefined ? inp : $('msgOk')).focus();
  });
  const p = dlgQueue.then(show); dlgQueue = p; // one dialog at a time
  return p;
}

// ---------- dialogs: open, stack, and every way to close (X, Done, Escape, tap outside, Android Back) ----------
const dlgStack: HTMLDialogElement[] = [];
// One history entry is held while any dialog is open, so Android Back closes the top dialog instead of leaving the page.
let ignorePops = 0; // popstate events we caused ourselves with history.back()
let histHeld = false;
function holdHistory(): void { if (histHeld) return; try { history.pushState({ ps: 1 }, ''); histHeld = true; } catch (e) { /* history unavailable: Back just leaves the page */ } }
function releaseHistory(): void { if (dlgStack.length || !histHeld) return; histHeld = false; ignorePops++; try { history.back(); } catch (e) { ignorePops--; } }
function syncDialogs(): void {
  const top = dlgStack[dlgStack.length - 1];
  const sheet = !!top && top.classList.contains('sheet');
  dlgStack.forEach((d, i) => d.classList.toggle('under', !!top && top.id !== 'msgDlg' && !top.classList.contains('pick') && i < dlgStack.length - 1)); // a sheet hides the dialog below it, so the page shows
  document.body.classList.toggle('sheet-open', sheet);
}
function openDlg(d: HTMLDialogElement): void {
  if (dlgStack.indexOf(d) >= 0) return;
  d.showModal(); dlgStack.push(d); holdHistory(); syncDialogs();
}
function closeAll(): void { for (const d of dlgStack.slice()) d.close(); }
function wireDialog(d: HTMLDialogElement): void {
  d.addEventListener('close', () => {
    const i = dlgStack.indexOf(d); if (i >= 0) dlgStack.splice(i, 1);
    syncDialogs();
    if (!dlgStack.length) setTimeout(releaseHistory, 80); // a dialog opened right after (Menu to Help) keeps the entry
  });
  for (const b of Array.from(d.querySelectorAll('[data-close]'))) b.addEventListener('click', () => d.close());
  // tap outside: a native dialog gets the click itself (target = dialog, outside its box); a pointer that started inside must not close it
  let downOutside = false;
  const outside = (e: MouseEvent) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  d.addEventListener('pointerdown', (e) => { downOutside = e.target === d && outside(e); });
  d.addEventListener('click', (e) => { if (e.target === d && downOutside && outside(e)) d.close(); downOutside = false; });
}
function installDialogs(): void {
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) { ignorePops--; return; }
    if (!histHeld) return;
    histHeld = false; // the user's Back used up our entry
    const top = dlgStack[dlgStack.length - 1];
    if (top) { if (dlgStack.length > 1) holdHistory(); top.close(); }
  });
  for (const d of Array.from(document.querySelectorAll('dialog')) as HTMLDialogElement[]) wireDialog(d);
  // the <dialog> shim has no real backdrop: a click outside the top dialog closes it
  document.addEventListener('click', (e) => {
    const top = dlgStack[dlgStack.length - 1];
    if (top && top.classList.contains('ps-modal') && !top.contains(e.target as Node)) { e.stopPropagation(); e.preventDefault(); top.close(); }
  }, true);
}

// ---------- model helpers ----------
const card = () => S.stack.cards[S.cur];
const bgOf = (c: Card) => S.stack.backgrounds.find((b) => b.id === c.bg) || S.stack.backgrounds[0];
const bg = () => bgOf(card());
const layerObjs = () => (S.layer === 'bg' ? bg().objects : card().objects);
const allObjs = () => bg().objects.concat(card().objects);
const findById = (id: string | null) => allObjs().find((o) => o.id === id);
const selObj = () => (S.sel ? findById(S.sel) : null);

function snapshot() { return JSON.stringify(S.stack); }
function pushUndo(snap: string): void { S.undo.push(snap); if (S.undo.length > 100) S.undo.shift(); S.redo = []; }
function mutate(fn: () => void): void { pushUndo(snapshot()); fn(); S.edited = true; S.unsaved = true; persist(); render(); }
function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); S.stack = JSON.parse(S.undo.pop() as string); afterHistory(); }
function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); S.stack = JSON.parse(S.redo.pop() as string); afterHistory(); }
function afterHistory() { S.cur = Math.min(S.cur, S.stack.cards.length - 1); if (!findById(S.sel)) S.sel = null; S.edited = true; if (S.stack.theme) setTheme(S.stack.theme); persist(); render(); }

// ---------- rendering ----------
function fit() {
  const w = $('wrap'); const cs = getComputedStyle(w);
  const aw = w.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 10, ah = w.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 10;
  S.scale = Math.max(0.3, Math.min(aw / CARD_W, ah / CARD_H, 1.8));
  $('box').style.width = CARD_W * S.scale + 'px';
  $('box').style.height = CARD_H * S.scale + 'px';
  $('stage').style.setProperty('--s', S.scale);
}

function makeControl(o: StackObject, editing: boolean): HTMLElement {
  let c: any; // one of several element kinds, narrowed by o.type
  if (o.type === 'button') { c = document.createElement('button'); c.type = 'button'; c.className = 'o-button'; c.textContent = o.text;
    // a button whose text has no letters ("[ ]", "[x]", "+", "?") is named by its object name; "[ ]" and "[x]" also say whether they are ticked
    if (o.name && !/\p{L}{2}/u.test(o.text)) { c.setAttribute('aria-label', o.name); if (/^\[[ xX]\]$/.test(o.text)) c.setAttribute('aria-pressed', String(/x/i.test(o.text))); } }
  else if (o.type === 'field') {
    c = document.createElement(o.h > 70 ? 'textarea' : 'input'); if (c.tagName === 'INPUT') c.type = 'text';
    c.className = 'o-field'; c.value = o.text; c.setAttribute('aria-label', o.name || 'Field'); c.autocomplete = 'off';
    if (!editing) c.addEventListener('input', () => { o.text = c.value; S.edited = true; persist(); });
  } else if (o.type === 'text') { c = document.createElement('div'); c.className = 'o-text'; c.textContent = o.text; }
  else if (o.src) { c = document.createElement('img'); c.className = 'o-image'; c.src = o.src; c.alt = o.name || 'Image'; c.draggable = false; }
  else { c = document.createElement('div'); c.className = 'o-image-empty'; c.textContent = editing ? 'Image: open Props to pick a picture' : ''; }
  if (editing) { c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); c.inert = true; } // inert: the wrapper is the one control; older browsers keep tabIndex -1 + aria-hidden
  return c;
}

function makeObj(o: StackObject, interactive: boolean, dim: boolean, fromBd = false): HTMLElement {
  const w = document.createElement('div');
  w.className = 'obj' + (dim ? ' dim' : '') + (dim && fromBd ? ' from-bd' : '') + (S.mode === 'edit' && !o.visible ? ' hidden-obj' : '') + (S.sel === o.id ? ' sel' : '');
  w.dataset.id = o.id; w.dataset.type = o.type; // the wrapper takes the control's radius, so the selection ring is rounded the same
  Object.assign(w.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
  const editing = S.mode === 'edit';
  w.appendChild(makeControl(o, editing));
  if (editing && interactive) {
    w.setAttribute('role', 'button'); w.tabIndex = 0; w.setAttribute('aria-label', 'Select ' + o.type + ' ' + (o.name || '') + (o.type === 'button' || o.type === 'text' ? ': ' + o.text : ''));
    bindDrag(w, o);
    if (S.sel === o.id) { const h = document.createElement('div'); h.className = 'handle'; bindResize(h, o, w); w.appendChild(h); }
  } else if (editing && dim && fromBd) { // faded backdrop thing: not selectable, but a tap offers the Edit backdrop shortcut
    w.setAttribute('role', 'button'); w.tabIndex = 0; w.setAttribute('aria-label', 'On the backdrop: ' + (o.name || o.type) + (o.type === 'button' || o.type === 'text' ? ' ' + o.text : '') + '. Tap to edit the backdrop.');
    const tap = () => { bdTap = o.id; refreshLayers(); (document.getElementById('bdEditBtn') as HTMLElement).focus(); window.setTimeout(() => { if (bdTap === o.id) { bdTap = null; $('bdTip').hidden = true; } }, 8000); };
    w.addEventListener('click', tap); w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  } else if (!editing && o.type === 'button') {
    w.firstChild?.addEventListener('click', () => void fire(o, 'mouseUp'));
  }
  return w;
}

// shortcut: under 380px wide the counter reads '2/5' to leave room for the bar buttons; the full words are in aria-label
function paintCounter() {
  const narrow = typeof matchMedia === 'function' && matchMedia('(max-width: 380px)').matches;
  $('counter').textContent = (S.cur + 1) + (narrow ? '/' : ' / ') + S.stack.cards.length;
  $('counter').setAttribute('aria-label', 'Card ' + (S.cur + 1) + ' of ' + S.stack.cards.length);
}
function render() {
  const st = $('stage'); const editing = S.mode === 'edit';
  st.className = 'stage' + (editing ? ' edit' : '');
  st.textContent = '';
  const rb = resolveBack(card().back);
  if (rb) {
    const lay = document.createElement('div'); lay.className = 'stage-back'; lay.setAttribute('aria-hidden', 'true');
    const sty = rb.style; lay.style.backgroundColor = sty.color;
    if (sty.image) { lay.style.backgroundImage = sty.image; if (sty.size) lay.style.backgroundSize = sty.size; if (sty.repeat) lay.style.backgroundRepeat = sty.repeat; if (sty.position) lay.style.backgroundPosition = sty.position; }
    st.appendChild(lay); st.style.setProperty('--card-ink', rb.ink);
  } else st.style.removeProperty('--card-ink');
  const cardActive = !editing || S.layer === 'card';
  for (const o of bg().objects) if (editing || o.visible) st.appendChild(makeObj(o, editing && S.layer === 'bg', editing && cardActive, true));
  for (const o of card().objects) if (editing || o.visible) st.appendChild(makeObj(o, editing && S.layer === 'card', editing && !cardActive));
  st.setAttribute('aria-label', 'Card ' + (S.cur + 1) + ' of ' + S.stack.cards.length + (card().name ? ', ' + card().name : ''));
  $('title').textContent = S.stack.name;
  document.title = S.stack.name + ' - PocketStack';
  paintCounter();
  $('modeBtn').textContent = editing ? 'Play' : 'Edit';
  $('modeBtn').setAttribute('aria-pressed', String(editing));
  $('tools').hidden = !editing;
  refreshLayers();
  $('propsBtn').disabled = $('delBtn').disabled = !selObj();
  $('undoBtn').disabled = !S.undo.length; $('redoBtn').disabled = !S.redo.length;
  fit();
  if (dlgStack.indexOf($('menuDlg')) >= 0) fillMenuLive();
}

// ---------- navigation ----------
function goTo(i: number, dir?: number, chain = 0): void {
  const n = S.stack.cards.length;
  S.cur = ((i % n) + n) % n; S.sel = null;
  persist(); render();
  const st = $('stage');
  if (dir) { st.classList.remove('slide-next', 'slide-prev'); void st.offsetWidth; st.classList.add(dir > 0 ? 'slide-next' : 'slide-prev'); }
  if (S.mode === 'play') for (const o of allObjs().slice()) if (o.script) void fire(o, 'openCard', true, chain);
}
const nav = (d: number) => goTo(S.cur + d, d);

// ---------- scripting ----------
const parsedCache = new Map();
function parsed(src: string): Parsed { let p = parsedCache.get(src); if (!p) { p = parseScript(src); parsedCache.set(src, p); } return p; }

function beep() {
  try {
    const A = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!A) return;
    const ctx = new A(); const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.type = 'square'; osc.frequency.value = 880; g.gain.value = 0.08; osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.15); osc.onended = () => ctx.close();
  } catch (e) { /* audio unavailable */ }
}

// The text of "all fields": a line "Name: value" for each field of this card (and its backdrop).
const fieldsAsText = (): string => allObjs().filter((x) => x.type === 'field').map((x) => x.name + ': ' + x.text).join('\n');
// Put text on the clipboard. Tries the modern way, then the old way; if both are blocked, shows the text in a box to copy by hand.
async function copyText(text: string): Promise<void> {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); toast('Copied'); return; } } catch (e) { /* blocked: try the next way */ }
  try {
    const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.setAttribute('aria-hidden', 'true'); t.tabIndex = -1;
    t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy'); t.remove();
    if (ok) { toast('Copied'); return; }
  } catch (e) { /* blocked: show the box */ }
  const d = $('copyDlg'), box = $('copyBox');
  box.value = text;
  await new Promise<void>((resolve) => { const done = () => { d.removeEventListener('close', done); resolve(); }; d.addEventListener('close', done); openDlg(d); box.focus(); box.select(); });
}
$('copyAll').addEventListener('click', () => { const b = $('copyBox'); b.focus(); b.select(); b.setSelectionRange(0, b.value.length); });
// Open a link only after the person says yes, every time. The script engine has already checked the scheme (checkLink).
async function openLinkAsk(url: string): Promise<void> {
  let shown = url;
  try { const u = new URL(url); shown = u.protocol === 'http:' || u.protocol === 'https:' ? u.host : url; } catch (e) { /* show the address as typed */ }
  if (shown.length > 80) shown = shown.slice(0, 77) + '...';
  const r = await uiDialog({ text: 'This stack wants to open ' + shown + '. Open it?', cancel: true, ok: 'Open' });
  if (!r.ok) return;
  let w: Window | null = null;
  try { w = window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) { /* handled below */ }
  // shortcut: with noopener a browser always returns null, so a blocked pop-up cannot be told from an opened one; we only hint, never navigate this page away.
  if (!w) toast('If nothing opened, your browser blocked it. Allow pop-ups for this page and try again.', 6000);
}
function makeHost(me: StackObject, run: { go: number | null }, dry?: string[], tap = true): Host {
  const find = (ref: HostRef): StackObject => {
    if ('me' in ref) return me;
    const n = String(ref.name).toLowerCase();
    const o = allObjs().find((x) => x.type === ref.kind && String(x.name).toLowerCase() === n);
    if (!o) throw new ScriptError('There is no ' + ref.kind + ' named "' + ref.name + '"');
    return o;
  };
  const map: Record<string, 'x' | 'y' | 'w' | 'h'> = { left: 'x', top: 'y', width: 'w', height: 'h' };
  return {
    get(ref, prop) { const o = find(ref); return o[(map[prop] || prop) as keyof StackObject]; },
    set(ref, prop, v: unknown) {
      const o = find(ref);
      if (prop === 'visible') o.visible = v === true || String(v).toLowerCase() === 'true';
      else if (map[prop]) { const n = Number(v); if (!Number.isFinite(n)) throw new ScriptError(prop + ' needs a number'); o[map[prop]] = n; }
      else (o as unknown as Record<string, unknown>)[prop] = String(v);
    },
    go(dir, arg) {
      const n = S.stack.cards.length; let i = S.cur;
      if (dir === 'next') i = (S.cur + 1) % n;
      else if (dir === 'prev') i = (S.cur + n - 1) % n;
      else if (dir === 'first') i = 0;
      else if (dir === 'last') i = n - 1;
      else {
        const by = S.stack.cards.findIndex((c) => String(c.name).toLowerCase() === String(arg).toLowerCase());
        if (by >= 0) i = by;
        else if (Number.isInteger(Number(arg)) && Number(arg) >= 1 && Number(arg) <= n) i = Number(arg) - 1;
        else throw new ScriptError('There is no card "' + arg + '"');
      }
      run.go = i;
    },
    beep,
    ask: (q) => uiDialog({ text: q, input: '', cancel: true }).then((r) => (r.ok ? r.value : '')),
    answer: (m) => uiDialog({ text: m }).then(() => undefined),
    cardCount: () => S.stack.cards.length,
    allFields: fieldsAsText,
    // opening a link or copying needs a person's tap, never a card opening by itself
    openLink: (url) => { if (!tap) throw new ScriptError('A link only opens when someone taps a button'); return dry ? void dry.push('open ' + url) : openLinkAsk(url); },
    copy: (text) => { if (!tap) throw new ScriptError('Copying only works when someone taps a button'); return dry ? void dry.push('copy ' + text.length + ' characters') : copyText(text); },
  };
}

const MAX_CHAIN = 8; // a script that goes to a card whose script goes back, forever, stops here
async function fire(o: StackObject, name: string, quiet?: boolean, chain = 0): Promise<void> {
  if (!o.script || chain > MAX_CHAIN) return;
  const p = parsed(o.script);
  if (p.errors.length) { if (!quiet) toast(o.name + ': ' + p.errors[0].msg + (p.errors[0].msg.startsWith('Line') ? '' : ' (line ' + p.errors[0].line + ')')); return; }
  if (!p.handlers[name.toLowerCase()]) return;
  const run: { go: number | null } = { go: null };
  try { await runHandlerAsync(p, name, makeHost(o, run, undefined, name.toLowerCase() === 'mouseup'), S.stack.vars); }
  catch (e) { if (e instanceof ScriptError) toast(o.name + ': ' + e.message); else throw e; }
  S.edited = true;
  if (run.go !== null) goTo(run.go, run.go >= S.cur ? 1 : -1, chain + 1); else { persist(); render(); }
}

// ---------- edit gestures ----------
let lastTap: { id: string | null; t: number } = { id: null, t: 0 };
function select(id: string): void {
  if (S.sel === id) return;
  S.sel = id;
  document.querySelectorAll('.obj.sel').forEach((n) => { n.classList.remove('sel'); const h = n.querySelector('.handle'); if (h) h.remove(); });
  const el = $('stage').querySelector('.obj[data-id="' + id + '"]');
  if (el) { el.classList.add('sel'); const h = document.createElement('div'); h.className = 'handle'; bindResize(h, findById(id) as StackObject, el); el.appendChild(h); }
  $('propsBtn').disabled = $('delBtn').disabled = !id;
}

function bindDrag(el: HTMLElement, o: StackObject): void {
  el.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).classList.contains('handle')) return;
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); select(o.id);
    const snap = snapshot(); const sx = e.clientX, sy = e.clientY, ox = o.x, oy = o.y; let moved = false;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / S.scale, dy = (ev.clientY - sy) / S.scale;
      if (!moved && Math.hypot(dx, dy) * S.scale < 4) return;
      moved = true;
      o.x = Math.round(Math.max(0, Math.min(CARD_W - o.w, ox + dx))); o.y = Math.round(Math.max(0, Math.min(CARD_H - o.h, oy + dy)));
      el.style.left = o.x + 'px'; el.style.top = o.y + 'px';
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      if (moved) { pushUndo(snap); S.edited = true; persist(); $('undoBtn').disabled = false; $('redoBtn').disabled = true; }
      else { const now = Date.now(); if (lastTap.id === o.id && now - lastTap.t < 400) openProps(); lastTap = { id: o.id, t: now }; }
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { select(o.id); openProps(); }
    const step = e.shiftKey ? 10 : 2; const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d) { e.preventDefault(); mutate(() => { o.x = Math.max(0, Math.min(CARD_W - o.w, o.x + d[0])); o.y = Math.max(0, Math.min(CARD_H - o.h, o.y + d[1])); }); const n = $('stage').querySelector('.obj[data-id="' + o.id + '"]'); if (n) n.focus(); }
  });
}

function bindResize(h: HTMLElement, o: StackObject, el: HTMLElement): void {
  h.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
    const snap = snapshot(); const sx = e.clientX, sy = e.clientY, ow = o.w, oh = o.h; let moved = false;
    const move = (ev: PointerEvent) => {
      moved = true;
      o.w = Math.round(Math.max(MIN_SIZE, Math.min(CARD_W - o.x, ow + (ev.clientX - sx) / S.scale)));
      o.h = Math.round(Math.max(MIN_SIZE, Math.min(CARD_H - o.y, oh + (ev.clientY - sy) / S.scale)));
      el.style.width = o.w + 'px'; el.style.height = o.h + 'px';
    };
    const up = () => {
      h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
      if (moved) { pushUndo(snap); S.edited = true; persist(); render(); }
    };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
}

// swipe between cards (play mode) and deselect (edit mode)
(function bindStage() {
  const st = $('stage'); let sw: { x: number; y: number } | null = null;
  st.addEventListener('pointerdown', (e: PointerEvent) => {
    if (S.mode === 'edit') { if (e.target === st) { S.sel = null; render(); } return; }
    if ((e.target as Element).closest('button,input,textarea')) { sw = null; return; }
    sw = { x: e.clientX, y: e.clientY };
  });
  st.addEventListener('pointerup', (e: PointerEvent) => {
    if (!sw || S.mode !== 'play') return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) nav(dx < 0 ? 1 : -1);
  });
  st.addEventListener('pointercancel', () => { sw = null; });
})();

document.addEventListener('keydown', (e) => {
  if ((e.target as Element | null)?.closest('input,textarea,dialog')) return;
  if (S.mode === 'play') { if (e.key === 'ArrowRight') nav(1); else if (e.key === 'ArrowLeft') nav(-1); }
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { if (selObj()) deleteSel(); }
});

// ---------- editing actions ----------
function addObject(type: ObjectType): void {
  mutate(() => {
    const n = layerObjs().length % 6;
    const o = newObject(type, { x: 30 + n * 18, y: 60 + n * 24 });
    layerObjs().push(o); S.sel = o.id;
  });
  if (type === 'image') openProps();
}
function deleteSel() { const o = selObj(); if (!o) return; mutate(() => { for (const l of [card().objects, bg().objects]) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } S.sel = null; }); }

// ---------- picture chooser: one big tap/drop zone, a preview, Replace and Remove. Used by Image properties and card backgrounds ----------
const PICTURE_ICON = 'M3 5h18v14H3z|M3 16l5-5 4 4 3-3 6 6|M16 9.5h.01';
// Reads a picture file and shrinks it to at most 800px. Rejects with a plain message.
function readPicture(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (f.type && !/^image\//.test(f.type)) { reject(new Error('That file is not a picture.')); return; }
    const r = new FileReader();
    r.onerror = () => reject(new Error('Could not read that file.'));
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 800 / Math.max(img.width, img.height, 1));
        const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
        const g = cv.getContext('2d'); if (!g) { reject(new Error('This browser cannot shrink pictures.')); return; }
        g.drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL(f.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('That file is not a picture I can read.'));
      img.src = String(r.result);
    };
    r.readAsDataURL(f);
  });
}
// many: set when the place that uses this picker can take several pictures at once (tap with multi-select, drop, paste).
function makePicker(onPick: (src: string) => void, onRemove: () => void, many?: (files: File[]) => void): { el: HTMLElement; set: (src: string) => void } {
  const el = document.createElement('div'); el.className = 'imgpick';
  const zone = document.createElement('label'); zone.className = 'imgpick-zone';
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; // phones offer Photos, Camera and Files
  if (many) input.multiple = true; // a browser that ignores this still works one picture at a time
  const t1 = document.createElement('span'); t1.textContent = many ? 'Choose pictures' : 'Choose a picture';
  const t2 = document.createElement('small'); t2.textContent = many ? 'Tap to use your photos or camera. You can pick several. On a computer you can also drop or paste pictures here.' : 'Tap to use your photos or camera. On a computer you can also drop a picture here.';
  zone.append(icon(PICTURE_ICON), t1, t2, input);
  const cur = document.createElement('div'); cur.className = 'imgpick-cur'; cur.hidden = true;
  const thumb = document.createElement('img'); thumb.className = 'imgpick-thumb'; thumb.alt = 'The picture you chose'; thumb.draggable = false;
  const mkBtn = (text: string) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = text; return b; };
  const replace = mkBtn('Replace'), remove = mkBtn('Remove');
  cur.append(thumb, replace, remove);
  el.append(zone, cur);
  const set = (src: string) => { if (src) thumb.src = src; else thumb.removeAttribute('src'); cur.hidden = !src; };
  const take = (list: ArrayLike<File> | null | undefined) => {
    const fs = Array.from(list || []); if (!fs.length) return;
    if (fs.length > 1 && many) { many(fs); return; }
    readPicture(fs[0]).then((src) => { set(src); onPick(src); }).catch((e: Error) => toast(e.message));
  };
  input.addEventListener('change', () => { take(input.files); input.value = ''; });
  replace.addEventListener('click', () => input.click());
  remove.addEventListener('click', () => { set(''); onRemove(); });
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('over'); take(e.dataTransfer && e.dataTransfer.files); });
  // paste (Ctrl/Cmd+V): only the picker that is on screen takes it
  document.addEventListener('paste', (e) => {
    if (!el.offsetParent) return; const t = e.target as Element | null; if (t && /^(input|textarea)$/i.test(t.tagName) && (t as HTMLInputElement).type !== 'file') return;
    const fs = Array.from((e.clipboardData && e.clipboardData.files) || []).filter((f) => /^image\//.test(f.type)); if (fs.length) { e.preventDefault(); take(fs); }
  });
  return { el, set };
}

// ---------- several pictures at once ----------
// Reads the picked files one after another (so the order stays the one picked), shows progress, and never loses the rest when one fails.
async function readMany(files: File[]): Promise<{ items: Item[]; notes: string[] }> {
  const ch = chooseFiles(files, MAX_BATCH), notes: string[] = [];
  if (ch.over) notes.push('You picked ' + files.length + ' files. I used the first ' + MAX_BATCH + '. Pick the rest again after this.');
  if (ch.skipped.length) notes.push('Skipped, not pictures: ' + ch.skipped.slice(0, 5).join(', ') + (ch.skipped.length > 5 ? ' and ' + (ch.skipped.length - 5) + ' more' : '') + '.');
  const items: Item[] = [], failed: string[] = [];
  for (let i = 0; i < ch.use.length; i++) {
    toast('Reading picture ' + (i + 1) + ' of ' + ch.use.length + '...', 60000);
    try { items.push({ src: await readPicture(ch.use[i]), name: baseName(ch.use[i].name) || 'Image' }); } catch (e) { failed.push(ch.use[i].name); }
  }
  if (failed.length) notes.push('Could not read: ' + failed.slice(0, 5).join(', ') + (failed.length > 5 ? ' and ' + (failed.length - 5) + ' more' : '') + '.');
  const room = fitCount(stackBytes(S.stack), items);
  if (room < items.length) { notes.push('This stack is full. I added ' + room + ' of ' + items.length + ' pictures. Remove pictures you do not need, then add the rest.'); items.length = room; }
  return { items, notes };
}
const afterBig = (notes: string[]) => { if (stackBytes(S.stack) > SOFT_BYTES) notes.push('This stack is getting big (' + (stackBytes(S.stack) / 1e6).toFixed(1) + ' MB). Saving and sharing may get slow. Remove pictures you do not need.'); };
// Option cards in a dialog. Resolves with the value picked, or null when closed.
function askChoice(title: string, text: string, options: { value: string; label: string; hint: string; icon: string }[]): Promise<string | null> {
  return new Promise((resolve) => {
    const d = $('askDlg'); $('askH').textContent = title; $('askText').textContent = text;
    const box = $('askOpts'); box.textContent = ''; let done = false;
    const onClose = () => { d.removeEventListener('close', onClose); if (!done) resolve(null); };
    for (const o of options) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn pick-opt'; b.dataset.value = o.value;
      const t = span('choice-text', ''); t.append(span('choice-label', o.label), span('choice-hint', o.hint));
      b.append(icon(o.icon), t); box.appendChild(b);
      b.addEventListener('click', () => { done = true; d.close(); resolve(o.value); });
    }
    d.addEventListener('close', onClose); openDlg(d);
    (box.firstChild as HTMLElement).focus();
  });
}
const MANY_ICON = 'M4 4h10v10H4z|M10 10h10v10H10z';
const CARDS_ICON = 'M6 3h12v8H6z|M6 13h12v8H6z';
const askWhere = (n: number) => askChoice('Several pictures', 'You chose ' + n + ' pictures. What should I do with them?', [
  { value: 'all', label: 'Put them all on this card', hint: 'They sit in a neat grid. You can move each one.', icon: MANY_ICON },
  { value: 'cards', label: 'One picture per card (make ' + n + ' new cards)', hint: 'New cards go after this one, in the order you picked.', icon: CARDS_ICON },
]);
// Set while the Props dialog is open: what to do with the extra pictures when Done is tapped (so Cancel changes nothing).
let pendingMany: { mode: 'all' | 'cards'; items: Item[] } | null = null;
async function manyForObject(files: File[]): Promise<void> {
  const { items, notes } = await readMany(files);
  if (!items.length) { toast(notes.join(' ') || 'No pictures to add.', 8000); return; }
  if (items.length === 1) { pendingSrc = items[0].src; propPicker.set(items[0].src); toast(notes.join(' ') || 'Picture ready. Tap Done.', 6000); return; }
  toast('Read ' + items.length + ' pictures.', 1500);
  const mode = await askWhere(items.length) as 'all' | 'cards' | null; if (!mode) { toast('Nothing changed.'); return; }
  pendingMany = { mode, items };
  if (mode === 'all') { pendingSrc = items[0].src; propPicker.set(items[0].src); }
  toast((mode === 'all' ? 'Tap Done to put all ' + items.length + ' pictures on this card.' : 'Tap Done to make ' + items.length + ' new cards.') + ' ' + notes.join(' '), 9000);
}

// pendingSrc: null = keep the picture, '' = remove it, anything else = the new picture (applied when Done is tapped)
let pendingSrc: string | null = null;
const propPicker = makePicker((src) => { pendingSrc = src; pendingMany = null; }, () => { pendingSrc = ''; pendingMany = null; }, (fs) => { void manyForObject(fs); });
$('pImgPick').appendChild(propPicker.el);
function openProps() {
  const o = selObj(); if (!o) return;
  pendingSrc = null; pendingMany = null;
  $('propsH').textContent = o.type + ' properties';
  $('pName').value = o.name; $('pText').value = o.text;
  $('pTextL').hidden = o.type === 'image'; $('pImgL').hidden = o.type !== 'image'; propPicker.set(o.src);
  $('pX').value = o.x; $('pY').value = o.y; $('pW').value = o.w; $('pH').value = o.h;
  $('pVis').checked = o.visible; $('pScript').value = o.script; showScriptErrors();
  $('pAdv').open = false; actions.load(o.script, o.type === 'button' ? 'mouseUp' : 'openCard');
  openDlg($('propsDlg'));
}
function showScriptErrors() {
  const e = parseScript($('pScript').value).errors;
  $('pErr').textContent = e.length ? e.map((x) => 'Line ' + x.line + ': ' + x.msg.replace(/^Line \d+: /, '')).join('\n') : '';
}
$('pScript').addEventListener('input', showScriptErrors);
$('pScript').addEventListener('change', () => actions.textChanged()); // leaving the field: read the text into steps again (the text itself is never changed)
$('pCancel').addEventListener('click', () => $('propsDlg').close());
$('propsForm').addEventListener('submit', (e: Event) => {
  e.preventDefault();
  const o = selObj(); if (!o) { $('propsDlg').close(); return; }
  const num = (id: string, d: number) => { const v = Math.round(Number($(id).value)); return Number.isFinite(v) ? v : d; };
  mutate(() => {
    o.name = $('pName').value.trim(); if (o.type !== 'image') o.text = $('pText').value;
    o.w = Math.max(MIN_SIZE, Math.min(CARD_W, num('pW', o.w))); o.h = Math.max(MIN_SIZE, Math.min(CARD_H, num('pH', o.h)));
    o.x = Math.max(0, Math.min(CARD_W - o.w, num('pX', o.x))); o.y = Math.max(0, Math.min(CARD_H - o.h, num('pY', o.y)));
    o.visible = $('pVis').checked; o.script = $('pScript').value;
    if (pendingSrc !== null) o.src = pendingSrc;
    const pm = pendingMany; pendingMany = null; // pictures picked together: one undo step covers all of it
    if (pm && pm.mode === 'all') { if (card().objects.includes(o)) addToCard(card(), pm.items, o.id); else { o.src = pm.items[0].src; addToCard(card(), pm.items.slice(1)); } }
    else if (pm) { addCards(S.stack, S.cur, pm.items); S.sel = null; }
  });
  $('propsDlg').close();
  const big: string[] = []; afterBig(big); if (big.length) toast(big.join(' '), 8000);
});

// ---------- backdrop: pick which one this card uses, and which layer you are editing ----------
const choiceHost = { open: openDlg, wire: (d: HTMLDialogElement) => { installDialogShim(document); wireDialog(d); } };
// The Actions area in Props (src/actionsui.ts). The script text stays the saved value; steps only write it.
async function tryScript(src: string, event: ActionEvent): Promise<string> {
  const o = selObj(); if (!o) return 'Nothing to try.';
  const p = parseScript(src);
  if (p.errors.length) return 'The script has a mistake on line ' + p.errors[0].line + '.';
  const real = S.stack; const run: { go: number | null } = { go: null }; const dry: string[] = [];
  const copy: Stack = JSON.parse(snapshot()); S.stack = copy; // the steps run on a copy, so the real stack is never touched
  try {
    const me = allObjs().find((x) => x.id === o.id);
    if (me) await runHandlerAsync(p, event, makeHost(me, run, dry, event === 'mouseUp'), copy.vars);
  } catch (e) { if (e instanceof ScriptError) return 'It stopped: ' + e.message; throw e; }
  finally { S.stack = real; }
  const would = (run.go !== null ? ['go to card "' + copy.cards[run.go].name + '"'] : []).concat(dry.map((x) => x.replace(/^open (.*)$/, 'open $1 (after asking)').replace(/^copy /, 'copy ')));
  return 'Tried it.' + (would.length ? ' It would ' + would.join(', and ') + '.' : '') + ' Nothing was changed.';
}
const actions = makeActionsEditor({
  host: choiceHost, open: openDlg, wire: (d) => { installDialogShim(document); wireDialog(d); },
  cards: () => S.stack.cards.map((c) => c.name),
  objects: () => allObjs().filter((x) => x.id !== S.sel && x.name && x.name.indexOf('"') < 0).map((x) => ({ kind: x.type as ObjKind, name: x.name })),
  counters: () => { const l = Object.keys(S.stack.vars).filter((k) => k !== 'it'); for (const x of S.stack.cards.flatMap((c) => c.objects).concat(S.stack.backgrounds.flatMap((b) => b.objects))) for (const n of scriptCounters(x.script)) if (!l.includes(n)) l.push(n); return l; },
  askName: () => uiDialog({ text: 'Name of the counter (for example Total)', input: '', cancel: true, ok: 'Add' }).then((r) => (r.ok ? r.value : null)),
  tryIt: tryScript,
}, $('pActions'), $('pScript'), showScriptErrors);
type Box = { x: number; y: number; w: number; h: number };
// A small picture of the card on top of a backdrop: the backdrop things are solid, this card's things are outlines.
function layerPreview(back: Box[] | null, front: Box[]): () => Node {
  return () => {
    const v = document.createElementNS(SVG_NS, 'svg'); v.setAttribute('viewBox', '0 0 ' + CARD_W + ' ' + CARD_H); v.setAttribute('class', 'layer-pv'); v.setAttribute('aria-hidden', 'true');
    const add = (list: Box[], cls: string) => { for (const o of list.slice(0, 30)) { const r = document.createElementNS(SVG_NS, 'rect'); r.setAttribute('class', cls); r.setAttribute('x', String(o.x)); r.setAttribute('y', String(o.y)); r.setAttribute('width', String(o.w)); r.setAttribute('height', String(o.h)); r.setAttribute('rx', '12'); v.appendChild(r); } };
    if (back) add(back, 'pv-back');
    add(front, 'pv-front');
    return v;
  };
}
// Two layers in a picture: the card on top, the backdrop behind it.
function bdDiagram(): SVGElement {
  const v = document.createElementNS(SVG_NS, 'svg'); v.setAttribute('viewBox', '0 0 132 84'); v.setAttribute('class', 'bd-diagram'); v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'A card in front of a backdrop');
  const box = (cls: string, x: number, y: number) => { const r = document.createElementNS(SVG_NS, 'rect'); r.setAttribute('class', cls); r.setAttribute('x', String(x)); r.setAttribute('y', String(y)); r.setAttribute('width', '88'); r.setAttribute('height', '52'); r.setAttribute('rx', '8'); v.appendChild(r); };
  const label = (t: string, x: number, y: number) => { const e = document.createElementNS(SVG_NS, 'text'); e.setAttribute('x', String(x)); e.setAttribute('y', String(y)); e.textContent = t; v.appendChild(e); };
  box('bd-back', 4, 28); box('bd-card', 40, 4);
  label('Backdrop', 10, 76); label('Card', 50, 22);
  return v;
}
const PLUS_ICON = 'M12 5v14|M5 12h14';
const COPY_ICON = 'M8 8h12v12H8z|M4 16V4h12';
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);
function layerOptions(): ChoiceOption[] {
  const st = S.stack, mine = card().objects;
  const out: ChoiceOption[] = [{ value: 'solo', label: 'Just this card', hint: 'Only this card. Nothing is shared.', preview: layerPreview(null, mine) }];
  for (const b of sharedLayers(st)) out.push({ value: b.id, label: b.name, hint: 'Used by ' + plural(usersOf(st, b.id).length, 'card', 'cards') + ' (' + plural(b.objects.length, 'thing', 'things') + ' on it)', preview: layerPreview(b.objects, mine) });
  out.push({ value: 'new:empty', label: 'Make a new backdrop', hint: 'Starts empty. Name it, then put things on it.', icon: PLUS_ICON });
  out.push({ value: 'new:copy', label: "Copy this card's backdrop", hint: 'Makes a new backdrop with the same things on it.', icon: COPY_ICON });
  return out;
}
const layerPick: Choice = makeChoice({
  label: 'Backdrop of this card', options: layerOptions(), value: 'solo', host: choiceHost,
  onChange: (v) => {
    if (v.slice(0, 4) === 'new:') {
      const c = card();
      void uiDialog({ text: 'Name of the new backdrop', input: 'Backdrop ' + (sharedLayers(S.stack).length + 1), cancel: true, ok: 'Create' })
        .then((r) => { if (r.ok) mutate(() => { createShared(S.stack, c, r.value, v === 'new:copy'); S.sel = null; }); else refreshLayers(); });
    } else mutate(() => { if (v === 'solo') useCardOnly(S.stack, card()); else useShared(S.stack, card(), v); S.sel = null; S.layer = 'card'; });
  },
});
$('layerPick').appendChild(layerPick.el);
let bdTap: string | null = null; // the faded backdrop thing the user just tapped
const CARD_ICON = 'M6 3h12v18H6z';
const LAYERS_ICON = 'M12 3l9 5-9 5-9-5z|M3 13l9 5 9-5';
const layerBtn = $('layerBtn') as HTMLButtonElement;
function flipLayer(): void { S.layer = S.layer === 'bg' ? 'card' : 'bg'; S.sel = null; bdTap = null; render(); }
layerBtn.addEventListener('click', flipLayer);
$('bdDiagram').appendChild(bdDiagram()); $('bdHelpDiagram').appendChild(bdDiagram());
$('bdInfoBtn').addEventListener('click', () => openDlg($('bdHelpDlg')));
$('bdEditBtn').addEventListener('click', () => { S.layer = 'bg'; S.sel = bdTap && bg().objects.some((o) => o.id === bdTap) ? bdTap : null; bdTap = null; render(); });
function refreshLayers(): void {
  const c = card(), only = isCardOnly(S.stack, c), b = bgFor(S.stack, c), editing = S.mode === 'edit';
  if (only) S.layer = 'card';
  layerPick.setOptions(layerOptions(), only ? 'solo' : b.id);
  const inBd = S.layer === 'bg', name = inBd ? 'Backdrop' : 'Card';
  const tip = only ? 'Editing: Card. This card has no backdrop' : 'Editing: ' + name + '. Tap to edit ' + (inBd ? 'the card' : 'the backdrop');
  layerBtn.dataset.layer = S.layer; layerBtn.disabled = only; layerBtn.title = tip; layerBtn.setAttribute('aria-label', tip);
  layerBtn.textContent = ''; const lt = document.createElement('span'); lt.className = 'layer-name'; lt.textContent = name;
  layerBtn.append(icon(inBd ? LAYERS_ICON : CARD_ICON), lt);
  layerBtn.hidden = !editing;
  const tapped = bdTap ? b.objects.find((o) => o.id === bdTap) : undefined;
  $('bdTip').hidden = !(editing && S.layer === 'card' && !only && tapped); // quiet: only after you tap a faded backdrop thing
  if (tapped) $('bdTipT').textContent = '"' + (tapped.name || tapped.type) + '" is on the backdrop.';
}

// ---------- menu actions ----------
function fillMenu() {
  $('stackName').value = S.stack.name;
  $('delCardBtn').disabled = S.stack.cards.length < 2;
  const edit = S.mode === 'edit';
  for (const id of ['addCardBtn', 'dupCardBtn', 'delCardBtn', 'renCardBtn', 'moveLBtn', 'moveRBtn', 'newBtn']) $(id).disabled = $(id).disabled || !edit;
  $('stackName').disabled = !edit; layerPick.setDisabled(!edit);
  $('renBgBtn').disabled = !edit || isCardOnly(S.stack, card()); $('delBgBtn').disabled = $('renBgBtn').disabled;
}
function fillMenuLive() { for (const b of $('menuDlg').querySelectorAll('button')) b.disabled = false; fillMenu(); }
function openMenu() { fillMenuLive(); openDlg($('menuDlg')); }
const closeMenu = closeAll; // only for actions that leave the screen; tweaks keep the menu open
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const reid = (c: Card): Card => { c.id = uid('c'); c.objects.forEach((o) => { o.id = uid('o'); }); return c; };

function loadStack(stack: Stack, cur = 0): void {
  pushUndo(snapshot()); S.stack = stack; S.cur = cur || 0; S.sel = null; S.edited = true; S.unsaved = false; if (stack.theme) setTheme(stack.theme); persist(); render();
}
// Save a file in whatever way this browser can: download link, then the share sheet with a File, then a link in the page to long-press.
function saveFile(name: string, text: string, type: string): void {
  let file: File | null = null;
  try { file = new File([text], name, { type }); } catch (e) { file = null; }
  const route = chooseExportRoute(detectExportEnv(window, file));
  if (route === 'share' && file) {
    navigator.share({ files: [file], title: S.stack.name }).catch((e: Error) => { if (e && e.name !== 'AbortError') showSaveLink(name, text, type); });
    return;
  }
  if (route === 'download') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return;
  }
  showSaveLink(name, text, type);
}
function showSaveLink(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  void uiDialog({ text: 'Your file "' + name + '" is ready.', link: { href: url, name, label: 'Open ' + name, hint: 'This browser cannot save files by itself. Long-press the button above and choose "Download link" or "Save link", or open it and use the browser\'s Share or Save option.' } })
    .then(() => { setTimeout(() => URL.revokeObjectURL(url), 1000); });
}
const slug = () => (S.stack.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stack');
function exportHtml() {
  S.stack.theme = { ...theme };
  const m = /<script[^>]*id="stack-data"[^>]*>/.exec(PRISTINE) as RegExpExecArray;
  const end = PRISTINE.indexOf('<' + '/script>', m.index);
  return PRISTINE.slice(0, m.index + m[0].length) + jsonForHtml(S.stack) + PRISTINE.slice(end);
}

$('modeBtn').addEventListener('click', () => { S.mode = S.mode === 'edit' ? 'play' : 'edit'; S.sel = null; render(); });
$('menuBtn').addEventListener('click', openMenu);
$('prevBtn').addEventListener('click', () => nav(-1));
$('nextBtn').addEventListener('click', () => nav(1));
$('undoBtn').addEventListener('click', undo);
$('redoBtn').addEventListener('click', redo);
$('propsBtn').addEventListener('click', openProps);
$('delBtn').addEventListener('click', deleteSel);
document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => addObject((b as HTMLElement).dataset.add as ObjectType)));

$('stackName').addEventListener('change', () => mutate(() => { S.stack.name = $('stackName').value.trim() || 'Untitled Stack'; }));
$('addCardBtn').addEventListener('click', () => { mutate(() => { const c = { id: uid('c'), name: 'Card ' + (S.stack.cards.length + 1), bg: card().bg, objects: [] }; S.stack.cards.splice(S.cur + 1, 0, c); S.cur++; S.sel = null; }); });
$('dupCardBtn').addEventListener('click', () => { mutate(() => { const c = reid(clone(card())); c.name = card().name + ' copy'; S.stack.cards.splice(S.cur + 1, 0, c); S.cur++; S.sel = null; }); });
$('delCardBtn').addEventListener('click', () => { if (S.stack.cards.length < 2) return; mutate(() => { S.stack.cards.splice(S.cur, 1); S.cur = Math.min(S.cur, S.stack.cards.length - 1); S.sel = null; }); toast('Card deleted. Undo is in the tool bar.'); });
$('renCardBtn').addEventListener('click', () => { void uiDialog({ text: 'Card name', input: card().name, cancel: true }).then((r) => { if (r.ok) { mutate(() => { card().name = r.value.trim(); }); } }); });
$('moveLBtn').addEventListener('click', () => { if (S.cur > 0) { mutate(() => { const [c] = S.stack.cards.splice(S.cur, 1); S.stack.cards.splice(--S.cur, 0, c); }); } });
$('moveRBtn').addEventListener('click', () => { if (S.cur < S.stack.cards.length - 1) { mutate(() => { const [c] = S.stack.cards.splice(S.cur, 1); S.stack.cards.splice(++S.cur, 0, c); }); } });
$('renBgBtn').addEventListener('click', () => { const b = bg(); void uiDialog({ text: 'Name of this backdrop', input: b.name, cancel: true }).then((r) => { if (r.ok) mutate(() => renameShared(S.stack, b.id, r.value)); }); });
$('delBgBtn').addEventListener('click', () => {
  const b = bg(); if (b.solo) return;
  const users = usersOf(S.stack, b.id).length, other = sharedLayers(S.stack).find((x) => x !== b);
  const where = other ? 'They will move to "' + other.name + '".' : 'They will become "Just this card".';
  void uiDialog({ text: 'Delete the backdrop "' + b.name + '"? It has ' + b.objects.length + (b.objects.length === 1 ? ' thing' : ' things') + ' on it and ' + users + (users === 1 ? ' card uses' : ' cards use') + ' it. ' + where + ' You can undo this.', cancel: true, ok: 'Delete' })
    .then((r) => { if (r.ok) { mutate(() => { deleteShared(S.stack, b.id); S.layer = 'card'; S.sel = null; }); toast('Backdrop deleted. Undo is in the tool bar.'); } });
});
$('newBtn').addEventListener('click', () => { void uiDialog({ text: 'Start a new empty stack? You can undo this.', cancel: true, ok: 'Start new' }).then((r) => { if (r.ok) { closeMenu(); loadStack(newStack('My Stack')); } }); });
$('exportBtn').addEventListener('click', () => { S.unsaved = false; closeMenu(); saveFile(slug() + '.html', exportHtml(), 'text/html'); toast('Exporting ' + slug() + '.html. Send that one file to a friend.'); });
$('exportJsonBtn').addEventListener('click', () => { S.stack.theme = { ...theme }; S.unsaved = false; closeMenu(); saveFile(slug() + '.stack.json', JSON.stringify(S.stack, null, 1), 'application/json'); toast('Exporting ' + slug() + '.stack.json'); });
$('importBtn').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', () => {
  const f = $('importFile').files[0]; if (!f) return;
  readText(f).then((t: string) => { loadStack(parseStack(t)); closeMenu(); toast('Imported "' + S.stack.name + '"'); }).catch((e: Error) => toast(e.message)).finally(() => { $('importFile').value = ''; });
});
(function shareSetup() {
  try { if (navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.html', { type: 'text/html' })] })) $('shareBtn').hidden = false; } catch (e) { /* no share */ }
  $('shareBtn').addEventListener('click', () => {
    const file = new File([exportHtml()], slug() + '.html', { type: 'text/html' });
    navigator.share({ files: [file], title: S.stack.name }).catch(() => { /* cancelled */ });
  });
})();
// ---------- sample picker ----------
function samplePreview(st: Stack): SVGElement {
  const s = document.createElementNS(SVG_NS, 'svg'); s.setAttribute('viewBox', '0 0 360 400'); s.setAttribute('class', 'sample-pv'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('preserveAspectRatio', 'xMidYMin meet');
  const c = st.cards[0]; const layer = st.backgrounds.find((b) => b.id === c.bg) || st.backgrounds[0];
  for (const o of layer.objects.concat(c.objects)) {
    if (!o.visible) continue;
    const r = document.createElementNS(SVG_NS, 'rect');
    const thin = o.type === 'text'; const hh = thin ? Math.min(o.h, 14) : o.h;
    r.setAttribute('x', String(o.x)); r.setAttribute('y', String(o.y + (thin ? 4 : 0))); r.setAttribute('width', String(thin ? o.w * 0.8 : o.w)); r.setAttribute('height', String(hh)); r.setAttribute('rx', thin ? '4' : '8');
    r.setAttribute('class', { button: 'pv-b', field: 'pv-f', text: 'pv-t', image: 'pv-i' }[o.type]);
    s.appendChild(r);
  }
  return s;
}
function openSample(name: string, make: () => Stack): void {
  const go = () => { closeAll(); loadStack(make()); };
  if (!S.unsaved) { go(); return; }
  void uiDialog({ text: 'Open "' + name + '"? The stack you have now has changes you have not exported. You can undo this.', cancel: true, ok: 'Open sample' }).then((r) => { if (r.ok) go(); });
}
function buildSamplePicker(): void {
  const add = (grid: HTMLElement, set: Record<string, () => Stack>, info: Record<string, string>, app = false): void => {
    for (const name of Object.keys(set)) {
      const st = set[name]();
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sample-card'; b.dataset.sample = name; if (app) b.dataset.app = 'yes';
      const n = st.cards.length;
      b.append(samplePreview(st), span('', name), Object.assign(document.createElement('small'), { textContent: info[name] || '' }), span('count', n + (n === 1 ? ' card' : ' cards')));
      b.addEventListener('click', () => openSample(name, set[name]));
      grid.appendChild(b);
    }
  };
  add($('sampleGrid'), SAMPLES, SAMPLE_INFO);
  add($('starterGrid'), STARTERS, STARTER_INFO);
  add($('appGrid'), Object.fromEntries(APPS.map((a) => [a.name, a.make])), Object.fromEntries(APPS.map((a) => [a.name, a.info])), true);
  $('sampleBtn').addEventListener('click', () => openDlg($('sampleDlg')));
}

// ---------- card background gallery ----------
let backFit: BackFit = 'cover';
const backTiles: { b: HTMLElement; on: (x?: Back) => boolean }[] = [];
// Picks the text color and veil that keep the card readable over a picture (16x16 sample of the picture).
function backFromPicture(src: string, fit: BackFit): Promise<Back> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 16; const g = cv.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings);
      let px: string[] = [];
      if (g) { g.drawImage(img, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; for (let i = 0; i < d.length; i += 4) px.push('#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')); }
      const r = readableOverPicture(px);
      resolve({ t: 'image', src, fit, ink: r.ink, veil: r.veil });
    };
    img.onerror = () => resolve({ t: 'image', src, fit, ink: INK_DARK, veil: 0.9 });
    img.src = src;
  });
}
async function manyForBack(files: File[]): Promise<void> {
  const { items, notes } = await readMany(files);
  if (!items.length) { toast(notes.join(' ') || 'No pictures to add.', 8000); return; }
  const mode = items.length > 1 ? await askChoice('Several pictures', 'You chose ' + items.length + ' pictures. A card has one background. What should I do?', [
    { value: 'first', label: 'Use the first', hint: 'The first picture becomes the background of this card.', icon: PICTURE_ICON },
    { value: 'each', label: 'Make a card for each (' + items.length + ' new cards)', hint: 'Each new card has its own picture as the background.', icon: CARDS_ICON },
  ]) : 'first';
  if (!mode) { toast('Nothing changed.'); return; }
  if (mode === 'first') { setBack(await backFromPicture(items[0].src, backFit)); toast(notes.join(' ') || 'Background set.', notes.length ? 8000 : 2500); return; }
  const withBack = await Promise.all(items.map(async (it) => ({ ...it, back: await backFromPicture(it.src, backFit) })));
  mutate(() => { addCards(S.stack, S.cur, withBack, true); });
  refreshBack(); afterBig(notes); toast(('Made ' + withBack.length + ' new cards after this one. ' + notes.join(' ')).trim(), 8000);
}
const backPicker = makePicker((src) => { void backFromPicture(src, backFit).then((b) => setBack(b)); },
  () => { if (card().back && card().back?.t === 'image') setBack(undefined); }, (fs) => { void manyForBack(fs); });
function setBack(b: Back | undefined): void { mutate(() => { if (b) card().back = b; else delete card().back; }); refreshBack(); }
function refreshBack(): void {
  const cur = card().back;
  for (const t of backTiles) t.b.setAttribute('aria-pressed', String(t.on(cur)));
  backPicker.set(cur && cur.t === 'image' ? cur.src : '');
  if (cur && cur.t === 'image') backFit = cur.fit; else if (cur && cur.t === 'color') $('backColor').value = cur.color;
  document.querySelectorAll('#backFit .btn').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.fit === backFit)));
}
function buildBackGallery(): void {
  const body = $('backBody');
  const tile = (name: string, paint: (sw: HTMLElement) => void, on: (x?: Back) => boolean, pick: () => void, id: string): HTMLElement => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'back-tile'; b.dataset.back = id;
    const sw = span('back-swatch'); paint(sw); b.append(sw, span('', name)); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', pick); backTiles.push({ b, on }); return b;
  };
  const group = (title: string, grid?: HTMLElement) => { const h = document.createElement('h3'); h.textContent = title; body.appendChild(h); const g = grid || Object.assign(document.createElement('div'), { className: 'back-grid' }); body.appendChild(g); return g; };
  const paintPreset = (sw: HTMLElement, id: string) => { const st = (presetById(id) as NonNullable<ReturnType<typeof presetById>>).style; sw.style.backgroundColor = st.color; if (st.image) { sw.style.backgroundImage = st.image; if (st.size) sw.style.backgroundSize = st.size; } };
  const basics = group('Basics');
  basics.appendChild(tile('None', (sw) => { sw.style.backgroundImage = 'linear-gradient(135deg, transparent 46%, currentColor 46% 54%, transparent 54%)'; }, (x) => !x, () => setBack(undefined), 'none'));
  const mk = (grp: string, host: HTMLElement) => { for (const p of PRESETS.filter((q) => q.group === grp)) host.appendChild(tile(p.name, (sw) => paintPreset(sw, p.id), (x) => !!x && x.t === 'preset' && x.id === p.id, () => setBack({ t: 'preset', id: p.id }), p.id)); };
  mk('color', basics);
  const custom = document.createElement('label'); custom.className = 'back-tile';
  const csw = span('back-swatch'); csw.style.backgroundImage = 'linear-gradient(90deg, #e8478b, #f2b705, #2fc7a0, #0f6fb5)';
  const ci = document.createElement('input'); ci.type = 'color'; ci.id = 'backColor'; ci.value = '#cfe8ff'; ci.className = 'sr';
  ci.addEventListener('input', () => setBack({ t: 'color', color: ci.value }));
  custom.append(csw, span('', 'Your color'), ci); basics.appendChild(custom);
  mk('gradient', group('Soft gradients')); mk('pattern', group('Patterns')); mk('texture', group('Textures'));
  const h = document.createElement('h3'); h.textContent = 'My picture'; body.append(h, backPicker.el);
  const fit = document.createElement('div'); fit.className = 'seg'; fit.id = 'backFit'; fit.setAttribute('role', 'group'); fit.setAttribute('aria-label', 'How the picture fits');
  for (const [k, label] of [['cover', 'Fill'], ['contain', 'Fit inside'], ['tile', 'Repeat']] as const) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.fit = k; b.textContent = label; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { backFit = k; const cur = card().back; if (cur && cur.t === 'image') setBack({ ...cur, fit: k }); else refreshBack(); });
    fit.appendChild(b);
  }
  body.appendChild(fit);
  $('backBtn').addEventListener('click', () => { refreshBack(); openDlg($('backDlg')); });
  $('backAll').addEventListener('click', () => { const b = card().back; mutate(() => { for (const c of S.stack.cards) { if (b) c.back = clone(b); else delete c.back; } }); toast('Used on all ' + S.stack.cards.length + ' cards.'); });
}

// ---------- help ----------
function buildHelp(): void {
  for (const st of HELP_STEPS) {
    const li = document.createElement('li'); const box = document.createElement('div');
    const b = document.createElement('b'); b.textContent = st.title + '. ';
    box.append(b, document.createTextNode(st.text));
    if (st.code) { const c = document.createElement('code'); c.textContent = st.code; box.appendChild(c); }
    li.append(icon(st.icon), box); $('helpList').appendChild(li);
  }
  const open = () => { $('helpChip').hidden = true; openDlg($('helpDlg')); };
  $('helpBtn').addEventListener('click', open); $('helpMenuBtn').addEventListener('click', open); $('helpChipGo').addEventListener('click', open);
  $('helpChipX').addEventListener('click', () => { $('helpChip').hidden = true; });
  if (!lsGet(LS_HELP)) { lsSet(LS_HELP, '1'); $('helpChip').hidden = false; setTimeout(() => { $('helpChip').hidden = true; }, 15000); } // a small hint, shown once, never blocking
}

// ---------- looks and colors ----------
let theme: Theme = { look: DEFAULT_LOOK };
const root = document.documentElement;
const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
function schemeFor(look: string): 'light' | 'dark' {
  if (lookById(look).dark) return 'dark';
  const m = root.dataset.theme;
  return m === 'light' || m === 'dark' ? m : darkQuery && darkQuery.matches ? 'dark' : 'light';
}
function paint(el: HTMLElement, t: Theme): void {
  el.dataset.look = t.look; el.dataset.scheme = schemeFor(t.look);
  if (t.accent) {
    const n = parseInt(t.accent.slice(1), 16);
    el.style.setProperty('--accent', t.accent); el.style.setProperty('--on-accent', onAccent(t.accent));
    el.style.setProperty('--accent-rgb', ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255)); // for the rgba() fallback of color-mix()
  } else { el.style.removeProperty('--accent'); el.style.removeProperty('--on-accent'); el.style.removeProperty('--accent-rgb'); }
  // Green Screen: all text follows the accent (lightened until it reads on black)
  const ph = ['--ink', '--ink-soft', '--edge', '--bar-ink', '--focus'];
  if (t.look === 'terminal' && t.accent) { const c = phosphor(t.accent); el.style.setProperty('--ink', c.ink); el.style.setProperty('--ink-soft', c.soft); el.style.setProperty('--edge', c.ink); el.style.setProperty('--bar-ink', c.ink); }
  else for (const k of ph) if (k !== '--focus') el.style.removeProperty(k);
  // Neon Command: the glowing edge follows the accent too
  const ne = ['--edge', '--shade', '--edge-rgb', '--shade-rgb'];
  if (t.look === 'neon' && t.accent) { const n = parseInt(t.accent.slice(1), 16); const rgb = ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255); el.style.setProperty('--edge', t.accent); el.style.setProperty('--shade', t.accent); el.style.setProperty('--edge-rgb', rgb); el.style.setProperty('--shade-rgb', rgb); }
  else if (t.look !== 'terminal') for (const k of ne) el.style.removeProperty(k);
}
function setTheme(t: Theme): void {
  theme = cleanTheme(t) || { look: DEFAULT_LOOK };
  paint(root, theme);
  document.querySelectorAll('.look-tile').forEach((b) => {
    const id = (b as HTMLElement).dataset.lookId as string;
    paint(b.querySelector('.pv-page') as HTMLElement, { look: id, accent: theme.accent });
    b.setAttribute('aria-pressed', String(id === theme.look));
  });
  document.querySelectorAll('.swatch').forEach((b) => {
    const on = (b as HTMLElement).dataset.hex === theme.accent;
    b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '\u2713' : '';
  });
  if (theme.accent) $('customColor').value = theme.accent;
  refreshMode();
}
function chooseTheme(t: Theme): void {
  setTheme(t); lsSet(LS_LOOK, JSON.stringify(theme));
  S.stack.theme = { ...theme }; S.edited = true; S.unsaved = true; persist();
}
function span(cls: string, text?: string): HTMLElement { const e = document.createElement('span'); e.className = cls; if (text) e.textContent = text; return e; }
function buildLookSheet(): void {
  for (const l of LOOKS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'look-tile'; b.dataset.lookId = l.id;
    const pv = span('pv-page'); pv.setAttribute('aria-hidden', 'true'); const card = span('pv-card');
    card.append(span('pv-btn'), span('pv-btn pri'), span('pv-field'));
    pv.append(span('pv-bar', 'Aa'), card);
    const name = span('', l.name); const about = document.createElement('small'); about.textContent = l.about;
    b.append(pv, name, about);
    // no aria-label: the visible name and hint are the accessible name (axe label-content-name-mismatch)
    b.addEventListener('click', () => chooseTheme({ look: l.id, accent: theme.accent }));
    $('lookGrid').appendChild(b);
  }
  for (const c of SWATCHES) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.dataset.hex = c.hex;
    b.style.background = c.hex; b.style.color = onAccent(c.hex); b.setAttribute('aria-label', c.name); b.title = c.name;
    b.addEventListener('click', () => chooseTheme({ look: theme.look, accent: c.hex }));
    $('swatches').appendChild(b);
  }
  $('customColor').addEventListener('input', () => chooseTheme({ look: theme.look, accent: $('customColor').value }));
  $('resetColor').addEventListener('click', () => chooseTheme({ look: theme.look }));
  $('lookBtn').addEventListener('click', () => openDlg($('lookDlg')));
  document.querySelectorAll('#modeSeg .btn').forEach((b) => b.addEventListener('click', () => { const m = (b as HTMLElement).dataset.mode as string; lsSet(LS_THEME, m); applyMode(m); }));
  if (darkQuery) {
    const again = () => setTheme(theme);
    if (typeof darkQuery.addEventListener === 'function') darkQuery.addEventListener('change', again); else if (typeof darkQuery.addListener === 'function') darkQuery.addListener(again); // Safari 13/14
  }
}
function applyMode(t: string | null): void {
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
  setTheme(theme);
}
// Light / Dark / Auto buttons: always-dark looks disable them and say why.
function refreshMode(): void {
  const m = root.dataset.theme || 'auto'; const fixed = !!lookById(theme.look).dark;
  document.querySelectorAll('#modeSeg .btn').forEach((b) => { const x = b as HTMLButtonElement; x.disabled = fixed; x.setAttribute('aria-pressed', String(!fixed && x.dataset.mode === m)); });
  $('modeNote').hidden = !fixed;
}

// ---------- boot ----------
(function boot() {
  const missing = missingFeatures(window);
  if (missing.length) { $('unsupportedList').textContent = missing.join(', '); $('unsupported').hidden = false; return; }
  installDialogShim(document); installDialogs();
  if (!supportsFlexGap(document)) root.classList.add('no-flex-gap');
  setViewportUnit(window);
  window.addEventListener('resize', () => { setViewportUnit(window); paintCounter(); }); window.addEventListener('orientationchange', () => setViewportUnit(window));
  if (!store.persistent) toast('Saving is off in this browser (private mode or blocked storage). Your work stays only until you close the page. Use Menu > Export to keep it.', 9000);
  buildLookSheet(); buildSamplePicker(); buildBackGallery(); buildHelp();
  try { theme = cleanTheme(JSON.parse(lsGet(LS_LOOK) || 'null')) || theme; } catch (e) { /* bad saved look: keep default */ }
  applyMode(lsGet(LS_THEME) || 'auto');
  let stack = null, cur = 0;
  try {
    const emb = JSON.parse($('stack-data').textContent);
    if (emb) { stack = normalizeStack(emb); S.embedded = true; }
    else { const saved = JSON.parse(lsGet(LS_KEY) || 'null'); if (saved && saved.stack) { stack = normalizeStack(saved.stack); cur = saved.cur || 0; } }
  } catch (e) { stack = null; }
  S.stack = stack || SAMPLES.Flashcards();
  S.unsaved = !!stack && !S.embedded && !Object.values(SAMPLES).concat(Object.values(STARTERS), APPS.map((a) => a.make)).some((mk) => JSON.stringify(mk()) === JSON.stringify(stack)); // saved work that is not a pristine sample
  if (S.stack.theme) setTheme(S.stack.theme); // a theme saved in the stack wins on open
  S.cur = Math.max(0, Math.min(cur, S.stack.cards.length - 1));
  render();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe($('wrap')); else window.addEventListener('resize', fit);
  for (const o of allObjs()) if (o.script) void fire(o, 'openCard', true);
  (window as unknown as { __psReady: boolean }).__psReady = true;
})();
