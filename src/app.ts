// PocketStack app: player + editor. Runs fully offline, no network calls.
import { CARD_W, CARD_H, jsonForHtml, newObject, newStack, normalizeStack, parseStack, uid, type Card, type ObjectType, type Stack, type StackObject } from './format';
import { SAMPLES } from './samples';
import { DEFAULT_LOOK, LOOKS, SWATCHES, cleanTheme, lookById, onAccent, phosphor, type Theme } from './themes';
import { ScriptError, parseScript, runHandlerAsync, type Host, type HostRef, type Parsed } from './script';
import { chooseExportRoute, createStore, detectExportEnv, installDialogShim, missingFeatures, readText, setViewportUnit, supportsFlexGap } from './compat';

const PRISTINE = '<!DOCTYPE html>\n' + document.documentElement.outerHTML; // template for "Export HTML"
const LS_KEY = 'pocketstack.v1';
const LS_THEME = 'pocketstack.theme';
const LS_LOOK = 'pocketstack.look';
// The template (pocketstack.html) guarantees every id used below exists; elements are typed loosely on purpose.
const $ = (id: string): any => document.getElementById(id);
const MIN_SIZE = 44;

interface State {
  stack: Stack; cur: number; mode: 'play' | 'edit'; layer: 'card' | 'bg'; sel: string | null;
  undo: string[]; redo: string[]; scale: number; embedded: boolean;
  edited: boolean;
}
const S: State = { stack: newStack(), cur: 0, mode: 'play', layer: 'card', sel: null, undo: [], redo: [], scale: 1, embedded: false, edited: false };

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
    d.showModal();
    (o.input !== undefined ? inp : $('msgOk')).focus();
  });
  const p = dlgQueue.then(show); dlgQueue = p; // one dialog at a time
  return p;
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
function mutate(fn: () => void): void { pushUndo(snapshot()); fn(); S.edited = true; persist(); render(); }
function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); S.stack = JSON.parse(S.undo.pop() as string); afterHistory(); }
function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); S.stack = JSON.parse(S.redo.pop() as string); afterHistory(); }
function afterHistory() { S.cur = Math.min(S.cur, S.stack.cards.length - 1); if (!findById(S.sel)) S.sel = null; S.edited = true; if (S.stack.theme) setTheme(S.stack.theme); persist(); render(); }

// ---------- rendering ----------
function fit() {
  const w = $('wrap'); const aw = w.clientWidth - 22, ah = w.clientHeight - 22;
  S.scale = Math.max(0.3, Math.min(aw / CARD_W, ah / CARD_H, 1.8));
  $('box').style.width = CARD_W * S.scale + 'px';
  $('box').style.height = CARD_H * S.scale + 'px';
  $('stage').style.setProperty('--s', S.scale);
}

function makeControl(o: StackObject, editing: boolean): HTMLElement {
  let c: any; // one of several element kinds, narrowed by o.type
  if (o.type === 'button') { c = document.createElement('button'); c.type = 'button'; c.className = 'o-button'; c.textContent = o.text; }
  else if (o.type === 'field') {
    c = document.createElement(o.h > 70 ? 'textarea' : 'input'); if (c.tagName === 'INPUT') c.type = 'text';
    c.className = 'o-field'; c.value = o.text; c.setAttribute('aria-label', o.name || 'Field'); c.autocomplete = 'off';
    if (!editing) c.addEventListener('input', () => { o.text = c.value; S.edited = true; persist(); });
  } else if (o.type === 'text') { c = document.createElement('div'); c.className = 'o-text'; c.textContent = o.text; }
  else if (o.src) { c = document.createElement('img'); c.className = 'o-image'; c.src = o.src; c.alt = o.name || 'Image'; c.draggable = false; }
  else { c = document.createElement('div'); c.className = 'o-image-empty'; c.textContent = editing ? 'Image: open Props to pick a picture' : ''; }
  if (editing) { c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); }
  return c;
}

