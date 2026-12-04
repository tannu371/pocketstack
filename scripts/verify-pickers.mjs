// Browser checks for the themed picker and for rounded corners. Called from verify-ui.mjs (same page, 390x844) for each engine.
//  - the Shared background picker works end to end (keyboard, type-ahead, Escape, tap outside, Back, focus return, new / rename / delete)
//  - in all 15 looks, light and dark: the open picker has no overflow, rows >= 44px, option text >= 4.5:1, a check mark and the accent on the chosen row
//  - rounded corners: border, pseudo-elements, children and clipped shapes follow the radius of their element, in every look
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const gone = (page, sel) => page.waitForSelector(sel, { state: 'hidden', timeout: 3000 });
const settle = (page) => page.waitForTimeout(120);

// Runs inside the page. Returns a list of problems.
function cornerAudit() {
  const out = [];
  const px = (v) => parseFloat(v) || 0;
  const rad = (cs) => [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const opaque = (cs) => { const m = cs.backgroundColor.match(/[\d.]+/g) || []; const a = m.length > 3 ? Number(m[3]) : 1; return a > 0.05 || cs.backgroundImage !== 'none'; };
  const clipped = (cs) => ['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX) || ['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowY);
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
    const R = rad(cs); const any = R.some((v) => px(v) > 0);
    const bw = Math.max(px(cs.borderTopWidth), px(cs.borderLeftWidth), px(cs.borderRightWidth), px(cs.borderBottomWidth));
    // a clip-path cuts a square border away, unless the look draws the cut edge itself (marker --clip-edge: drawn)
    if (cs.clipPath !== 'none' && bw > 0 && cs.getPropertyValue('--clip-edge').trim() !== 'drawn') out.push(name(e) + ': clip-path cuts its border');
    // pseudo-elements that cover the whole element must have its radius
    for (const ps of ['::before', '::after']) {
      const p = getComputedStyle(e, ps);
      if (p.content === 'none' || p.position !== 'absolute') continue;
      if (!(p.top === '0px' && p.left === '0px' && p.right === '0px' && p.bottom === '0px')) continue;
      if (any && !clipped(cs) && rad(p).join() !== R.join()) out.push(name(e) + ps + ': radius ' + rad(p).join(' ') + ' differs from ' + R.join(' '));
    }
    // children that touch a rounded corner must be rounded the same (or be clipped by the parent)
    if (any && !clipped(cs) && cs.clipPath === 'none') {
      const corners = [['TL', 0, 0, 'borderTopLeftRadius'], ['TR', 1, 0, 'borderTopRightRadius'], ['BR', 1, 1, 'borderBottomRightRadius'], ['BL', 0, 1, 'borderBottomLeftRadius']];
      for (const c of e.children) {
        const cr = c.getBoundingClientRect(); if (cr.width < 2 || cr.height < 2) continue;
        const ccs = getComputedStyle(c); if (ccs.position === 'absolute' && ccs.pointerEvents === 'none') continue;
        if (!opaque(ccs)) continue;
        for (const [, x, y, prop] of corners) {
          const dx = x ? r.right - cr.right : cr.left - r.left, dy = y ? r.bottom - cr.bottom : cr.top - r.top;
          if (dx > bw + 1 || dy > bw + 1) continue;
          const want = Math.max(0, px(cs[prop]) - bw);
          if (px(ccs[prop]) < want - 1.5) out.push(name(c) + ' in ' + name(e) + ': corner radius ' + ccs[prop] + ' is smaller than ' + want + 'px');
        }
      }
    }
  }
  return out;
}

