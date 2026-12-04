// Browser check of the six app samples: four looks, widths 360 and 390, a scripted main flow per app, no overflow, no cut text,
// no console errors, no network, axe on the first card, and the exported single file reopening with empty storage.
// PLAYWRIGHT_CORE=<path> ENGINES=chromium CHROME=<path> node scripts/verify-apps.mjs   (SHOTS=1 saves phone screenshots to docs/screenshots/apps)
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;
const ENGINES = (process.env.ENGINES || 'chromium').split(',');
const LOOKS = [['retro', 'Old Computer'], ['warm', 'Warm Paper'], ['glow', 'Midnight Glow'], ['neon', 'Neon Command']];
const exact = (t) => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

// Each flow: a list of steps. ['click', text] | ['type', fieldLabel, value] | ['see', text]
const FLOWS = {
  'Calm Circle': [['click', 'Try it'], ['click', 'Thanks 3'], ['click', 'Next post'], ['click', 'Next post'], ['click', 'Next post'], ['click', 'Next post'], ['click', 'Next post'], ['see', 'You are all caught up. Go outside.'], ['click', 'See my time'], ['see', 'Today: 1 min'], ['click', '\u270E Post'], ['type', 'Message', 'Fresh bread today.'], ['click', 'Glad'], ['click', 'Post to my circle'], ['see', 'Shared with your circle']],
  'Table for Many': [['click', 'Try it'], ['click', 'Ana'], ['click', 'Pizza $11'], ['click', 'Same as last time'], ['click', 'Order for all'], ['see', 'Arriving in about']],
  'Real Monthly Cost': [['click', 'Try it'], ['click', 'Show my homes'], ['see', 'Elm St $1450. True cost $1670. Fits you.'], ['see', 'Lake View $1800. No: $300 over your rent'], ['star', 0], ['star', 1], ['click', '\u2605 Stars'], ['see', 'Best for you: Elm St']],
  'Safe Ride Code': [['click', 'Try it'], ['type', 'Pickup', 'Home'], ['type', 'Dropoff', 'Station'], ['click', 'Plus'], ['click', '3'], ['click', 'Check fare'], ['see', 'Each of 3 pays'], ['click', 'Book the ride'], ['see', 'Tell the driver:'], ['code'], ['click', 'Check code'], ['see', 'Verified. Right person.']],
  'Think Twice Cart': [['click', 'Try it'], ['click', 'Save and shop'], ['click', 'Kettle $25'], ['see', 'Added Kettle. $275 left.'], ['click', 'Headset $120'], ['click', 'Yes'], ['click', 'Sleep on it'], ['see', 'Come back tomorrow.'], ['click', 'Go to checkout'], ['see', 'You slept on 1 items']],
  'Trip Phrases': [['click', 'Try it'], ['click', 'Tap to reveal'], ['click', 'Got it'], ['click', 'Again'], ['click', '\u2630 Boxes'], ['see', 'My phrases and boxes']],
};