function makeObj(o: StackObject, interactive: boolean, dim: boolean): HTMLElement {
  const w = document.createElement('div');
  w.className = 'obj' + (dim ? ' dim' : '') + (S.mode === 'edit' && !o.visible ? ' hidden-obj' : '') + (S.sel === o.id ? ' sel' : '');
  w.dataset.id = o.id;
  Object.assign(w.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
  const editing = S.mode === 'edit';
  w.appendChild(makeControl(o, editing));
  if (editing && interactive) {
    w.setAttribute('role', 'button'); w.tabIndex = 0; w.setAttribute('aria-label', 'Select ' + o.type + ' ' + (o.name || ''));
    bindDrag(w, o);
    if (S.sel === o.id) { const h = document.createElement('div'); h.className = 'handle'; bindResize(h, o, w); w.appendChild(h); }
  } else if (!editing && o.type === 'button') {
    w.firstChild?.addEventListener('click', () => void fire(o, 'mouseUp'));
  }
  return w;
}

function render() {
  const st = $('stage'); const editing = S.mode === 'edit';
  st.className = 'stage' + (editing ? ' edit' : '');
  st.textContent = '';
  const cardActive = !editing || S.layer === 'card';
  for (const o of bg().objects) if (editing || o.visible) st.appendChild(makeObj(o, editing && S.layer === 'bg', editing && cardActive));
  for (const o of card().objects) if (editing || o.visible) st.appendChild(makeObj(o, editing && S.layer === 'card', editing && !cardActive));
  st.setAttribute('aria-label', 'Card ' + (S.cur + 1) + ' of ' + S.stack.cards.length + (card().name ? ', ' + card().name : ''));
  $('title').textContent = S.stack.name;
  document.title = S.stack.name + ' - PocketStack';
  $('counter').textContent = (S.cur + 1) + ' / ' + S.stack.cards.length;
  $('modeBtn').textContent = editing ? 'Play' : 'Edit';
  $('modeBtn').setAttribute('aria-pressed', String(editing));
  $('tools').hidden = !editing;
  $('layerBtn').hidden = !editing;
  $('layerBtn').textContent = S.layer === 'bg' ? 'Layer: background' : 'Layer: card';
  $('layerBtn').setAttribute('aria-pressed', String(S.layer === 'bg'));
  $('propsBtn').disabled = $('delBtn').disabled = !selObj();
  $('undoBtn').disabled = !S.undo.length; $('redoBtn').disabled = !S.redo.length;
  fit();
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

function makeHost(me: StackObject, run: { go: number | null }): Host {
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
  };
}

const MAX_CHAIN = 8; // a script that goes to a card whose script goes back, forever, stops here
async function fire(o: StackObject, name: string, quiet?: boolean, chain = 0): Promise<void> {
  if (!o.script || chain > MAX_CHAIN) return;
  const p = parsed(o.script);
  if (p.errors.length) { if (!quiet) toast(o.name + ': ' + p.errors[0].msg + (p.errors[0].msg.startsWith('Line') ? '' : ' (line ' + p.errors[0].line + ')')); return; }
  if (!p.handlers[name.toLowerCase()]) return;
  const run: { go: number | null } = { go: null };
  try { await runHandlerAsync(p, name, makeHost(o, run), S.stack.vars); }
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
  if ((e.target as Element | null)?.closest('input,textarea,select,dialog')) return;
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

let pendingSrc: string | null = null;
function openProps() {
  const o = selObj(); if (!o) return;
  pendingSrc = null;
  $('propsH').textContent = o.type + ' properties';
  $('pName').value = o.name; $('pText').value = o.text;
  $('pTextL').hidden = o.type === 'image'; $('pImgL').hidden = o.type !== 'image'; $('pImg').value = '';
  $('pX').value = o.x; $('pY').value = o.y; $('pW').value = o.w; $('pH').value = o.h;
  $('pVis').checked = o.visible; $('pScript').value = o.script; showScriptErrors();
  $('propsDlg').showModal();
}
function showScriptErrors() {
  const e = parseScript($('pScript').value).errors;
  $('pErr').textContent = e.length ? e.map((x) => 'Line ' + x.line + ': ' + x.msg.replace(/^Line \d+: /, '')).join('\n') : '';
}
$('pScript').addEventListener('input', showScriptErrors);
$('pCancel').addEventListener('click', () => $('propsDlg').close());
$('pImg').addEventListener('change', () => {
  const f = $('pImg').files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 800 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
      pendingSrc = cv.toDataURL(f.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82);
      toast('Picture ready. Tap Done.');
    };
    img.onerror = () => toast('That file is not a picture I can read.');
    img.src = String(r.result);
  };
  r.readAsDataURL(f);
});
$('propsForm').addEventListener('submit', (e: Event) => {
  e.preventDefault();
  const o = selObj(); if (!o) { $('propsDlg').close(); return; }
  const num = (id: string, d: number) => { const v = Math.round(Number($(id).value)); return Number.isFinite(v) ? v : d; };
  mutate(() => {
    o.name = $('pName').value.trim(); if (o.type !== 'image') o.text = $('pText').value;
    o.w = Math.max(MIN_SIZE, Math.min(CARD_W, num('pW', o.w))); o.h = Math.max(MIN_SIZE, Math.min(CARD_H, num('pH', o.h)));
    o.x = Math.max(0, Math.min(CARD_W - o.w, num('pX', o.x))); o.y = Math.max(0, Math.min(CARD_H - o.h, num('pY', o.y)));
    o.visible = $('pVis').checked; o.script = $('pScript').value;
    if (pendingSrc) o.src = pendingSrc;
  });
  $('propsDlg').close();
});