export async function verifyPickers({ engine, page, mk, url, errors, root }) {
  const shots = join(root, 'shots', 'ui'); mkdirSync(join(shots, 'corners'), { recursive: true });
  const shot = (pg, n, o = {}) => engine === 'chromium' ? pg.screenshot({ path: join(shots, n + '.png'), ...o }) : Promise.resolve();
  const setLook = (pg, id, scheme) => pg.evaluate(([i, s]) => { document.documentElement.dataset.look = i; document.documentElement.dataset.scheme = s; }, [id, scheme]);
  const pickOpen = (pg) => pg.locator('dialog.pick[open]').count();
  const edit = async () => { if ((await page.getAttribute('#modeBtn', 'aria-pressed')) !== 'true') await page.click('#modeBtn'); };
  const openPick = async () => { await page.click('#layerPick .choice-btn'); await page.waitForSelector('dialog.pick[open]'); await settle(page); };
  const closeAllDialogs = async () => { for (let i = 0; i < 4 && await page.locator('dialog[open]').count(); i++) { await page.keyboard.press('Escape'); await settle(page); } };

  await setLook(page, 'retro', 'light'); await edit();
  // ---- behavior ----
  await page.click('#menuBtn'); await page.waitForSelector('#menuDlg[open]');
  const trig = page.locator('#layerPick .choice-btn');
  assert.ok(!(await page.locator('select').count()), 'no native select in the page');
  assert.ok((await trig.getAttribute('aria-label')).includes('Tap to change'));
  await openPick();
  assert.equal(await page.getAttribute('dialog.pick', 'aria-label'), 'Background layer of this card');
  const labels = await page.locator('dialog.pick [role=option] .choice-label').allTextContents();
  assert.equal(labels[0], 'Card only'); assert.ok(labels.includes('New shared background')); assert.ok(labels.length >= 4, 'real options: ' + labels.join(' | '));
  assert.equal(await page.locator('dialog.pick [role=option][aria-selected=true]').count(), 1);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-selected')), 'true', 'focus starts on the chosen row');
  // keyboard: arrows wrap, Home/End, type-ahead, Escape closes only the picker and focus returns
  await page.keyboard.press('End'); assert.equal(await page.evaluate(() => document.activeElement.querySelector('.choice-label').textContent), labels[labels.length - 1]);
  await page.keyboard.press('ArrowDown'); assert.equal(await page.evaluate(() => document.activeElement.querySelector('.choice-label').textContent), labels[0], 'wraps');
  await page.keyboard.press('Home'); await page.keyboard.type('new'); assert.ok((await page.evaluate(() => document.activeElement.querySelector('.choice-label').textContent)).startsWith('New'), 'type-ahead');
  await page.keyboard.press('Escape'); await settle(page);
  assert.equal(await pickOpen(page), 0); assert.ok(await page.isVisible('#menuDlg'), 'Escape closes only the picker');
  assert.equal(await page.evaluate(() => document.activeElement.className.includes('choice-btn')), true, 'focus returns to the button');
  await page.keyboard.press('ArrowDown'); await page.waitForSelector('dialog.pick[open]'); await settle(page);
  // tap outside and Back
  await page.mouse.click(4, 4); await settle(page); assert.equal(await pickOpen(page), 0, 'tap outside closes'); assert.ok(await page.isVisible('#menuDlg'));
  await openPick(); await page.goBack(); await settle(page); assert.equal(await pickOpen(page), 0, 'Back closes the picker'); assert.ok(await page.isVisible('#menuDlg'), 'Back keeps the menu');
  // choose Card only
  await openPick(); await page.click('dialog.pick [role=option]:has-text("Card only")'); await settle(page);
  assert.ok((await trig.textContent()).includes('Card only'));
  assert.equal(await page.isDisabled('#renBgBtn'), true); assert.equal(await page.isDisabled('#delBgBtn'), true);
  assert.ok(await page.isVisible('#menuDlg'), 'menu stays open after choosing');
  // new shared background (empty), named; then a second one from a copy
  for (const [row, nm] of [['New shared background', 'Chapter 1'], ['New one, copied', 'Chapter 2']]) {
    await openPick(); await page.click('dialog.pick [role=option]:has-text("' + row + '")');
    await page.waitForSelector('#msgDlg[open]'); await page.fill('#msgInput', nm); await page.click('#msgOk'); await gone(page, '#msgDlg'); await settle(page);
    assert.ok((await trig.textContent()).includes(nm), 'new background is chosen: ' + nm);
  }
  assert.equal(await page.isDisabled('#renBgBtn'), false);
  await page.click('#renBgBtn'); await page.waitForSelector('#msgDlg[open]'); await page.fill('#msgInput', 'Chapter Two'); await page.click('#msgOk'); await gone(page, '#msgDlg'); await settle(page);
  assert.ok((await trig.textContent()).includes('Chapter Two'));
  await page.click('#delBgBtn'); await page.waitForSelector('#msgDlg[open]'); assert.ok((await page.textContent('#msgText')).includes('will move'));
  await page.click('#msgOk'); await gone(page, '#msgDlg'); await settle(page);
  assert.ok(!(await trig.textContent()).includes('Chapter Two'), 'deleted; the card moved to another background');
  await page.click('#menuDone'); await gone(page, '#menuDlg');
  // layer switch bar: which layer you are editing
  assert.ok(await page.isVisible('#layerBar')); assert.equal(await page.locator('#layerSeg [role=radio]').count(), 2);
  await page.click('#layerSeg [role=radio]:nth-child(2)'); assert.equal(await page.getAttribute('#layerSeg [role=radio]:nth-child(2)', 'aria-checked'), 'true');
  await page.click('#layerSeg [role=radio]:nth-child(1)');
  await page.keyboard.press('ArrowRight'); assert.equal(await page.getAttribute('#layerSeg [role=radio]:nth-child(2)', 'aria-checked'), 'true', 'arrow keys move in the segmented picker');
  await page.click('#layerSeg [role=radio]:nth-child(1)');

  // ---- every look, light and dark: the open picker ----
  const ids = await page.evaluate(() => [...document.querySelectorAll('.look-tile')].map((b) => b.dataset.lookId));
  assert.equal(ids.length, 15);
  const bad = [];
  await page.locator('.obj:not(.dim)').first().click({ timeout: 3000 }).catch(() => {}); // select one object so the selection ring is checked too
  for (const id of ids) for (const scheme of ['light', 'dark']) {
    await setLook(page, id, scheme); await settle(page);
    await page.click('#menuBtn'); await page.waitForSelector('#menuDlg[open]'); await openPick();
    const m = await page.evaluate(() => {
      const d = document.querySelector('dialog.pick[open]'); const dr = d.getBoundingClientRect();
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      const probe = document.createElement('span'); probe.style.color = accent; document.body.appendChild(probe); const accentRgb = getComputedStyle(probe).color; probe.remove();
      const num = (s) => (s.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
      const rows = [...d.querySelectorAll('[role=option]')].map((r) => {
        const cs = getComputedStyle(r); const rr = r.getBoundingClientRect(); const lab = getComputedStyle(r.querySelector('.choice-label')); const hint = r.querySelector('.choice-hint');
        const ck = r.querySelector('.choice-check');
        return { h: rr.height, bg: num(cs.backgroundColor), selected: r.getAttribute('aria-selected') === 'true', label: num(lab.color), hint: hint ? num(getComputedStyle(hint).color) : null, check: ck ? getComputedStyle(ck).visibility : 'none', accent: num(accentRgb), right: rr.right, left: rr.left };
      });
      // what the row really sits on: blend the see-through layers (row, dialog, ...) over the page color (--paper)
      const probe2 = document.createElement('span'); probe2.style.color = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#fff'; document.body.appendChild(probe2);
      const paper = num(getComputedStyle(probe2).color).slice(0, 3); probe2.remove();
      const blend = (el) => { let back = paper; const chain = []; for (let e = el; e; e = e.parentElement) chain.push(num(getComputedStyle(e).backgroundColor)); for (const c of chain.reverse()) { if (c.length < 3) continue; const a = c.length > 3 ? c[3] : 1; back = back.map((v, i) => Math.round(c[i] * a + v * (1 - a))); } return back; };
      [...d.querySelectorAll('[role=option]')].forEach((el, i) => { rows[i].bgOver = blend(el); });
      const back = paper;
      return { rows, back, over: d.scrollWidth > d.clientWidth + 1, inView: dr.left >= -1 && dr.right <= innerWidth + 1 && dr.bottom <= innerHeight + 1, docOver: document.documentElement.scrollWidth > innerWidth };
    });
    const tag = id + '/' + scheme; if (process.env.VERBOSE) console.log('  picker+corners ' + tag);
    if (m.over) bad.push(tag + ': picker scrolls sideways'); if (!m.inView) bad.push(tag + ': picker leaves the screen'); if (m.docOver) bad.push(tag + ': page scrolls sideways');
    for (const r of m.rows) {
      if (r.h < 43.5) bad.push(tag + ': row ' + r.h + 'px high');
      const base = r.bgOver;
      const c1 = ratio(r.label.slice(0, 3), base); if (c1 < 4.5) bad.push(tag + ': label contrast ' + c1.toFixed(2) + (r.selected ? ' (selected)' : ''));
      if (r.hint) { const c2 = ratio(r.hint.slice(0, 3), base); if (c2 < 4.5) bad.push(tag + ': hint contrast ' + c2.toFixed(2) + (r.selected ? ' (selected)' : '')); }
      if (r.selected) {
        if (r.check !== 'visible') bad.push(tag + ': no check mark on the chosen row');
        if (r.bg.slice(0, 3).join() !== r.accent.slice(0, 3).join()) bad.push(tag + ': chosen row is not accent colored (' + r.bg.slice(0, 3) + ' vs ' + r.accent.slice(0, 3) + ')');
      }
    }
    if (id === 'retro' || id === 'toy' || id === 'terminal') if (scheme === 'light') await shot(page, 'shared-layer-picker-' + id);
    if (scheme === 'dark') { // closes every way in this look too
      await page.keyboard.press('Escape'); await settle(page); if (await pickOpen(page)) bad.push(tag + ': Escape did not close');
      await openPick(); await page.mouse.click(4, 4); await settle(page); if (await pickOpen(page)) bad.push(tag + ': tap outside did not close');
      await openPick(); await page.goBack(); await settle(page); if (await pickOpen(page)) bad.push(tag + ': Back did not close');
      if (!(await page.isVisible('#menuDlg'))) bad.push(tag + ': menu closed with the picker');
    }
    // corners with the picker and the menu open
    for (const p of await page.evaluate(cornerAudit)) bad.push(tag + ' [picker+menu] ' + p);
    await closeAllDialogs();
    // main view (edit mode, an object selected), the help sheet, the chip
    await page.evaluate(() => { document.getElementById('helpChip').hidden = false; });
    await page.click('#helpBtn'); await page.waitForSelector('#helpDlg[open]'); await settle(page);
    for (const p of await page.evaluate(cornerAudit)) bad.push(tag + ' [help] ' + p);
    await closeAllDialogs();
    for (const p of await page.evaluate(cornerAudit)) bad.push(tag + ' [main] ' + p);
    await page.evaluate(() => { document.getElementById('helpChip').hidden = true; });
  }
  assert.equal(bad.length, 0, 'pickers and corners:\n' + [...new Set(bad)].slice(0, 40).join('\n'));
  await setLook(page, 'retro', 'light');

  // one generic picker (the Shared background one) in three looks, plus zoomed corners (3x) in three looks
  if (engine === 'chromium') {
    const zctx = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'light' });
    const z = await zctx.newPage(); z.on('pageerror', (e) => errors.push('corners ' + e.message));
    await z.goto(url); await z.waitForSelector('.obj'); await z.evaluate(() => localStorage.setItem('pocketstack.helpseen', '1'));
    await z.click('#modeBtn'); await z.locator('.obj:not(.dim)').first().click({ timeout: 3000 }).catch(() => {});
    const clip = async (name, sel, corner) => {
      const b = await z.locator(sel).first().boundingBox(); if (!b) return;
      const s = 56, x = corner.includes('r') ? b.x + b.width - s : b.x, y = corner.includes('b') ? b.y + b.height - s : b.y;
      await z.screenshot({ path: join(shots, 'corners', name + '.png'), clip: { x: Math.max(0, x), y: Math.max(0, y), width: s, height: s } });
    };
    for (const id of ['toy', 'neon', 'shiny']) {
      await z.evaluate((i) => { document.documentElement.dataset.look = i; document.documentElement.dataset.scheme = 'light'; }, id); await z.waitForTimeout(150);
      await clip(id + '-bar-bottom-left', 'nav.bar.bottom', 'bl'); await clip(id + '-button-top-left', '#modeBtn', 'tl'); await clip(id + '-card-top-left', '#stage', 'tl'); await clip(id + '-selection', '.obj.sel', 'br');
      await z.click('#menuBtn'); await z.waitForSelector('#menuDlg[open]'); await z.waitForTimeout(150);
      await clip(id + '-dialog-top-left', '#menuDlg', 'tl'); await clip(id + '-dialog-top-right', '#menuDlg', 'tr');
      await z.click('#layerPick .choice-btn'); await z.waitForSelector('dialog.pick[open]'); await z.waitForTimeout(150);
      await clip(id + '-picker-top-left', 'dialog.pick', 'tl'); await clip(id + '-picker-row-top-left', 'dialog.pick [role=option] >> nth=1', 'tl');
      await z.screenshot({ path: join(shots, 'picker-' + id + '.png') });
      await z.keyboard.press('Escape'); await z.keyboard.press('Escape'); await z.waitForTimeout(150);
    }
    await zctx.close();
  }
  await page.evaluate(() => { document.documentElement.dataset.look = 'retro'; });
}