const results = [];
for (const engine of ENGINES) {
  const browser = await pw[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  const mk = (o) => { const c = { ...o }; if (engine === 'firefox') { delete c.isMobile; delete c.hasTouch; } return browser.newContext(c); };
  const problems = []; let checks = 0;
  try {
    for (const width of [360, 390]) {
      const ctx = await mk({ viewport: { width, height: width === 360 ? 740 : 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, acceptDownloads: true, reducedMotion: 'reduce' });
      const requests = [];
      await ctx.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); requests.push(u); return r.abort(); });
      const page = await ctx.newPage();
      const tag = () => engine + ' ' + width;
      page.on('pageerror', (e) => problems.push(tag() + ' pageerror ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') problems.push(tag() + ' console ' + m.text()); });
      await page.goto(url); await page.waitForSelector('.obj');
      await page.addScriptTag({ content: AXE });
      const layout = async (label) => {
        checks++;
        const r = await page.evaluate(() => {
          const bad = [];
          if (document.documentElement.scrollWidth > innerWidth) bad.push('sideways scroll');
          for (const e of document.querySelectorAll('.stage .o-text, .stage .o-button')) {
            if (!e.offsetParent && e.getClientRects().length === 0) continue;
            if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) bad.push('cut: ' + (e.textContent || '').slice(0, 40) + ' (' + e.scrollHeight + '>' + e.clientHeight + ')');
            const b = e.getBoundingClientRect(); const s = document.getElementById('stage').getBoundingClientRect();
            if (e.classList.contains('o-button') && (b.height < 43.5 || b.width < 43.5)) bad.push('small target: ' + e.textContent);
            if (b.right > s.right + 1 || b.left < s.left - 1) bad.push('outside card: ' + (e.textContent || '').slice(0, 30));
          }
          return bad;
        });
        for (const b of r) problems.push(tag() + ' ' + label + ' ' + b);
      };
      const clickBtn = async (text) => {
        const loc = page.locator('.stage .o-button').filter({ hasText: exact(text) }).locator('visible=true');
        const n = await loc.count();
        assert.ok(n >= 1, 'no button "' + text + '"');
        await loc.first().click();
      };
      for (const [lid, lname] of LOOKS) {
        await page.click('#menuBtn'); await page.click('#lookBtn'); await page.click('.look-tile[data-look-id="' + lid + '"]');
        await page.click('#lookDlg .btn.primary'); await page.click('#menuDlg .btn.primary');
        for (const app of Object.keys(FLOWS)) {
          await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="' + app + '"]');
          try { await page.waitForSelector('#msgDlg[open]', { timeout: 300 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
          await page.waitForFunction((n) => document.getElementById('title').textContent === n, app);
          const label = lname + ' ' + app;
          if (width === 390 && lid === 'retro') { // axe on the first card, once per app
            const v = await page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' ' + x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(',')));
            for (const x of v) problems.push(tag() + ' ' + label + ' axe ' + x);
          }
          // every card once
          const count = Number((await page.textContent('#counter')).split('/')[1]);
          for (let i = 0; i < count; i++) { await layout(label + ' card ' + (i + 1)); if (i < count - 1) await page.click('#nextBtn'); }
          await page.click('#nextBtn');
          for (const step of FLOWS[app]) {
            try {
              if (step[0] === 'click') await clickBtn(step[1]);
              else if (step[0] === 'type') await page.fill('input[aria-label="' + step[1] + '"], textarea[aria-label="' + step[1] + '"]', step[2]);
              else if (step[0] === 'star') await page.locator('.stage .o-button').filter({ hasText: /^[\u2606\u2605]$/ }).locator('visible=true').nth(step[1]).click();
              else if (step[0] === 'code') { const t = await page.locator('.stage .o-text').filter({ hasText: /^\d{4}$/ }).first().textContent().catch(() => ''); const code = t || ''; await clickBtn('Driver view'); await page.fill('input[aria-label="Code entry"]', code); }
              else if (step[0] === 'see') await page.waitForFunction((s) => [...document.querySelectorAll('.stage .o-text')].some((e) => e.textContent.includes(s)), step[1], { timeout: 2000 });
            } catch (e) { problems.push(tag() + ' ' + label + ' flow step ' + JSON.stringify(step) + ': ' + String(e.message).split('\n')[0]); break; }
            await layout(label + ' after ' + step[1]);
          }
          if (process.env.SHOTS && width === 390 && lid === 'warm') { mkdirSync(join(root, 'docs/screenshots/apps'), { recursive: true }); for (let i = 0; i < 9; i++) await page.click('#prevBtn'); await page.locator('button', { hasText: '\u00D7' }).first().click({ timeout: 500 }).catch(() => {}); await page.screenshot({ path: join(root, 'docs/screenshots/apps', app.toLowerCase().replace(/ /g, '-') + '.png') }); }
        }
      }
      assert.deepEqual(requests, [], 'network requests: ' + requests.join(' '));
      await ctx.close();
    }
    // exported single file reopens with empty storage
    const ctx = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
    const page = await ctx.newPage(); page.on('pageerror', (e) => problems.push('export pageerror ' + e.message));
    await page.goto(url); await page.waitForSelector('.obj');
    await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="Table for Many"]');
    try { await page.waitForSelector('#msgDlg[open]', { timeout: 300 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
    await page.locator('.stage .o-button').filter({ hasText: exact('Try it') }).click();
    await page.locator('.stage .o-button').filter({ hasText: exact('Ana') }).click(); await page.locator('.stage .o-button').filter({ hasText: exact('Pizza $11') }).click();
    await page.click('#menuBtn');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    const out = join(root, 'shots', 'apps'); mkdirSync(out, { recursive: true }); const file = join(out, 'table-' + engine + '.html'); await dl.saveAs(file);
    const c2 = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const req2 = [];
    await c2.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); req2.push(u); return r.abort(); });
    const p2 = await c2.newPage(); p2.on('pageerror', (e) => problems.push('reopened pageerror ' + e.message));
    await p2.goto(pathToFileURL(file).href); await p2.waitForSelector('.obj');
    assert.equal(await p2.textContent('#title'), 'Table for Many');
    await p2.locator('.stage .o-button').filter({ hasText: exact('Try it') }).click();
    await p2.waitForFunction(() => [...document.querySelectorAll('.o-text')].some((e) => e.textContent.includes('Ana $11')), null, { timeout: 3000 });
    await p2.locator('.stage .o-button').filter({ hasText: exact('Cy') }).click(); await p2.locator('.stage .o-button').filter({ hasText: exact('Tacos $7') }).click();
    await p2.waitForFunction(() => [...document.querySelectorAll('.o-text')].some((e) => e.textContent.includes('Cy $7')));
    assert.deepEqual(req2, []);
    checks++;
  } finally { await browser.close(); }
  console.log(engine + ': ' + checks + ' layout checks, ' + problems.length + ' problems');
  for (const p of [...new Set(problems.map((x) => x.replace(/ (card \d+|after .*?) (small|cut|outside|sideways)/, ' $2')))].slice(0, 80)) console.log('  ' + p);
  results.push(problems.length);
}
if (results.some((n) => n)) process.exit(1);
console.log('verify-apps ok');