// ---------- menu actions ----------
function fillMenu() {
  $('stackName').value = S.stack.name;
  $('bgSel').textContent = '';
  S.stack.backgrounds.forEach((b) => { const op = document.createElement('option'); op.value = b.id; op.textContent = b.name; op.selected = b.id === card().bg; $('bgSel').appendChild(op); });
  $('delCardBtn').disabled = S.stack.cards.length < 2;
  const edit = S.mode === 'edit';
  for (const id of ['addCardBtn', 'dupCardBtn', 'delCardBtn', 'renCardBtn', 'moveLBtn', 'moveRBtn', 'addBgBtn', 'renBgBtn', 'newBtn']) $(id).disabled = $(id).disabled || !edit;
  $('bgSel').disabled = !edit; $('stackName').disabled = !edit;
}
function openMenu() {
  for (const b of $('menuDlg').querySelectorAll('button')) b.disabled = false;
  fillMenu(); $('menuDlg').showModal();
}
const closeMenu = () => $('menuDlg').close();
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const reid = (c: Card): Card => { c.id = uid('c'); c.objects.forEach((o) => { o.id = uid('o'); }); return c; };

function loadStack(stack: Stack, cur = 0): void {
  pushUndo(snapshot()); S.stack = stack; S.cur = cur || 0; S.sel = null; S.edited = true; if (stack.theme) setTheme(stack.theme); persist(); render();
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
$('layerBtn').addEventListener('click', () => { S.layer = S.layer === 'bg' ? 'card' : 'bg'; S.sel = null; render(); });
$('undoBtn').addEventListener('click', undo);
$('redoBtn').addEventListener('click', redo);
$('propsBtn').addEventListener('click', openProps);
$('delBtn').addEventListener('click', deleteSel);
document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => addObject((b as HTMLElement).dataset.add as ObjectType)));

