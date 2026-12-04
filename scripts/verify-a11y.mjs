// axe-core on the main states (play, edit, menu, look sheet, sample picker, help) in three looks. Fails on serious or critical violations.
// Called from verify.mjs for each engine. Needs node_modules/axe-core (dev dependency).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const LOOKS = [['retro', 'Old Computer'], ['warm', 'Warm Paper'], ['glow', 'Midnight Glow']];
const gone = (page) => page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 });

async function scan(page, label, found) {
  const res = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, { resultTypes: ['violations'] });
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n')[1]) }));
  });
  for (const v of res) found.push(label + ' ' + v.impact + ' ' + v.id + ' ' + v.nodes.join(' | '));
}

export async function verifyA11y({ engine, mk, url, errors }) {
  const ctx = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'light' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('a11y ' + e.message));
  await page.goto(url); await page.waitForSelector('.obj');
  await page.addScriptTag({ content: AXE });
  const found = [];
  for (const [id, name] of LOOKS) {
    await page.click('#menuBtn'); await page.click('#lookBtn');
    await page.click('.look-tile[data-look-id="' + id + '"]');
    await scan(page, name + ' look sheet', found);
    await page.click('#lookDlg .btn.primary'); await page.waitForSelector('#menuDlg', { state: 'visible' });
    await scan(page, name + ' menu', found);
    await page.click('#menuDlg .btn.primary'); await gone(page);
    await scan(page, name + ' play', found);
    await page.click('#modeBtn'); await page.click('.obj:not(.dim) >> nth=0');
    await scan(page, name + ' edit', found);
    await page.click('#modeBtn');
    await page.click('#menuBtn'); await page.click('#sampleBtn'); await scan(page, name + ' sample picker', found);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await gone(page);
    await page.click('#helpBtn'); await scan(page, name + ' help', found);
    await page.keyboard.press('Escape'); await gone(page);
  }
  await ctx.close();
  assert.deepEqual(found, [], engine + ' axe serious/critical:\n' + found.join('\n'));
  console.log('a11y ok (' + engine + ', 3 looks x 6 states)');
}
