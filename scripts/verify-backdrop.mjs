// Browser checks for the Backdrop flow, at 390x844. Called from verify-ui.mjs for each engine.
//  - new wording is on screen (and the old wording is gone), the info guide opens
//  - 'What am I editing?' switch: banner shows the right card count, Done goes back to the card, faded things are not selectable,
//    tapping one offers the Edit backdrop shortcut, delete moves cards to another backdrop
//  - in all 15 looks: no sideways scroll, targets >= 44px, banner and tip text >= 4.5:1
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const num = (s) => (String(s).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
const settle = (page) => page.waitForTimeout(100);

export async function verifyBackdrop({ engine, page, root }) {
  const dir = join(root, 'shots', 'ui', 'backdrop'); mkdirSync(dir, { recursive: true });
  const shot = (n) => engine === 'chromium' ? page.screenshot({ path: join(dir, n + '.png') }) : Promise.resolve();
  const setLook = (id, scheme) => page.evaluate(([i, s]) => { document.documentElement.dataset.look = i; document.documentElement.dataset.scheme = s; }, [id, scheme]);
  const closeAll = async () => { for (let i = 0; i < 4 && await page.locator('dialog[open]').count(); i++) { await page.keyboard.press('Escape'); await settle(page); } };
  await closeAll();
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('pocketstack.helpseen', '1'); });
  await page.reload(); await page.waitForSelector('.obj');
  await setLook('retro', 'light');
  const cards = Number((await page.textContent('#counter')).split('/')[1]);
  assert.ok(cards >= 2, 'the first stack has several cards sharing one backdrop');
  if ((await page.getAttribute('#modeBtn', 'aria-pressed')) !== 'true') await page.click('#modeBtn');

  // ---- wording ----
  const seg = '#layerSeg [role=radio]';
  assert.equal((await page.textContent('#layerBarT')).trim(), 'What am I editing?');
  assert.equal((await page.textContent(seg + ':nth-child(1)')).trim(), 'This card');
  assert.equal((await page.textContent(seg + ':nth-child(2)')).trim(), 'Backdrop (on every card that shares it)');
  assert.ok(await page.isVisible('#bdTip'), 'tip shows while editing the card');
  assert.ok((await page.textContent('#bdTip')).includes('Faded things come from the backdrop. Tap Edit backdrop to change them'));
  assert.ok(await page.isVisible('#bdTip'), 'tip is visible');
  assert.ok(!(await page.isVisible('#bdBanner')), 'no banner while editing the card');

  // ---- faded backdrop things: not selectable; a tap offers the shortcut ----
  assert.ok(await page.locator('.obj.from-bd').count() >= 1, 'backdrop things are drawn faded');
  assert.equal(await page.locator('.obj.from-bd.sel').count(), 0);
  await page.locator('.obj.from-bd').first().click();
  assert.equal(await page.locator('.obj.sel').count(), 0, 'a faded thing is not selected by a tap');
  assert.ok(await page.locator('#bdTip.hot').count() === 1, 'the tip is highlighted after the tap');
  assert.ok((await page.textContent('#bdTip')).includes('is on the backdrop'));
  assert.equal(await page.locator('.obj.from-bd [data-x], .obj.from-bd .handle').count(), 0, 'no resize handle on a faded thing');
  await page.click('#bdEditBtn');
  assert.ok(await page.isVisible('#bdBanner'), 'the shortcut opens the backdrop');
  assert.equal(await page.getAttribute(seg + ':nth-child(2)', 'aria-checked'), 'true');
  assert.equal(await page.locator('.obj.sel:not(.dim)').count(), 1, 'the thing you tapped is now selected');

  // ---- banner: right count, card things are faded and not selectable, Done goes back ----
  const banner = (await page.textContent('#bdBannerT')).trim();
  assert.ok(banner.startsWith('Editing the backdrop') && banner.endsWith('changes show on ' + cards + ' cards'), 'banner: ' + banner);
  assert.ok(await page.locator('.obj.dim:not(.from-bd)').count() >= 1, "this card's own things are faded");
  await page.mouse.click(1, 1);
  const own = page.locator('.obj.dim:not(.from-bd)').first();
  await own.click({ force: true }); await settle(page);
  assert.equal(await page.locator('.obj.sel.dim').count(), 0, "this card's things are not selectable while editing the backdrop");
  assert.equal(await page.isVisible('#bdTip'), false, 'no card tip while editing the backdrop');
  await page.click('#bdDone');
  assert.ok(!(await page.isVisible('#bdBanner')), 'Done hides the banner');
  assert.equal(await page.getAttribute(seg + ':nth-child(1)', 'aria-checked'), 'true', 'Done returns to editing the card');
  assert.equal(await page.locator('.obj.from-bd').count() >= 1, true);

  // ---- menu: picker wording, used-by line, diagram, info guide ----
  await page.click('#menuBtn'); await page.waitForSelector('#menuDlg[open]');
  assert.equal((await page.textContent('#layerH')).trim(), 'Backdrop');
  assert.ok(await page.locator('#layerHelp svg.bd-diagram').count() === 1, 'a small diagram sits by the explanation');
  assert.ok((await page.textContent('#layerHelp')).includes('the layer behind a card'));
  assert.ok((await page.textContent('#renBgBtn')).includes('Rename') && (await page.textContent('#delBgBtn')).includes('Delete'));
  await page.click('#layerPick .choice-btn'); await page.waitForSelector('dialog.pick[open]'); await settle(page);
  const hints = await page.locator('dialog.pick [role=option]').allTextContents();
  assert.ok(hints.some((t) => t.includes('Used by ' + cards + ' cards')), 'Used by N cards: ' + hints.join(' | '));
  assert.ok(await page.locator('dialog.pick [role=option] svg.layer-pv').count() >= 2, 'live mini-previews');
  await shot('picker-' + 'retro');
  // make a new backdrop for this card: used by 1 card, the old one by one fewer; deleting it moves the card back
  await page.click('dialog.pick [role=option]:has-text("Make a new backdrop")');
  await page.waitForSelector('#msgDlg[open]'); await page.fill('#msgInput', 'Temp'); await page.click('#msgOk'); await page.waitForSelector('#msgDlg[open]', { state: 'hidden' }); await settle(page);
  await page.click('#layerPick .choice-btn'); await page.waitForSelector('dialog.pick[open]'); await settle(page);
  const after = await page.locator('dialog.pick [role=option]').allTextContents();
  assert.ok(after.some((t) => t.includes('Temp') && t.includes('Used by 1 card ')), 'Temp is used by 1 card');
  assert.ok(after.some((t) => t.includes('Used by ' + (cards - 1) + ' cards')), 'the old backdrop lost one card');
  await page.keyboard.press('Escape'); await settle(page);
  await page.click('#delBgBtn'); await page.waitForSelector('#msgDlg[open]');
  assert.ok((await page.textContent('#msgText')).includes('Delete the backdrop "Temp"'));
  await page.click('#msgOk'); await page.waitForSelector('#msgDlg[open]', { state: 'hidden' }); await settle(page);
  assert.ok(!(await page.textContent('#layerPick')).includes('Temp'), 'delete moved the card to another backdrop');
  await page.click('#layerPick .choice-btn'); await page.waitForSelector('dialog.pick[open]'); await settle(page);
  assert.ok((await page.locator('dialog.pick [role=option]').allTextContents()).some((t) => t.includes('Used by ' + cards + ' cards')), 'all cards share the first backdrop again');
  await page.keyboard.press('Escape'); await settle(page);
  // the guide
  await page.click('#bdInfoBtn'); await page.waitForSelector('#bdHelpDlg[open]'); await settle(page);
  const guide = await page.textContent('#bdHelpDlg');
  assert.equal(await page.locator('#bdHelpDlg .bd-steps li').count(), 3, 'a 3-step guide');
  assert.ok(guide.includes('school logo on the backdrop once, and every card shows it'));
  assert.ok(await page.locator('#bdHelpDlg svg.bd-diagram').count() === 1);
  await shot('guide-retro');
  await page.click('#bdHelpDone'); await page.waitForSelector('#bdHelpDlg[open]', { state: 'hidden' }); assert.equal(await page.locator('#menuDlg[open]').count(), 1, 'the menu stays open under the guide');
  // old words are gone from the whole page
  const all = await page.evaluate(() => document.body.textContent);
  for (const old of ['Shared background', 'shared background', 'Card only', 'Parchment', 'Shared:']) assert.ok(!all.includes(old), 'old wording is gone: ' + old);
  await closeAll();

  // ---- every look, light and dark ----
  const ids = await page.evaluate(() => [...document.querySelectorAll('.look-tile')].map((b) => b.dataset.lookId));
  assert.equal(ids.length, 15);
  const bad = [];
  for (const id of ids) for (const scheme of ['light', 'dark']) {
    await setLook(id, scheme); await settle(page);
    const tag = id + '/' + scheme;
    const probe = () => page.evaluate(() => {
      const num = (s) => (String(s).match(/[\d.]+/g) || []).slice(0, 4).map(Number);
      const box = (sel) => { const e = document.querySelector(sel); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, r: r.right }; };
      const ink = (sel) => { const e = document.querySelector(sel); const cs = getComputedStyle(e); return { fg: num(cs.color), bg: num(cs.backgroundColor) }; };
      return { over: document.documentElement.scrollWidth > innerWidth + 1, seg1: box('#layerSeg [role=radio]:nth-child(1)'), seg2: box('#layerSeg [role=radio]:nth-child(2)'),
        done: box('#bdDone'), edit: box('#bdEditBtn'), banner: box('#bdBanner'), tip: box('#bdTip'),
        bannerInk: document.querySelector('#bdBanner').hidden ? null : ink('#bdBanner'), tipInk: document.querySelector('#bdTip').hidden ? null : ink('#bdTip'), segOver: document.getElementById('layerBar').scrollWidth > document.getElementById('layerBar').clientWidth + 1 };
    });
    let m = await probe();
    if (m.over) bad.push(tag + ': page scrolls sideways'); if (m.segOver) bad.push(tag + ': the switch bar overflows');
    for (const k of ['seg1', 'seg2', 'edit']) if (!m[k] || m[k].h < 43.5 || m[k].w < 43.5) bad.push(tag + ': ' + k + ' is smaller than 44px');
    if (m.tipInk) { const c = ratio(m.tipInk.fg, m.tipInk.bg.length > 3 && m.tipInk.bg[3] < 0.5 ? [255, 255, 255] : m.tipInk.bg); if (m.tipInk.bg[3] === undefined || m.tipInk.bg[3] > 0.5) if (c < 4.5) bad.push(tag + ': tip contrast ' + c.toFixed(2)); }
    await page.click(seg + ':nth-child(2)'); await settle(page);
    m = await probe();
    if (!m.banner) bad.push(tag + ': no banner'); else {
      if (m.over) bad.push(tag + ': page scrolls sideways (banner)');
      if (!m.done || m.done.h < 43.5 || m.done.w < 43.5) bad.push(tag + ': Done is smaller than 44px');
      if (m.banner.r > 391 || m.banner.l < -1) bad.push(tag + ': banner leaves the screen');
      const bgc = m.bannerInk.bg; if (bgc.length === 3 || bgc[3] > 0.5) { const c = ratio(m.bannerInk.fg, bgc); if (c < 4.5) bad.push(tag + ': banner contrast ' + c.toFixed(2)); }
    }
    if (!(await page.textContent('#bdBannerT')).includes('changes show on ' + cards + ' cards')) bad.push(tag + ': wrong card count');
    if (['retro', 'toy', 'terminal'].includes(id) && scheme === 'light') await shot('editing-backdrop-' + id);
    await page.click('#bdDone'); await settle(page);
    if (['retro', 'toy', 'terminal'].includes(id) && scheme === 'light') await shot('editing-card-' + id);
    if (await page.isVisible('#bdBanner')) bad.push(tag + ': Done did not hide the banner');
  }
  assert.equal(bad.length, 0, 'backdrop flow in all looks:\n' + [...new Set(bad)].slice(0, 30).join('\n'));
  await setLook('retro', 'light');
}
