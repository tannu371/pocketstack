// Browser compatibility helpers: storage that never throws, export route choice, file reading, <dialog> shim, feature checks.
// Rule: no feature without a fallback for the browser targets in package.json "browserslist". See docs/browser-support.md.

// ---------- storage: localStorage when it works, memory when it throws (Safari private mode, blocked cookies) ----------
export interface Store { readonly persistent: boolean; get(k: string): string | null; set(k: string, v: string): boolean }
export function createStore(open: () => Storage): Store {
  const mem = new Map<string, string>();
  let ls: Storage | null = null;
  try { ls = open(); ls.setItem('__ps_probe', '1'); ls.removeItem('__ps_probe'); } catch (e) { ls = null; }
  return {
    persistent: ls !== null,
    get(k) { if (mem.has(k)) return mem.get(k) as string; try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } },
    // true only when the value reached real storage; it always stays available in memory for this visit
    set(k, v) { mem.set(k, v); if (!ls) return false; try { ls.setItem(k, v); return true; } catch (e) { return false; } },
  };
}

// ---------- export route ----------
export type ExportRoute = 'download' | 'share' | 'page';
export interface ExportEnv { downloadAttr: boolean; blobUrl: boolean; inApp: boolean; canShareFiles: boolean }
// Plain download when the browser really supports it; else the share sheet with a File; else show the file in the page with a long-press hint.
export function chooseExportRoute(e: ExportEnv): ExportRoute {
  if (e.downloadAttr && e.blobUrl && !e.inApp) return 'download';
  if (e.canShareFiles) return 'share';
  return 'page';
}
// In-app browsers and Android WebViews often ignore <a download>.
export const looksInApp = (ua: string): boolean => /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|Twitter|; wv\)|GSA\//.test(ua);
export function detectExportEnv(win: Window, file: File | null): ExportEnv {
  const nav = win.navigator as Navigator & { canShare?: (d: unknown) => boolean };
  let canShareFiles = false;
  try { canShareFiles = !!(file && typeof nav.share === 'function' && nav.canShare && nav.canShare({ files: [file] })); } catch (e) { canShareFiles = false; }
  return {
    downloadAttr: 'download' in win.document.createElement('a'),
    blobUrl: typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob !== 'undefined',
    inApp: looksInApp(nav.userAgent || ''), canShareFiles,
  };
}

// ---------- reading a picked file (Blob.text() is missing before Safari 14.1) ----------
export function readText(f: Blob): Promise<string> {
  if (typeof f.text === 'function') return f.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read that file'));
    r.readAsText(f);
  });
}

// ---------- <dialog> shim (Safari < 15.4, some in-app browsers) ----------
export function installDialogShim(doc: Document): number {
  let n = 0;
  for (const d of Array.from(doc.querySelectorAll('dialog'))) {
    const dlg = d as HTMLDialogElement;
    if (typeof dlg.showModal === 'function') continue;
    n++;
    const open = () => { dlg.setAttribute('open', ''); dlg.classList.add('ps-modal'); const f = dlg.querySelector('button, input, select, textarea') as HTMLElement | null; if (f) f.focus(); };
    dlg.showModal = open; dlg.show = open;
    dlg.close = () => { if (!dlg.hasAttribute('open')) return; dlg.removeAttribute('open'); dlg.classList.remove('ps-modal'); dlg.dispatchEvent(new Event('close')); };
    dlg.addEventListener('submit', (e) => { const form = e.target as HTMLFormElement; if (form.getAttribute('method') === 'dialog') { e.preventDefault(); dlg.close(); } });
    dlg.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape') { e.preventDefault(); dlg.close(); } });
  }
  return n;
}

// ---------- feature checks ----------
// Things the app cannot run without. Anything else has a fallback.
export function missingFeatures(win: Window): string[] {
  const w = win as unknown as Record<string, unknown>;
  const out: string[] = [];
  const need: [string, boolean][] = [
    ['Promise', typeof w.Promise === 'function'], ['Map', typeof w.Map === 'function'], ['FileReader', typeof w.FileReader === 'function'],
    ['Blob', typeof w.Blob === 'function'], ['JSON', typeof w.JSON === 'object'], ['pointer events', typeof w.PointerEvent === 'function'],
    ['classList', 'classList' in win.document.documentElement],
  ];
  for (const [name, ok] of need) if (!ok) out.push(name);
  return out;
}

// Flex `gap` is missing before Safari 14.1: measure it, the CSS adds margins when the root has .no-flex-gap.
export function supportsFlexGap(doc: Document): boolean {
  const d = doc.createElement('div');
  d.style.cssText = 'display:flex;flex-direction:column;gap:1px;position:absolute;visibility:hidden';
  d.appendChild(doc.createElement('i')); d.appendChild(doc.createElement('i'));
  doc.body.appendChild(d);
  const ok = d.scrollHeight === 1;
  doc.body.removeChild(d);
  return ok;
}

// 100dvh fallback: --vh is 1% of the real inner height (iOS toolbars change it).
export function setViewportUnit(win: Window): void { win.document.documentElement.style.setProperty('--vh', win.innerHeight * 0.01 + 'px'); }
