// Browser checks for the Backdrop flow, at 390x844. Called from verify-ui.mjs for each engine.
//  - new wording is on screen (and the old wording is gone), the info guide opens
//  - the card arrows sit in the exact center of the bottom bar (edit and play); the toggle is on the left, no check mark
//  - 'What am I editing?' toggle sits in the bottom bar and switches layers (mouse and keyboard); no banner, no Done
//  - faded things are not selectable, tapping one offers the Edit backdrop shortcut, delete moves cards to another backdrop
//  - in all 15 looks, light and dark, at 360 and 390: no sideways scroll, no overflow, targets >= 44px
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

  // ---- one flip button in the bottom bar; no banner, no Done, no top bar ----
  const btn = '#layerBtn';
  const layerOf = () => page.evaluate(() => document.querySelector('#layerBtn').dataset.layer);
  const label = async () => (await page.textContent(btn)).trim();
  assert.ok(await page.isVisible(btn), 'the button shows in edit mode');
  assert.equal(await page.locator('nav.bottom ' + btn).count(), 1, 'the button is inside the bottom bar');
  assert.equal(await page.locator('#bdBanner, #bdDone, #layerBar, #bdBannerT, #layerSeg').count(), 0, 'banner, Done, top switch bar and the old pair are gone');
  assert.equal(await page.locator(btn + ' svg').count(), 1, 'one small icon');
  assert.equal(await label(), 'Card'); assert.equal(await page.getAttribute(btn, 'aria-label'), 'Editing: Card. Tap to edit the backdrop');
  assert.equal(await page.getAttribute(btn, 'title'), 'Editing: Card. Tap to edit the backdrop');
  assert.equal(await page.isVisible('#bdTip'), false, 'no persistent tip bar');
  await page.click('#modeBtn'); assert.equal(await page.isVisible(btn), false, 'the button hides in play mode'); await page.click('#modeBtn');

  // ---- faded backdrop things: not selectable; a tap offers the shortcut, which flips the button ----
  assert.ok(await page.locator('.obj.from-bd').count() >= 1, 'backdrop things are drawn faded');
  assert.equal(await page.locator('.obj.from-bd.sel').count(), 0);
  await page.locator('.obj.from-bd').first().click();
  assert.equal(await page.locator('.obj.sel').count(), 0, 'a faded thing is not selected by a tap');
  assert.ok(await page.isVisible('#bdTip'), 'the shortcut shows after the tap');
  assert.ok((await page.textContent('#bdTip')).includes('is on the backdrop'));
  assert.equal(await page.locator('.obj.from-bd [data-x], .obj.from-bd .handle').count(), 0, 'no resize handle on a faded thing');
  await page.click('#bdEditBtn');
  assert.equal(await page.isVisible('#bdTip'), false, 'the shortcut goes away');
  assert.equal(await layerOf(), 'bg', 'the shortcut flips the button to the backdrop'); assert.equal(await label(), 'Backdrop');
  assert.equal(await page.getAttribute(btn, 'aria-label'), 'Editing: Backdrop. Tap to edit the card');
  assert.equal(await page.locator('.obj.sel:not(.dim)').count(), 1, 'the thing you tapped is now selected');

  // ---- backdrop: card things are faded and not selectable; the same button goes back; keyboard works ----
  assert.ok(await page.locator('.obj.dim:not(.from-bd)').count() >= 1, "this card's own things are faded");
  await page.mouse.click(1, 1);
  await page.locator('.obj.dim:not(.from-bd)').first().click({ force: true }); await settle(page);
  assert.equal(await page.locator('.obj.sel.dim').count(), 0, "this card's things are not selectable while editing the backdrop");
  await page.focus(btn); await page.keyboard.press('Enter'); await settle(page);
  assert.equal(await layerOf(), 'card', 'Enter flips back to the card'); assert.equal(await label(), 'Card');
  await page.focus(btn); await page.keyboard.press(' '); await settle(page);
  assert.equal(await layerOf(), 'bg', 'Space flips to the backdrop');
  assert.equal(await page.locator('.obj.from-bd').count(), 0, 'no faded backdrop things while editing the backdrop'); assert.ok(await page.locator('.obj.dim').count() >= 1, 'card things are faded while editing the backdrop');
  await page.click(btn); await settle(page);
  assert.equal(await layerOf(), 'card', 'tapping again returns to the card');
  assert.ok(await page.locator('.obj.from-bd').count() >= 1);
  assert.equal(await page.locator('#layerBtn .choice-check').count(), 0, 'no check mark');
  const st = async () => page.locator(btn).evaluate((e) => ({ ul: getComputedStyle(e.querySelector('.layer-name')).textDecorationLine, bg: getComputedStyle(e).backgroundColor }));
  const offS = await st(); await page.click(btn); const onS = await st(); await page.click(btn);
  assert.equal(offS.ul, 'none'); assert.equal(onS.ul, 'none', 'no underline');
  assert.notEqual(offS.bg, onS.bg, 'the two states look different');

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

  // ---- every look, light and dark, at 360 and 390 ----
  const ids = await page.evaluate(() => [...document.querySelectorAll('.look-tile')].map((b) => b.dataset.lookId));
  assert.equal(ids.length, 15);
  const bad = []; const widths = new Set();
  const probe = () => page.evaluate(() => {
    const box = (sel) => { const e = document.querySelector(sel); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, r: r.right }; };
    const bar = document.querySelector('nav.bottom');
    const e = document.querySelector('#layerBtn');
    const stack = []; if (e) for (let n = e; n; n = n.parentElement) { const v = (getComputedStyle(n).backgroundColor.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); const a = v.length > 3 ? v[3] : 1; stack.push([v[0], v[1], v[2], a]); if (a >= 1) break; }
    let bg = [255, 255, 255]; for (const [r, g, b, a] of stack.reverse()) bg = [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)];
    const n = document.querySelector('.cardnav').getBoundingClientRect(), br = bar.getBoundingClientRect(), lb = e && e.getBoundingClientRect();
    return { over: document.documentElement.scrollWidth > innerWidth + 1, barOver: bar.scrollWidth > bar.clientWidth + 1, vw: innerWidth,
      btn: box('#layerBtn'), barR: br.right, padR: parseFloat(getComputedStyle(bar).paddingRight), prev: box('#prevBtn'), next: box('#nextBtn'), counter: box('#counter'), nav: box('.cardnav'),
      pads: ['#layerBtn', '#prevBtn', '#nextBtn'].map((q) => { const b = document.querySelector(q); if (!b || b.hidden) return null; const br2 = b.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(b); const kids = [...b.children].map((c) => c.getBoundingClientRect()); const cr = kids.length ? kids : [rg.getBoundingClientRect()]; const l = Math.min(...cr.map((r) => r.left)), r = Math.max(...cr.map((r) => r.right)), t = Math.min(...cr.map((r) => r.top)), bt = Math.max(...cr.map((r) => r.bottom)); const ic = b.querySelector('svg'), lb = b.querySelector('.layer-name'); const lab = lb ? lb.getBoundingClientRect() : null; return { q, left: l - br2.left, right: br2.right - r, top: t - br2.top, bottom: br2.bottom - bt, gap: ic && lab ? lab.left - ic.getBoundingClientRect().right : 99, clip: b.scrollWidth > b.clientWidth + 1 || (lb ? lb.scrollWidth > lb.clientWidth + 1 : false), fs: parseFloat(getComputedStyle(lb || b).fontSize) }; }),
      navMid: (n.left + n.right) / 2 - (br.left + br.right) / 2,
      oneLine: e ? e.getClientRects().length === 1 && lb.height < 60 && e.querySelector('.layer-name').getBoundingClientRect().height < 24 : true,
      cut: e ? e.scrollWidth > e.clientWidth + 1 : false,
      sty: e ? { bg: 'rgb(' + bg.join(',') + ')', ink: getComputedStyle(e).color } : null };
  });
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 }); await settle(page);
    for (const id of ids) for (const scheme of ['light', 'dark']) {
      await setLook(id, scheme); await settle(page);
      const tag = id + '/' + scheme + '/' + width;
      // play mode: the toggle is hidden and the navigator is still centered
      await page.click('#modeBtn'); await settle(page);
      const pm = await probe();
      if (Math.abs(pm.navMid) > 2) bad.push(tag + ': play mode navigator is ' + pm.navMid.toFixed(1) + 'px off center');
      await page.click('#modeBtn'); await settle(page);
      for (const want of ['bg', 'card']) {
        await page.click(btn); await settle(page);
        assert.equal(await layerOf(), want, tag + ': the button flips');
        const m = await probe();
        if (m.over) bad.push(tag + '/' + want + ': page scrolls sideways'); if (m.barOver) bad.push(tag + '/' + want + ': the bottom bar overflows'); if (m.cut || !m.oneLine) bad.push(tag + '/' + want + ': the button label wraps or is cut off');
        for (const k of ['btn', 'prev', 'next']) if (!m[k] || m[k].h < 43.5 || m[k].w < 43.5) bad.push(tag + ': ' + k + ' is smaller than 44px');
        if (m.btn && (m.btn.r > width + 0.5 || m.btn.l < -0.5)) bad.push(tag + ': the button leaves the screen');
        if (m.btn && m.nav && m.btn.l < m.nav.r + 2) bad.push(tag + '/' + want + ': the button touches the card arrows');
        widths.add(m.btn.w); if (Math.abs(m.btn.h - 44) > 0.5) bad.push(tag + '/' + want + ': the button is not 44px high (' + m.btn.h + ')');
        for (const p of m.pads) if (p) {
          if (p.left < 12 - 0.5 || p.right < 12 - 0.5) bad.push(tag + '/' + want + ': ' + p.q + ' side padding ' + p.left.toFixed(1) + '/' + p.right.toFixed(1) + ' is under 12px');
          if (p.top < 8 - 0.5 || p.bottom < 8 - 0.5) bad.push(tag + '/' + want + ': ' + p.q + ' top/bottom padding is under 8px');
          if (p.gap < 6 - 0.5) bad.push(tag + '/' + want + ': icon to label gap ' + p.gap.toFixed(1) + ' is under 6px');
          if (p.clip) bad.push(tag + '/' + want + ': ' + p.q + ' content is clipped');
          if (p.q === '#layerBtn' && p.fs < 11) bad.push(tag + ': label under 11px');
        }
        if (m.prev && m.nav && m.prev.r > m.nav.r) bad.push(tag + ': arrow outside navigator');
        if (m.btn && m.nav && m.btn.l - m.nav.r < 8 - 0.5) bad.push(tag + '/' + want + ': less than 8px between button and arrows');
        if (m.btn && m.barR - m.btn.r < 8 - 0.5) bad.push(tag + '/' + want + ': less than 8px between button and bar edge');
        if (m.btn && m.btn.r > m.barR - m.padR + 0.5) bad.push(tag + '/' + want + ': the button leaves the bar padding');
        if (Math.abs(m.navMid) > 2) bad.push(tag + '/' + want + ': edit mode navigator is ' + m.navMid.toFixed(1) + 'px off center');
        if (ratio(num(m.sty.ink), num(m.sty.bg)) < 4.5) bad.push(tag + '/' + want + ': button label contrast under 4.5:1');
        if (m.counter && m.next && m.counter.r > m.next.l + 0.5) bad.push(tag + ': the counter overlaps the next button');
      }
      if (width === 390 && ['retro', 'toy', 'terminal'].includes(id) && scheme === 'light') {
        await page.click(btn); await settle(page); await shot('editing-backdrop-' + id);
        await page.click(btn); await settle(page); await shot('editing-card-' + id);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (widths.size !== 1) bad.push('the button width differs between states or looks: ' + [...widths].join(', '));
  assert.equal(bad.length, 0, 'backdrop flow in all looks:\n' + [...new Set(bad)].slice(0, 30).join('\n'));
  await setLook('retro', 'light');
}
