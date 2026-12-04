// (1) The sample picker with its 13 cards at 360 px wide in all 15 looks, light and dark: no sideways scroll, every card 44 px or taller, the last card
//     reachable by scrolling, axe clean. (2) Opening a stack asks first when there is unsaved work. (3) Every one of the 13 stacks exports to one HTML file
//     that opens from file:// with empty storage and the network blocked, at the first card with no errors.
// PLAYWRIGHT_CORE=<path> ENGINES=chromium CHROME=<path> node scripts/verify-picker-export.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;
const ALL = ['retro', 'boxes', 'grid', 'warm', 'gadget', 'glow', 'glass', 'neon', 'chunky', 'toy', 'sketch', 'collage', 'shiny', 'terminal', 'cinema'];
const DARK_ONLY = ['glow', 'neon', 'terminal'];

const closeDlgs = async (page) => { for (let i = 0; i < 5; i++) { if (!(await page.evaluate(() => !!document.querySelector('dialog[open]')))) { await page.waitForTimeout(150); return; } await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };

for (const engine of (process.env.ENGINES || 'chromium').split(',')) {
  const browser = await pw[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  const mk = (o) => { const c = { ...o }; if (engine === 'firefox') { delete c.isMobile; delete c.hasTouch; } return browser.newContext(c); };
  const problems = []; let exported = 0, pickers = 0;
  try {
    const ctx = await mk({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); page.on('pageerror', (e) => problems.push('pageerror ' + e.message));
    await page.goto(url); await page.waitForSelector('.obj'); await page.addScriptTag({ content: AXE });
    for (const l of ALL) for (const scheme of DARK_ONLY.includes(l) ? ['dark'] : ['light', 'dark']) {
      await page.evaluate(([id, s]) => { document.documentElement.dataset.look = id; document.documentElement.dataset.scheme = s; }, [l, scheme]);
      await page.click('#menuBtn'); await page.click('#sampleBtn'); pickers++;
      const r = await page.evaluate(async () => {
        const d = document.getElementById('sampleDlg'), body = d.querySelector('.dlg-body'), bad = [];
        const cards = [...d.querySelectorAll('.sample-card')]; if (cards.length !== 13) bad.push('cards ' + cards.length);
        if (body.scrollWidth > body.clientWidth + 1) bad.push('sideways scroll');
        for (const c of cards) { const b = c.getBoundingClientRect(); if (b.height < 43.5 || b.width < 43.5) bad.push('small card ' + c.dataset.sample); if (c.scrollWidth > c.clientWidth + 1) bad.push('cut card ' + c.dataset.sample); }
        body.scrollTop = 99999; await new Promise((r) => setTimeout(r, 50));
        const last = cards[cards.length - 1].getBoundingClientRect(), bb = body.getBoundingClientRect();
        if (last.bottom > bb.bottom + 1 || last.top < bb.top - 1) bad.push('last card not fully reachable by scrolling');
        const ax = (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => 'axe ' + x.id);
        return bad.concat(ax);
      });
      for (const b of r) problems.push(l + '/' + scheme + ' picker: ' + b);
      await closeDlgs(page);
    }
    // unsaved work is confirmed before a stack replaces it
    await page.click('#modeBtn'); await page.click('[data-add=text]'); await page.click('#modeBtn');
    for (const name of ['Quiz Maker', 'Calm Circle']) {
      const before = await page.textContent('#title');
      await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="' + name + '"]');
      try { await page.waitForSelector('#msgDlg[open]', { timeout: 1500 }); } catch (e) { problems.push('no confirm before opening ' + name); continue; }
      assert.ok((await page.textContent('#msgText')).includes('not exported'));
      await page.click('#msgCancel'); if ((await page.textContent('#title')) !== before) problems.push('cancel did not keep the stack for ' + name);
      await closeDlgs(page);
    }
    await ctx.close();
    // export of every stack
    const out = join(root, 'shots', 'export-all'); mkdirSync(out, { recursive: true });
    const c1 = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true }); const p1 = await c1.newPage();
    await p1.goto(url); await p1.waitForSelector('.obj');
    const names = await (async () => { await p1.click('#menuBtn'); await p1.click('#sampleBtn'); const n = await p1.$$eval('.sample-card', (e) => e.map((x) => x.dataset.sample)); await closeDlgs(p1); return n; })();
    for (const name of names) {
      await p1.click('#menuBtn'); await p1.click('#sampleBtn'); await p1.click('.sample-card[data-sample="' + name + '"]');
      try { await p1.waitForSelector('#msgDlg[open]', { timeout: 200 }); await p1.click('#msgOk'); } catch (e) { /* no confirm */ }
      await p1.waitForFunction((n) => document.getElementById('title').textContent === n, name);
      const count = await p1.textContent('#counter');
      await p1.click('#menuBtn'); const [dl] = await Promise.all([p1.waitForEvent('download'), p1.click('#exportBtn')]);
      const file = join(out, name.replace(/ /g, '-') + '-' + engine + '.html'); await dl.saveAs(file);
      if (await p1.isVisible('#menuDlg')) await p1.click('#menuDlg .btn.primary');
      const c2 = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const req = [];
      await c2.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); req.push(u); return r.abort(); });
      const p2 = await c2.newPage(); p2.on('pageerror', (e) => problems.push(name + ' exported pageerror ' + e.message)); p2.on('console', (m) => { if (m.type() === 'error') problems.push(name + ' exported console ' + m.text()); });
      await p2.goto(pathToFileURL(file).href); await p2.waitForSelector('.obj');
      if ((await p2.textContent('#title')) !== name) problems.push(name + ' exported title ' + (await p2.textContent('#title')));
      if ((await p2.textContent('#counter')).replace(/\s/g, '').split('/')[1] !== count.replace(/\s/g, '').split('/')[1]) problems.push(name + ' exported card count differs');
      if (!(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth))) problems.push(name + ' exported: sideways scroll');
      if (req.length) problems.push(name + ' exported made requests ' + req.join(' '));
      exported++; await c2.close();
    }
  } finally { await browser.close(); }
  console.log(engine + ': ' + pickers + ' picker views at 360, ' + exported + ' exports reopened, ' + problems.length + ' problems');
  for (const p of [...new Set(problems)].slice(0, 40)) console.log('  ' + p);
  if (problems.length) process.exitCode = 1;
}
if (!process.exitCode) console.log('verify-picker-export ok');
