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

  // ---- the switch lives in the bottom bar; no banner, no Done, no top bar ----
  const seg = '#layerSeg [role=radio]';
  assert.ok(await page.isVisible('#layerSeg'), 'the switch shows in edit mode');
  assert.equal(await page.locator('nav.bottom #layerSeg').count(), 1, 'the switch is inside the bottom bar');
  assert.equal(await page.locator('#bdBanner, #bdDone, #layerBar, #bdBannerT').count(), 0, 'banner, Done and top switch bar are gone');
  assert.equal(await page.getAttribute('#layerSeg', 'role'), null);
  assert.equal(await page.getAttribute('#layerSeg [role=radiogroup]', 'aria-label'), 'What am I editing?');
  assert.equal((await page.textContent(seg + ':nth-child(1)')).trim(), 'This card');
  assert.equal((await page.textContent(seg + ':nth-child(2)')).trim(), 'Backdrop');
  assert.ok((await page.getAttribute(seg + ':nth-child(1)', 'aria-label')).includes('Faded things come from the backdrop'), 'the faded-things tip lives in the toggle label');
  assert.equal(await page.isVisible('#bdTip'), false, 'no persistent tip bar');
  await page.click('#modeBtn'); assert.equal(await page.isVisible('#layerSeg'), false, 'the switch hides in play mode'); await page.click('#modeBtn');

  // ---- faded backdrop things: not selectable; a tap offers the shortcut ----
  assert.ok(await page.locator('.obj.from-bd').count() >= 1, 'backdrop things are drawn faded');
  assert.equal(await page.locator('.obj.from-bd.sel').count(), 0);
  await page.locator('.obj.from-bd').first().click();
  assert.equal(await page.locator('.obj.sel').count(), 0, 'a faded thing is not selected by a tap');
  assert.ok(await page.isVisible('#bdTip'), 'the shortcut shows after the tap');
  assert.ok((await page.textContent('#bdTip')).includes('is on the backdrop'));
  assert.equal(await page.locator('.obj.from-bd [data-x], .obj.from-bd .handle').count(), 0, 'no resize handle on a faded thing');
  await page.click('#bdEditBtn');
  assert.equal(await page.isVisible('#bdTip'), false, 'the shortcut goes away');
  assert.equal(await page.getAttribute(seg + ':nth-child(2)', 'aria-checked'), 'true', 'the shortcut opens the backdrop');
  assert.equal(await page.locator('.obj.sel:not(.dim)').count(), 1, 'the thing you tapped is now selected');

  // ---- backdrop: card things are faded and not selectable; the same toggle goes back; keyboard works ----
  assert.ok(await page.locator('.obj.dim:not(.from-bd)').count() >= 1, "this card's own things are faded");
  await page.mouse.click(1, 1);
  await page.locator('.obj.dim:not(.from-bd)').first().click({ force: true }); await settle(page);
  assert.equal(await page.locator('.obj.sel.dim').count(), 0, "this card's things are not selectable while editing the backdrop");
  await page.focus(seg + ':nth-child(2)'); await page.keyboard.press('ArrowLeft'); await settle(page);
  assert.equal(await page.getAttribute(seg + ':nth-child(1)', 'aria-checked'), 'true', 'arrow key switches back to the card');
  await page.click(seg + ':nth-child(2)'); await page.click(seg + ':nth-child(1)');
  assert.equal(await page.getAttribute(seg + ':nth-child(1)', 'aria-checked'), 'true', 'the same toggle returns to the card');
  assert.ok(await page.locator('.obj.from-bd').count() >= 1);
  assert.equal(await page.locator('#layerSeg .choice-check').count(), 0, 'no check mark in the toggle');
  const st = (n) => page.locator(seg + ':nth-child(' + n + ')').evaluate((e) => { const c = getComputedStyle(e), l = getComputedStyle(e.querySelector('.choice-label')); return { fw: c.fontWeight, sh: c.boxShadow, ul: l.textDecorationLine, bg: c.backgroundColor, ink: c.color }; });
  const on = await st(1), off = await st(2);
  assert.ok(on.fw !== off.fw && on.sh !== off.sh && on.ul !== off.ul, 'chosen option differs in weight, ring and underline');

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
  const bad = [];
  const probe = () => page.evaluate(() => {
    const box = (sel) => { const e = document.querySelector(sel); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, r: r.right }; };
    const bar = document.querySelector('nav.bottom');
    return { over: document.documentElement.scrollWidth > innerWidth + 1, barOver: bar.scrollWidth > bar.clientWidth + 1, vw: innerWidth,
      seg1: box('#layerSeg [role=radio]:nth-child(1)'), seg2: box('#layerSeg [role=radio]:nth-child(2)'), prev: box('#prevBtn'), next: box('#nextBtn'), counter: box('#counter'), seg: box('#layerSeg'), nav: box('.cardnav'),
      navMid: (() => { const n = document.querySelector('.cardnav').getBoundingClientRect(); return (n.left + n.right) / 2 - (bar.getBoundingClientRect().left + bar.getBoundingClientRect().right) / 2; })(),
      sty: [1, 2].map((i) => {
        const e = document.querySelector('#layerSeg [role=radio]:nth-child(' + i + ')'); if (!e) return null;
        // the fill you see: the first ancestor color that is not see-through, with the see-through ones laid over it
        const stack = []; for (let n = e; n; n = n.parentElement) { const v = (getComputedStyle(n).backgroundColor.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); const a = v.length > 3 ? v[3] : 1; stack.push([v[0], v[1], v[2], a]); if (a >= 1) break; }
        let bg = [255, 255, 255]; for (const [r, g, b, a] of stack.reverse()) bg = [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)];
        const sh = getComputedStyle(e).boxShadow, ring = sh && sh !== 'none' && !sh.includes('inset') ? (sh.match(/rgba?\([^)]*\)/) || [null])[0] : null;
        return { bg: 'rgb(' + bg.join(',') + ')', ink: getComputedStyle(e).color, on: e.getAttribute('aria-checked') === 'true', ring };
      }),
      segClip: [...document.querySelectorAll('#layerSeg .choice-label')].some((e) => e.scrollWidth > e.clientWidth + 1) };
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
      for (const which of [1, 2]) {
        await page.click(seg + ':nth-child(' + which + ')'); await settle(page);
        const m = await probe();
        if (m.over) bad.push(tag + ': page scrolls sideways'); if (m.barOver) bad.push(tag + ': the bottom bar overflows'); if (m.segClip) bad.push(tag + ': a toggle label is cut off');
        for (const k of ['seg1', 'seg2', 'prev', 'next']) if (!m[k] || m[k].h < 43.5 || m[k].w < 43.5) bad.push(tag + ': ' + k + ' is smaller than 44px');
        if (m.seg && (m.seg.r > width + 0.5 || m.seg.l < -0.5)) bad.push(tag + ': the toggle leaves the screen');
        if (m.seg && m.nav && m.seg.r > m.nav.l - 2) bad.push(tag + ': the toggle touches the card arrows');
        if (Math.abs(m.navMid) > 2) bad.push(tag + ': edit mode navigator is ' + m.navMid.toFixed(1) + 'px off center');
        const [a, b] = m.sty, o = a.on ? a : b, u = a.on ? b : a;
        // the chosen one must stand out by at least 3:1: by its fill, or by its outer ring (the bar's text color) against the other segment
        const fillR = ratio(num(o.bg), num(u.bg)), ringR = o.ring ? ratio(num(o.ring), num(u.bg)) : 0;
        if (Math.max(fillR, ringR) < 3) bad.push(tag + ': chosen vs other segment ' + fillR.toFixed(2) + ':1 fill, ' + ringR.toFixed(2) + ':1 ring');
        if (ratio(num(o.ink), num(o.bg)) < 4.5 || ratio(num(u.ink), num(u.bg)) < 4.5) bad.push(tag + ': toggle label contrast under 4.5:1');
        if (m.counter && m.next && m.counter.r > m.next.l + 0.5) bad.push(tag + ': the counter overlaps the next button');
      }
      if (width === 390 && ['retro', 'toy', 'terminal'].includes(id) && scheme === 'light') {
        await page.click(seg + ':nth-child(2)'); await settle(page); await shot('editing-backdrop-' + id);
        await page.click(seg + ':nth-child(1)'); await settle(page); await shot('editing-card-' + id);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(bad.length, 0, 'backdrop flow in all looks:\n' + [...new Set(bad)].slice(0, 30).join('\n'));
  await setLook('retro', 'light');
}