$('stackName').addEventListener('change', () => mutate(() => { S.stack.name = $('stackName').value.trim() || 'Untitled Stack'; }));
$('addCardBtn').addEventListener('click', () => { closeMenu(); mutate(() => { const c = { id: uid('c'), name: 'Card ' + (S.stack.cards.length + 1), bg: card().bg, objects: [] }; S.stack.cards.splice(S.cur + 1, 0, c); S.cur++; S.sel = null; }); });
$('dupCardBtn').addEventListener('click', () => { closeMenu(); mutate(() => { const c = reid(clone(card())); c.name = card().name + ' copy'; S.stack.cards.splice(S.cur + 1, 0, c); S.cur++; S.sel = null; }); });
$('delCardBtn').addEventListener('click', () => { if (S.stack.cards.length < 2) return; closeMenu(); mutate(() => { S.stack.cards.splice(S.cur, 1); S.cur = Math.min(S.cur, S.stack.cards.length - 1); S.sel = null; }); toast('Card deleted. Undo is in the tool bar.'); });
$('renCardBtn').addEventListener('click', () => { void uiDialog({ text: 'Card name', input: card().name, cancel: true }).then((r) => { if (r.ok) { closeMenu(); mutate(() => { card().name = r.value.trim(); }); } }); });
$('moveLBtn').addEventListener('click', () => { if (S.cur > 0) { closeMenu(); mutate(() => { const [c] = S.stack.cards.splice(S.cur, 1); S.stack.cards.splice(--S.cur, 0, c); }); } });
$('moveRBtn').addEventListener('click', () => { if (S.cur < S.stack.cards.length - 1) { closeMenu(); mutate(() => { const [c] = S.stack.cards.splice(S.cur, 1); S.stack.cards.splice(++S.cur, 0, c); }); } });
$('bgSel').addEventListener('change', () => { closeMenu(); mutate(() => { card().bg = $('bgSel').value; S.sel = null; }); });
$('addBgBtn').addEventListener('click', () => { closeMenu(); mutate(() => { const b = { id: uid('b'), name: 'Background ' + (S.stack.backgrounds.length + 1), objects: [] }; S.stack.backgrounds.push(b); card().bg = b.id; S.sel = null; }); });
$('renBgBtn').addEventListener('click', () => { void uiDialog({ text: 'Background name', input: bg().name, cancel: true }).then((r) => { if (r.ok) { closeMenu(); mutate(() => { bg().name = r.value.trim() || 'Background'; }); } }); });
$('newBtn').addEventListener('click', () => { void uiDialog({ text: 'Start a new empty stack? You can undo this.', cancel: true, ok: 'Start new' }).then((r) => { if (r.ok) { closeMenu(); loadStack(newStack('My Stack')); } }); });
$('exportBtn').addEventListener('click', () => { closeMenu(); saveFile(slug() + '.html', exportHtml(), 'text/html'); toast('Exporting ' + slug() + '.html. Send that one file to a friend.'); });
$('exportJsonBtn').addEventListener('click', () => { S.stack.theme = { ...theme }; closeMenu(); saveFile(slug() + '.stack.json', JSON.stringify(S.stack, null, 1), 'application/json'); toast('Exporting ' + slug() + '.stack.json'); });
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
for (const name of Object.keys(SAMPLES)) { const op = document.createElement('option'); op.textContent = name; $('sampleSel').appendChild(op); }
$('sampleSel').insertBefore(Object.assign(document.createElement('option'), { textContent: 'Choose...', value: '' }), $('sampleSel').firstChild);
$('sampleSel').value = '';
$('sampleSel').addEventListener('change', () => { const mk = SAMPLES[$('sampleSel').value]; if (mk) { closeMenu(); loadStack(mk()); } $('sampleSel').value = ''; });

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
}
function chooseTheme(t: Theme): void {
  setTheme(t); lsSet(LS_LOOK, JSON.stringify(theme));
  S.stack.theme = { ...theme }; S.edited = true; persist();
}
function span(cls: string, text?: string): HTMLElement { const e = document.createElement('span'); e.className = cls; if (text) e.textContent = text; return e; }
function buildLookSheet(): void {
  for (const l of LOOKS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'look-tile'; b.dataset.lookId = l.id;
    const pv = span('pv-page'); const card = span('pv-card');
    card.append(span('pv-btn'), span('pv-btn pri'), span('pv-field'));
    pv.append(span('pv-bar', 'Aa'), card);
    const name = span('', l.name); const about = document.createElement('small'); about.textContent = l.about;
    b.append(pv, name, about);
    b.setAttribute('aria-label', l.name + '. ' + l.about);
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
  $('lookBtn').addEventListener('click', () => { closeMenu(); $('lookDlg').showModal(); });
  if (darkQuery) {
    const again = () => setTheme(theme);
    if (typeof darkQuery.addEventListener === 'function') darkQuery.addEventListener('change', again); else if (typeof darkQuery.addListener === 'function') darkQuery.addListener(again); // Safari 13/14
  }
}
function applyMode(t: string | null): void {
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
  $('themeBtn').textContent = 'Light or dark: ' + (t === 'light' || t === 'dark' ? t : 'auto');
  setTheme(theme);
}
$('themeBtn').addEventListener('click', () => {
  const cur = (root.dataset.theme || 'auto') as 'auto' | 'light' | 'dark'; const next = { auto: 'light', light: 'dark', dark: 'auto' }[cur];
  lsSet(LS_THEME, next); applyMode(next);
});

// ---------- boot ----------
(function boot() {
  const missing = missingFeatures(window);
  if (missing.length) { $('unsupportedList').textContent = missing.join(', '); $('unsupported').hidden = false; return; }
  installDialogShim(document);
  if (!supportsFlexGap(document)) root.classList.add('no-flex-gap');
  setViewportUnit(window);
  window.addEventListener('resize', () => setViewportUnit(window)); window.addEventListener('orientationchange', () => setViewportUnit(window));
  if (!store.persistent) toast('Saving is off in this browser (private mode or blocked storage). Your work stays only until you close the page. Use Menu > Export to keep it.', 9000);
  buildLookSheet();
  try { theme = cleanTheme(JSON.parse(lsGet(LS_LOOK) || 'null')) || theme; } catch (e) { /* bad saved look: keep default */ }
  applyMode(lsGet(LS_THEME) || 'auto');
  let stack = null, cur = 0;
  try {
    const emb = JSON.parse($('stack-data').textContent);
    if (emb) { stack = normalizeStack(emb); S.embedded = true; }
    else { const saved = JSON.parse(lsGet(LS_KEY) || 'null'); if (saved && saved.stack) { stack = normalizeStack(saved.stack); cur = saved.cur || 0; } }
  } catch (e) { stack = null; }
  S.stack = stack || SAMPLES.Flashcards();
  if (S.stack.theme) setTheme(S.stack.theme); // a theme saved in the stack wins on open
  S.cur = Math.max(0, Math.min(cur, S.stack.cards.length - 1));
  render();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe($('wrap')); else window.addEventListener('resize', fit);
  for (const o of allObjs()) if (o.script) void fire(o, 'openCard', true);
  (window as unknown as { __psReady: boolean }).__psReady = true;
})();