// ---- several pictures at once: pick 3 and 25 files, counts, undo, one card per picture, backgrounds ----
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const png = (n) => Array.from({ length: n }, (_, i) => ({ name: 'photo-' + String(i + 1).padStart(2, '0') + '.png', mimeType: 'image/png', buffer: PNG }));
const shotTo = (page, engine, dir, n) => (engine === 'chromium' ? page.screenshot({ path: join(dir, n + '.png') }) : Promise.resolve());
export async function verifyMulti({ engine, page, root }) {
  const shots = join(root, 'shots', 'ui');
  const total = async () => Number((await page.textContent('#counter')).split('/')[1]);
  const imgs = () => page.locator('#stage .o-image').count();
  const closeAll = async () => { for (let i = 0; i < 4 && await page.locator('dialog[open]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); } };
  await page.evaluate(() => { document.documentElement.dataset.look = 'retro'; });
  await closeAll();
  if ((await page.getAttribute('#modeBtn', 'aria-pressed')) !== 'true') await page.click('#modeBtn');
  const cards0 = await total();
  await page.click('[data-add=image]'); await page.waitForSelector('#propsDlg[open]');
  const input = '#pImgPick input[type=file]';
  assert.equal(await page.getAttribute(input, 'multiple'), '', 'the picture input accepts several files');
  const objs0 = await page.locator('#stage .obj').count();
  // 1. three pictures, all on this card, one undo step
  await page.setInputFiles(input, png(3)); await page.waitForSelector('#askDlg[open]');
  const heights = await page.$$eval('#askOpts .pick-opt', (b) => b.map((x) => x.getBoundingClientRect().height));
  assert.equal(heights.length, 2); assert.ok(heights.every((h) => h >= 44), 'option cards are 44px or taller');
  const optText = await page.textContent('#askOpts');
  assert.ok(optText.includes('Put them all on this card') && optText.includes('One picture per card'));
  await page.click('#askOpts [data-value=all]'); await gone(page, '#askDlg'); await page.click('#pDone'); await gone(page, '#propsDlg');
  assert.equal(await page.locator('#stage .obj').count(), objs0 + 2, 'the chosen object plus two new ones'); assert.equal(await imgs(), 3);
  const boxes = await page.$$eval('#stage .obj[data-type=image]', (n) => n.map((e) => { const r = e.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return [r.left - s.left, r.top - s.top, r.right - s.left, r.bottom - s.top, s.width]; }));
  boxes.forEach((b, i) => {
    assert.ok(b[0] >= -1 && b[1] >= -1 && b[2] <= b[4] + 1, 'picture stays on the card');
    for (let j = i + 1; j < boxes.length; j++) { const c = boxes[j]; assert.ok(!(b[0] < c[2] - 1 && c[0] < b[2] - 1 && b[1] < c[3] - 1 && c[1] < b[3] - 1), 'pictures do not overlap'); }
  });
  await page.click('#undoBtn'); assert.equal(await page.locator('#stage .obj').count(), objs0, 'one undo removes all of them'); assert.equal(await imgs(), 0);
  // 2. 25 pictures and a text file: the first 20 are used, one card per picture, one undo step
  await page.click('[data-add=image]'); await page.waitForSelector('#propsDlg[open]');
  await page.setInputFiles(input, [...png(25), { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') }]);
  await page.waitForSelector('#askDlg[open]', { timeout: 20000 });
  assert.ok((await page.textContent('#askOpts')).includes('make 20 new cards'), 'limit of 20 applied');
  await page.click('#askOpts [data-value=cards]'); await gone(page, '#askDlg');
  assert.ok((await page.textContent('#toast')).length > 0);
  await page.click('#pDone'); await gone(page, '#propsDlg');
  assert.equal(await total(), cards0 + 20, '20 new cards');
  await page.click('#undoBtn'); assert.equal(await total(), cards0, 'one undo removes the new cards');
  await page.click('#undoBtn'); // the empty image object added in this step
  await closeAll();
  // 3. background gallery: several pictures, a card for each
  await page.click('#menuBtn'); await page.click('#backBtn'); await page.waitForSelector('#backDlg[open]');
  assert.equal(await page.getAttribute('#backBody input[type=file]', 'multiple'), '');
  await page.setInputFiles('#backBody input[type=file]', png(3)); await page.waitForSelector('#askDlg[open]');
  const bt = await page.textContent('#askOpts'); assert.ok(bt.includes('Use the first') && bt.includes('Make a card for each'));
  await shotTo(page, engine, shots, 'multi-picture-choice');
  await page.click('#askOpts [data-value=each]'); await gone(page, '#askDlg'); await page.waitForTimeout(300);
  assert.equal(await total(), cards0 + 3, 'a new card for each picture');
  await closeAll(); await page.click('#undoBtn'); assert.equal(await total(), cards0, 'one undo');
  // 4. "Use the first" sets the background of this card
  await page.click('#menuBtn'); await page.click('#backBtn'); await page.waitForSelector('#backDlg[open]');
  await page.setInputFiles('#backBody input[type=file]', png(2)); await page.waitForSelector('#askDlg[open]');
  await page.click('#askOpts [data-value=first]'); await gone(page, '#askDlg');
  await page.waitForFunction(() => document.querySelectorAll('.stage-back').length === 1, null, { timeout: 5000 });
  await page.click('#backBody [data-back="none"]'); await closeAll();
  // the choice dialog in several looks: rounded corners follow the radius
  for (const id of ['retro', 'toy', 'neon', 'shiny', 'glass']) {
    await page.evaluate((i) => { document.documentElement.dataset.look = i; }, id);
    await page.click('#menuBtn'); await page.click('#backBtn'); await page.waitForSelector('#backDlg[open]');
    await page.setInputFiles('#backBody input[type=file]', png(2)); await page.waitForSelector('#askDlg[open]'); await page.waitForTimeout(100);
    assert.deepEqual(await page.evaluate(cornerAudit), [], id + ' picture choice corners');
    await closeAll();
  }
  await page.evaluate(() => { document.documentElement.dataset.look = 'retro'; });
}
