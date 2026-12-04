// The Actions builder inside the starters and app ideas: in 3 looks, the Props of the buttons on the first two cards of each of the 9 stacks
// show steps or the custom-script note (never an error), and in one app the step picker and its search sheet work.
// PLAYWRIGHT_CORE=<path> ENGINES=chromium CHROME=<path> node scripts/verify-actions-apps.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;
const STACKS = ['Quiz Maker', 'Mini Blog', 'Checklist', 'Calm Circle', 'Table for Many', 'Real Monthly Cost', 'Safe Ride Code', 'Think Twice Cart', 'Trip Phrases'];
const closeDlgs = async (page) => { for (let i = 0; i < 4; i++) { if (!(await page.evaluate(() => !!document.querySelector('dialog[open]')))) { await page.waitForTimeout(150); return; } await page.keyboard.press('Escape'); await page.waitForTimeout(60); } };

for (const engine of (process.env.ENGINES || 'chromium').split(',')) {
  const browser = await pw[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  const problems = []; let shown = 0, custom = 0;
  try {
    for (const look of ['retro', 'warm', 'neon']) {
      const o = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' };
      if (engine === 'firefox') { delete o.isMobile; delete o.hasTouch; }
      const ctx = await browser.newContext(o); const page = await ctx.newPage();
      page.on('pageerror', (e) => problems.push(look + ' pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.push(look + ' console ' + m.text()); });
      await page.goto(url); await page.waitForSelector('.obj'); await page.addScriptTag({ content: AXE });
      await page.click('#menuBtn'); await page.click('#lookBtn'); await page.click('.look-tile[data-look-id="' + look + '"]'); await closeDlgs(page);
      for (const name of STACKS) {
        await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="' + name + '"]');
        try { await page.waitForSelector('#msgDlg[open]', { timeout: 200 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
        await page.waitForFunction((n) => document.getElementById('title').textContent === n, name);
        await page.click('#modeBtn');
        for (let card = 0; card < 2; card++) {
          if (card) await page.click('#nextBtn');
          const n = await page.locator('.stage .obj[data-type="button"]:not(.dim):not(.hidden-obj)').count();
          for (const i of [0, Math.floor(n / 2), n - 1].filter((v, k, a) => v >= 0 && a.indexOf(v) === k)) {
            const sel = page.locator('.stage .obj[data-type="button"]:not(.dim):not(.hidden-obj)').nth(i); await sel.focus(); await page.keyboard.press('Enter'); await page.click('#propsBtn'); await page.waitForSelector('#propsDlg[open]');
            const state = await page.evaluate(() => ({ steps: document.querySelectorAll('#pActions .act-step').length, note: (document.querySelector('#pActions .act-note') || {}).textContent || '', err: [...document.querySelectorAll('#pActions .errors, #pActions .act-error')].map((e) => e.textContent).join(''), script: document.getElementById('pScript').value }));
            const label = look + ' ' + name + ' card ' + (card + 1) + ' button ' + i;
            if (!state.script.trim()) { /* no script: empty list */ } else if (state.steps > 0) shown++; else if (/custom script/.test(state.note)) custom++; else problems.push(label + ': neither steps nor the custom-script note');
            if (state.err.trim()) problems.push(label + ' shows an error: ' + state.err.slice(0, 80));
            await page.click('#pDone'); await page.waitForFunction(() => !document.querySelector('#propsDlg[open]')); await page.waitForTimeout(120);
          }
        }
        await page.click('#modeBtn');
      }
      // the step picker and its search inside an app stack
      await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="Calm Circle"]');
      try { await page.waitForSelector('#msgDlg[open]', { timeout: 200 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
      await page.click('#modeBtn'); const f = page.locator('.stage .obj[data-type="button"]:not(.dim):not(.hidden-obj)').first(); await f.focus(); await page.keyboard.press('Enter'); await page.click('#propsBtn'); await page.waitForSelector('#propsDlg[open]');
      await page.locator('#pActions .act-add').last().click(); await page.waitForSelector('dialog.act-sheet[open]');
      const search = page.locator('input[aria-label="Search steps"]');
      assert.ok((await search.boundingBox()).height >= 43.5, 'search box is 44 px tall in ' + look);
      await search.fill('sm');
      assert.equal((await page.locator('.act-sheet .act-opt .choice-label').first().textContent()).trim(), 'Show a message', look);
      const v = await page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id));
      for (const x of v) problems.push(look + ' axe on the step sheet in Calm Circle: ' + x);
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      await page.locator('dialog.act-sheet[open]').count().then(async (c) => { if (c) await page.keyboard.press('Escape'); });
      await closeDlgs(page);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll in ' + look);
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(engine + ': ' + shown + ' buttons show steps, ' + custom + ' show the custom-script note, ' + problems.length + ' problems');
  for (const p of [...new Set(problems)].slice(0, 40)) console.log('  ' + p);
  if (problems.length) process.exitCode = 1;
}
if (!process.exitCode) console.log('verify-actions-apps ok');
