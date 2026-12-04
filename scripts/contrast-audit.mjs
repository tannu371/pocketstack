// Real rendered text contrast, per look and scheme, measured from screenshots.
// For every piece of text: hide all text (transparent), screenshot, then sample the pixels that sit under the text's box
// (translucent panels, gradients, blur and highlights included) and compare them with the real text colour (alpha and opacity applied).
// Fails below 4.5:1 for body text and 3:1 for large text and disabled controls.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// The pure helpers are injected as page globals (their `export ` is stripped).
export const HELPERS = readFileSync(join(here, 'contrast.mjs'), 'utf8').replace(/^export /gm, '');

const SELECTORS = {
  page: '.title, .counter, .bar .btn, .o-button, .o-text, .o-field, .stage input, .stage textarea, .toast',
  dialog: 'dialog[open] .dlg-head, dialog[open] .btn, dialog[open] label, dialog[open] h3, dialog[open] .help, dialog[open] select, dialog[open] input[type=text], dialog[open] .look-tile, dialog[open] .look-tile small, dialog[open] .sample-card span, dialog[open] .sample-card small, dialog[open] .back-tile span, dialog[open] .help-list li div, dialog[open] .imgpick-zone span, dialog[open] .imgpick-zone small, dialog[open] .dlg-x',
};

// Runs in the page: find every text box to measure.
export function collect(sel) {
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('.dim, .hidden-obj')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    let opacity = 1;
    for (let n = el; n; n = n.parentElement) opacity *= parseFloat(getComputedStyle(n).opacity);
    const rects = [];
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      if (el.tagName === 'INPUT' && !/^(text|number)$/.test(el.type)) continue;
      const b = el.getBoundingClientRect(); if ((el.value || '') !== '' || el.tagName === 'SELECT') rects.push({ x: b.left + 6, y: b.top + 6, w: b.width - 12, h: b.height - 12 });
    } else {
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        for (const b of r.getClientRects()) rects.push({ x: b.left, y: b.top, w: b.width, h: b.height });
      }
    }
    for (const r of rects) {
      // keep only the part that is really on screen: inside the window and inside every clipping ancestor (scrolling dialog body, stage)
      let x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
      for (let n = el; n; n = n.parentElement) {
        const o = getComputedStyle(n);
        if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
        const b = n.getBoundingClientRect(); x0 = Math.max(x0, b.left + n.clientLeft); y0 = Math.max(y0, b.top + n.clientTop); x1 = Math.min(x1, b.left + n.clientLeft + n.clientWidth); y1 = Math.min(y1, b.top + n.clientTop + n.clientHeight);
      }
      const x = Math.max(0, Math.round(x0)), y = Math.max(0, Math.round(y0));
      const w = Math.min(innerWidth, Math.round(x1)) - x, h = Math.min(innerHeight, Math.round(y1)) - y;
      if (w < 3 || h < 3) continue;
      const hit = document.elementFromPoint(x + w / 2, y + h / 2);
      if (!hit || !(el.contains(hit) || hit.contains(el))) continue; // covered by something else
      out.push({ x, y, w, h, color: cs.color, opacity, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight, 10) || 400, disabled: !!el.disabled,
        name: (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '')) + ' "' + (el.textContent || el.value || '').trim().slice(0, 24) + '"' });
    }
  }
  return out;
}

// Runs in the page: score each target against the screenshot.
export async function score({ b64, targets }) {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const k = img.width / innerWidth;
  return targets.map((t) => {
    const c = parseColor(t.color);
    if (!c) return { ...t, ratio: null };
    c.a *= t.opacity;
    const d = g.getImageData(Math.round(t.x * k), Math.round(t.y * k), Math.max(1, Math.round(t.w * k)), Math.max(1, Math.round(t.h * k))).data;
    const px = []; const step = Math.max(1, Math.floor(d.length / 4 / 1500));
    for (let i = 0; i < d.length; i += 4 * step) px.push([d[i], d[i + 1], d[i + 2]]);
    return { ...t, ratio: worstRatio(c, px, 0.02) };
  });
}

export const HIDE = '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; } ::placeholder { color: transparent !important; }';

// Returns { rows, failures }: one row per look + scheme with the lowest body and large-text ratios.
export async function auditContrast(browser, url, looks, log = () => {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(url); await page.waitForSelector('.obj');
  await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="Reading Log"]');
  await page.addScriptTag({ content: HELPERS });
  const rows = []; const failures = [];
  const measure = async (sel, label) => {
    const targets = await page.evaluate(collect, sel);
    const h = await page.addStyleTag({ content: HIDE });
    const buf = await page.screenshot();
    await h.evaluate((n) => n.remove());
    const res = await page.evaluate(score, { b64: buf.toString('base64'), targets });
    return res.map((r) => ({ ...r, view: label }));
  };
  for (const l of looks) for (const scheme of l.dark ? ['dark'] : ['light', 'dark']) {
    await page.evaluate(([id, s]) => { document.documentElement.dataset.look = id; document.documentElement.dataset.scheme = s; }, [l.id, scheme]);
    const all = [];
    all.push(...await measure(SELECTORS.page, 'play'));
    await page.click('#modeBtn'); all.push(...await measure(SELECTORS.page, 'edit')); await page.click('#modeBtn');
    await page.click('#menuBtn'); all.push(...await measure(SELECTORS.dialog, 'menu'));
    await page.evaluate(() => { document.querySelector('dialog[open] .dlg-body').scrollTop = 99999; }); all.push(...await measure(SELECTORS.dialog, 'menu (scrolled)'));
    await page.click('#sampleBtn'); all.push(...await measure(SELECTORS.dialog, 'sample picker')); await page.click('#sampleDlg .dlg-x');
    await page.click('#backBtn'); all.push(...await measure(SELECTORS.dialog, 'background gallery')); await page.click('#backDlg .dlg-x');
    await page.click('#helpMenuBtn'); all.push(...await measure(SELECTORS.dialog, 'help')); await page.click('#helpDlg .dlg-x');
    await page.click('#lookBtn'); all.push(...await measure(SELECTORS.dialog, 'look sheet'));
    await page.click('#lookDlg .btn.primary'); await page.click('#menuDlg .btn.primary');
    let body = Infinity, large = Infinity, worst = '';
    for (const r of all) {
      if (r.ratio === null) { failures.push(l.id + ' ' + scheme + ': unreadable colour ' + r.color + ' on ' + r.name); continue; }
      const isLarge = r.size >= 24 || (r.size >= 18.66 && r.weight >= 700);
      const need = r.disabled || isLarge ? 3 : 4.5;
      if (isLarge || r.disabled) large = Math.min(large, r.ratio); else if (r.ratio < body) { body = r.ratio; worst = r.view + ' ' + r.name; }
      if (r.ratio < need) failures.push(l.id + ' ' + scheme + ' ' + r.view + ' ' + r.name + ' ' + r.ratio.toFixed(2) + ' < ' + need);
    }
    rows.push({ id: l.id, name: l.name, scheme, samples: all.length, body: body === Infinity ? null : +body.toFixed(2), large: large === Infinity ? null : +large.toFixed(2), worst });
    log(l.id + ' ' + scheme + ' body ' + (body === Infinity ? '-' : body.toFixed(2)) + ' large ' + (large === Infinity ? '-' : large.toFixed(2)) + ' (' + all.length + ' samples)');
  }
  await ctx.close();
  return { rows, failures: [...new Set(failures)] };
}
