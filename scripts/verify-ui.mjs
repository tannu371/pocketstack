// Browser checks for the UI fixes: every dialog closes every way, the menu stays open while tweaking, accent and light/dark change every look,
// Help and its first-run chip, the picture chooser, the background gallery and the sample picker. Called from verify.mjs for each engine.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { verifyMulti, verifyPickers } from './verify-pickers.mjs';
import { verifyBackdrop } from './verify-backdrop.mjs';

const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const rgbOf = (s) => (String(s).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
const gone = (page, sel) => page.waitForSelector(sel, { state: 'hidden', timeout: 3000 });

export async function verifyUi({ engine, mk, url, errors, root }) {
  const shots = join(root, 'shots', 'ui'); mkdirSync(shots, { recursive: true });
  const shot = (page, n) => engine === 'chromium' ? page.screenshot({ path: join(shots, n + '.png') }) : Promise.resolve();
  const ctx = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'light' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('ui ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('ui ' + m.text()); });
  await page.goto(url); await page.waitForSelector('.obj');

  // ---- Help and the first-run chip: shown once, never blocking ----
  assert.ok(await page.isVisible('#helpChip'), 'first-run chip shows on the first visit');
  assert.equal(await page.locator('#helpList li').count(), 9, 'help has 9 steps');
  assert.ok(await page.locator('#helpBtn').isVisible(), '? button in the top bar');
  await page.click('#helpChipX'); await gone(page, '#helpChip');
  await page.reload(); await page.waitForSelector('.obj');
  assert.ok(!(await page.isVisible('#helpChip')), 'chip does not come back');
  await page.evaluate(() => localStorage.removeItem('pocketstack.helpseen')); await page.reload(); await page.waitForSelector('.obj');
  await page.click('#helpChipGo'); assert.ok(await page.isVisible('#helpDlg')); await page.click('#helpDlg .dlg-x'); await gone(page, '#helpDlg');

  // ---- every dialog closes every way: X, Done/Cancel, Escape, tap outside, Back ----
  const dialogs = [
    ['menu', async () => page.click('#menuBtn'), '#menuDlg', '#menuDone'],
    ['look', async () => { await page.click('#menuBtn'); await page.click('#lookBtn'); }, '#lookDlg', '#lookDone'],
    ['sample', async () => { await page.click('#menuBtn'); await page.click('#sampleBtn'); }, '#sampleDlg', '#sampleDlg .dlg-foot .btn'],
    ['background', async () => { await page.click('#menuBtn'); await page.click('#backBtn'); }, '#backDlg', '#backDone'],
    ['help', async () => page.click('#helpBtn'), '#helpDlg', '#helpDone'],
  ];
  for (const [name, open, sel, done] of dialogs) {
    for (const how of ['x', 'done', 'escape', 'outside', 'back']) {
      await open(); await page.waitForSelector(sel, { state: 'visible' });
      if (how === 'x') await page.click(sel + ' .dlg-x');
      else if (how === 'done') await page.click(done);
      else if (how === 'escape') await page.keyboard.press('Escape');
      else if (how === 'outside') await page.mouse.click(4, 4);
      else await page.goBack();
      await page.waitForTimeout(150);
      // a sheet opened from the menu leaves the menu open behind it: close what is left the same way
      for (let i = 0; i < 3 && await page.locator('dialog[open]').count(); i++) { if (how === 'back') await page.goBack(); else await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
      await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).catch(() => { throw new Error(name + ' did not close with ' + how); });
    }
  }
  assert.equal(await page.evaluate(() => history.length > 0), true);
  // properties dialog and the in-page message dialog
  await page.click('#modeBtn'); await page.click('[data-add=button]'); await page.click('#propsBtn');
  for (const how of ['x', 'cancel', 'escape', 'outside', 'back']) {
    if (!(await page.isVisible('#propsDlg'))) await page.click('#propsBtn');
    await page.waitForSelector('#propsDlg', { state: 'visible' });
    if (how === 'x') await page.click('#propsDlg .dlg-x'); else if (how === 'cancel') await page.click('#pCancel'); else if (how === 'escape') await page.keyboard.press('Escape');
    else if (how === 'outside') await page.mouse.click(4, 4); else await page.goBack();
    await gone(page, '#propsDlg').catch(() => { throw new Error('props did not close with ' + how); });
  }
  await page.click('#menuBtn'); await page.click('#renCardBtn'); await page.waitForSelector('#msgDlg[open]');
  await page.click('#msgDlg .dlg-x'); await gone(page, '#msgDlg');
  assert.ok(await page.isVisible('#menuDlg'), 'closing the question leaves the menu open');

  // ---- the menu stays open while the user tweaks, and the page behind updates ----
  const n0 = (await page.textContent('#counter')).split('/')[1].trim();
  await page.click('#addCardBtn'); await page.click('#dupCardBtn');
  assert.ok(await page.isVisible('#menuDlg'), 'menu stays open after Add and Duplicate');
  assert.equal((await page.textContent('#counter')).split('/')[1].trim(), String(+n0 + 2), 'the page behind updated');
  await page.click('#delCardBtn'); await page.click('#delCardBtn'); assert.ok(await page.isVisible('#menuDlg'));
  await page.click('#lookBtn');
  await page.click('.look-tile[data-look-id="warm"]'); await page.click('.swatch[aria-label="Ocean"]'); await page.click('#modeSeg [data-mode="dark"]');
  assert.ok(await page.isVisible('#lookDlg'), 'look sheet stays open after look, color and light/dark');
  assert.equal(await page.evaluate(() => [document.documentElement.dataset.look, document.documentElement.dataset.scheme].join()), 'warm,dark', 'page behind updated live');
  await page.click('#modeSeg [data-mode="auto"]');
  await page.click('#lookDlg .dlg-x'); await page.waitForSelector('#menuDlg', { state: 'visible' }); await page.click('#menuDone'); await gone(page, '#menuDlg');
  await page.click('#modeBtn'); // back to play

  // ---- every look: accent changes it, light and dark differ, always-dark looks say so ----
  const ids = await page.evaluate(() => [...document.querySelectorAll('.look-tile')].map((b) => b.dataset.lookId));
  const darkOnly = ['glow', 'neon', 'terminal'];
  await page.click('#modeBtn'); // edit mode so the pressed Edit button shows the accent
  await page.click('#menuBtn'); await page.click('#lookBtn');
  const keyColors = () => page.evaluate(() => {
    const g = (el, p, ps) => (el ? getComputedStyle(el, ps)[p] : '');
    const head = document.querySelector('#lookDlg .dlg-head'), h3 = document.querySelector('#lookDlg h3');
    const btn = document.querySelector('#modeBtn'), ob = document.querySelector('.o-button');
    return {
      strip: g(document.querySelector('header.bar'), 'backgroundColor', '::after'), pressed: g(btn, 'backgroundColor'), pressedInk: g(btn, 'color'),
      cardButton: g(ob, 'borderBottomColor') + '|' + g(ob, 'color'), head: g(head, 'boxShadow'), h3: g(h3, 'borderLeftColor'),
      ink: g(document.querySelector('header.bar .title'), 'color'), edge: g(document.querySelector('#lookDlg'), 'borderTopColor'),
    };
  });
  for (const id of ids) {
    await page.click('.look-tile[data-look-id="' + id + '"]');
    await page.click('.swatch[aria-label="Tomato"]'); const a = await keyColors();
    await page.click('.swatch[aria-label="Ocean"]'); const b = await keyColors();
    const changed = ['strip', 'pressed', 'cardButton', 'head', 'h3'].filter((k) => a[k] !== b[k]);
    assert.ok(changed.length >= 3, id + ': accent changed only ' + changed.join(',') + ' (need 3 of strip, pressed, cardButton, head, h3)');
    assert.ok(a.strip !== b.strip || a.pressed !== b.pressed, id + ': accent does not reach the header or the Edit button');
    for (const k of [a, b]) assert.ok(ratio(rgbOf(k.pressed), rgbOf(k.pressedInk)) >= 4.5, id + ': text on the accent button is below 4.5:1');
    // light vs dark
    const tok = () => page.evaluate(() => { const c = getComputedStyle(document.documentElement); return { paper: c.getPropertyValue('--paper').trim(), surface: c.getPropertyValue('--surface').trim(), ink: c.getPropertyValue('--ink').trim(), scheme: document.documentElement.dataset.scheme }; });
    const hex = (h) => (h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h).slice(1).match(/../g).map((v) => parseInt(v, 16));
    if (darkOnly.includes(id)) {
      assert.ok(await page.locator('#modeSeg .btn[disabled]').count() === 3, id + ': toggle is disabled');
      assert.ok(await page.isVisible('#modeNote'), id + ': note shown'); assert.equal((await page.textContent('#modeNote')).trim(), 'This look is always dark.');
      assert.equal((await tok()).scheme, 'dark');
    } else {
      assert.equal(await page.locator('#modeSeg .btn[disabled]').count(), 0, id + ': toggle works'); assert.ok(!(await page.isVisible('#modeNote')));
      await page.click('#modeSeg [data-mode="light"]'); const L = await tok();
      await page.click('#modeSeg [data-mode="dark"]'); const D = await tok();
      assert.deepEqual([L.scheme, D.scheme], ['light', 'dark'], id);
      assert.ok(ratio(hex(L.surface), hex(D.surface)) >= 3 && ratio(hex(L.ink), hex(D.ink)) >= 3, id + ': light and dark look too alike (' + JSON.stringify([L, D]) + ')');
      // Auto follows the system setting and updates live
      await page.click('#modeSeg [data-mode="auto"]');
      await page.emulateMedia({ colorScheme: 'dark' }); await page.waitForFunction(() => document.documentElement.dataset.scheme === 'dark', null, { timeout: 2000 });
      await page.emulateMedia({ colorScheme: 'light' }); await page.waitForFunction(() => document.documentElement.dataset.scheme === 'light', null, { timeout: 2000 });
    }
  }
  await page.click('#lookDone'); await page.click('#menuDone'); await page.click('#modeBtn');

  // ---- picture chooser ----
  const png = Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 240; c.height = 160; const g = c.getContext('2d'); const k = g.createLinearGradient(0, 0, 240, 160); k.addColorStop(0, '#ff7a59'); k.addColorStop(1, '#3a7bd5'); g.fillStyle = k; g.fillRect(0, 0, 240, 160); g.fillStyle = '#fff'; g.fillRect(90, 50, 60, 60); return c.toDataURL('image/png').split(',')[1]; })), 'base64');
  const file = { name: 'pic.png', mimeType: 'image/png', buffer: png };
  await page.click('#modeBtn'); await page.click('[data-add=image]'); await page.waitForSelector('#propsDlg', { state: 'visible' });
  assert.ok(await page.isVisible('#pImgPick .imgpick-zone'), 'big choose zone'); assert.ok((await page.textContent('#pImgPick .imgpick-zone')).includes('Choose pictures'));
  assert.ok(!(await page.isVisible('#pImgPick .imgpick-cur')), 'no preview before a picture');
  await page.setInputFiles('#pImgPick input[type=file]', file);
  await page.waitForSelector('#pImgPick .imgpick-thumb', { state: 'visible' });
  await shot(page, 'image-chooser');
  await page.click('#pImgPick .imgpick-cur .btn:has-text("Remove")'); assert.ok(!(await page.isVisible('#pImgPick .imgpick-cur')));
  await page.evaluate(async (b64) => { // drag and drop
    const f = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'drop.png', { type: 'image/png' }); const dt = new DataTransfer(); dt.items.add(f);
    document.querySelector('#pImgPick .imgpick-zone').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, png.toString('base64'));
  await page.waitForSelector('#pImgPick .imgpick-thumb', { state: 'visible' });
  await page.setInputFiles('#pImgPick input[type=file]', { name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await page.waitForSelector('#toast:not([hidden])'); assert.ok((await page.textContent('#toast')).includes('not a picture'));
  await page.click('#pDone'); await page.waitForSelector('.o-image');
  assert.ok((await page.getAttribute('.o-image', 'src')).startsWith('data:image/'), 'picture saved as a data URI');
  await page.click('#modeBtn');

  // ---- background gallery ----
  await page.click('#menuBtn'); await page.click('#backBtn');
  const tiles = await page.evaluate(() => [...document.querySelectorAll('#backBody .back-tile[data-back]')].map((b) => b.dataset.back));
  assert.ok(tiles.length >= 25, 'gallery has many backgrounds: ' + tiles.length);
  for (const id of tiles) {
    await page.click('#backBody [data-back="' + id + '"]');
    if (id === 'none') { assert.equal(await page.locator('.stage-back').count(), 0); continue; }
    const r = await page.evaluate(() => { const l = document.querySelector('.stage-back'); const t = document.querySelector('.o-text'); return l && t ? { bg: getComputedStyle(l).backgroundColor, ink: getComputedStyle(t).color } : null; });
    assert.ok(r, id + ': background drawn');
    if (!/rgba?\(0, 0, 0, 0\)/.test(r.bg)) assert.ok(ratio(rgbOf(r.bg), rgbOf(r.ink)) >= 4.5, id + ': text on the background is below 4.5:1');
  }
  await page.fill('#backColor', '#102a43'); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.stage-back')).backgroundColor), 'rgb(16, 42, 67)');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.o-text')).color), 'rgb(255, 255, 255)', 'white text on a dark color');
  await page.click('#backBody [data-back="dots"]');
  for (const fit of ['cover', 'contain', 'tile']) {
    await page.setInputFiles('#backBody input[type=file]', file); await page.waitForFunction(() => /url/.test(document.querySelector('.stage-back').style.backgroundImage));
    await page.click('#backFit [data-fit="' + fit + '"]');
    const ink = await page.evaluate(() => { const l = document.querySelector('.stage-back'); return { bg: getComputedStyle(l).backgroundColor, ink: getComputedStyle(document.querySelector('.o-text')).color }; });
    assert.ok(ratio(rgbOf(ink.bg), rgbOf(ink.ink)) >= 4.5, 'picture background: ' + fit);
  }
  await shot(page, 'background-gallery');
  await page.click('#backAll'); await page.click('#backDone'); await page.click('#menuDone');
  await page.click('#nextBtn'); assert.equal(await page.locator('.stage-back').count(), 1, 'Use on all cards');
  await page.reload(); await page.waitForSelector('.obj'); assert.equal(await page.locator('.stage-back').count(), 1, 'background is saved');
  await page.click('#menuBtn'); await page.click('#backBtn'); await page.click('#backBody [data-back="none"]'); await page.click('#backAll'); await page.click('#backDone'); await page.click('#menuDone');

  // ---- sample picker ----
  await page.click('#menuBtn'); await page.click('#sampleBtn');
  assert.equal(await page.locator('#sampleGrid .sample-card').count(), 4); assert.equal(await page.locator('#starterGrid .sample-card').count(), 3); assert.equal(await page.locator('#appGrid .sample-card').count(), 6); await shot(page, 'sample-picker');
  for (const n of ['Flashcards', 'Tiny Adventure', 'Reading Log', 'Clinic Triage']) { const t = await page.textContent('.sample-card[data-sample="' + n + '"]'); assert.ok(/\d cards?/.test(t) && t.includes(n), n); }
  await page.click('#sampleDlg .dlg-foot .btn'); await page.click('#menuDone');
  await page.click('#modeBtn'); await page.click('[data-add=text]'); await page.click('#modeBtn'); // unsaved change
  await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="Reading Log"]');
  await page.waitForSelector('#msgDlg[open]'); assert.ok((await page.textContent('#msgText')).includes('not exported'));
  await page.click('#msgCancel'); assert.notEqual(await page.textContent('#title'), 'Reading Log', 'cancel keeps the stack');
  await page.click('.sample-card[data-sample="Reading Log"]'); await page.waitForSelector('#msgDlg[open]'); await page.click('#msgOk');
  await page.waitForFunction(() => document.getElementById('title').textContent === 'Reading Log');
  assert.ok(!(await page.locator('dialog[open]').count()), 'opening a sample closes the menu');

  // ---- the menu in three looks (screenshots) ----
  for (const id of ['retro', 'warm', 'neon']) {
    await page.click('#menuBtn'); await page.click('#lookBtn'); await page.click('.look-tile[data-look-id="' + id + '"]'); await page.click('#lookDone');
    await shot(page, 'menu-' + id); await page.click('#menuDone');
  }
  await verifyPickers({ engine, page, mk, url, errors, root });
  await verifyMulti({ engine, page, root });
  await verifyBackdrop({ engine, page, root });
  await ctx.close();
}
