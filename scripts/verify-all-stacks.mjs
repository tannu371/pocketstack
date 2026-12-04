// Opens EVERY built-in stack (samples, starters, app ideas) in every look, light and dark, and checks the first two cards of each:
// no sideways scroll, no cut text, no control under 44px, no console errors, no network, text contrast of 4.5:1 (3:1 for large text) measured from pixels.
// LEVEL=full (default): 15 looks x light/dark at 390, 3 looks at 360, and the Tomato and Ocean accents. LEVEL=lite: 15 looks at 390 only.
// PLAYWRIGHT_CORE=<path> ENGINES=chromium CHROME=<path> node scripts/verify-all-stacks.mjs
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collect, score, HELPERS, HIDE } from './contrast-audit.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;
const ENGINES = (process.env.ENGINES || 'chromium').split(',');
const LEVEL = process.env.LEVEL || 'full';
const DARK_ONLY = ['glow', 'neon', 'terminal'];

for (const engine of ENGINES) {
  const browser = await pw[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  const problems = new Set(); let checks = 0, texts = 0, stacks = 0, artifacts = 0;
  try {
    const run = async (width, accent, looks) => {
      const o = { viewport: { width, height: width === 360 ? 740 : 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' };
      if (engine === 'firefox') { delete o.isMobile; delete o.hasTouch; }
      const ctx = await browser.newContext(o); const requests = [];
      await ctx.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); requests.push(u); return r.abort(); });
      const page = await ctx.newPage(); let tag = '';
      page.on('pageerror', (e) => problems.add(tag + ' pageerror ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') problems.add(tag + ' console ' + m.text()); });
      await page.goto(url); await page.waitForSelector('.obj'); await page.addScriptTag({ content: HELPERS });
      if (accent) { await page.click('#menuBtn'); await page.click('#lookBtn'); await page.click('.swatch[aria-label="' + accent + '"]'); await page.click('#lookDlg .btn.primary'); await page.click('#menuDlg .btn.primary'); }
      await page.click('#menuBtn'); await page.click('#sampleBtn');
      const names = await page.$$eval('.sample-card', (els) => els.map((e) => e.dataset.sample)); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
      if (names.length !== 13) problems.add('expected 13 stacks, found ' + names.length);
      for (const l of looks) for (const scheme of DARK_ONLY.includes(l) ? ['dark'] : ['light', 'dark']) {
        await page.evaluate(([id, s]) => { document.documentElement.dataset.look = id; document.documentElement.dataset.scheme = s; }, [l, scheme]);
        for (const name of names) {
          await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="' + name + '"]');
          try { await page.waitForSelector('#msgDlg[open]', { timeout: 200 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
          await page.waitForFunction((n) => document.getElementById('title').textContent === n, name); stacks++;
          for (let card = 0; card < 2; card++) {
            if (card) await page.click('#nextBtn');
            tag = engine + ' ' + width + ' ' + l + '/' + scheme + (accent ? '/' + accent : '') + ' ' + name + ' card ' + (card + 1);
            checks++;
            const bad = await page.evaluate(() => {
              const out = []; const st = document.getElementById('stage').getBoundingClientRect();
              if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll');
              for (const e of document.querySelectorAll('.stage .o-text, .stage .o-button, .stage input, .stage textarea')) {
                if (e.closest('.hidden-obj') || e.getClientRects().length === 0) continue;
                const b = e.getBoundingClientRect(); const t = (e.textContent || e.getAttribute('aria-label') || '').slice(0, 30);
                if (e.tagName !== 'INPUT' && e.tagName !== 'TEXTAREA' && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) out.push('cut: ' + t);
                if (!e.classList.contains('o-text') && (b.height < 43.5 || b.width < 43.5)) out.push('control under 44px: ' + t + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
                if (e.classList.contains('o-button') && !/\p{L}{2}/u.test(e.textContent) && !e.getAttribute('aria-label')) out.push('button with no letters and no accessible name: ' + t);
                if (b.right > st.right + 1 || b.left < st.left - 1) out.push('outside card: ' + t);
              }
              return out;
            });
            for (const b of bad) problems.add(tag + ' ' + b);
            const targets = await page.evaluate(collect, '.stage .o-button, .stage .o-text');
            const h = await page.addStyleTag({ content: HIDE }); const buf = await page.screenshot(); await h.evaluate((n) => n.remove());
            const res = await page.evaluate(score, { b64: buf.toString('base64'), targets }); texts += res.length;
            for (const r of res) {
              if (r.ratio === null) continue;
              if (r.ratio < 1.2) { artifacts++; continue; } // a symbol glyph the font fallback paints even when text is transparent: not measurable here
              const large = r.size >= 24 || (r.size >= 18.66 && r.weight >= 700);
              if (r.ratio < (large ? 3 : 4.5)) problems.add(tag + ' contrast ' + r.ratio.toFixed(2) + ' ' + r.name);
            }
          }
        }
      }
      if (requests.length) problems.add('network requests: ' + requests.join(' '));
      await ctx.close();
    };
    const ALL = ['retro', 'boxes', 'grid', 'warm', 'gadget', 'glow', 'glass', 'neon', 'chunky', 'toy', 'sketch', 'collage', 'shiny', 'terminal', 'cinema'];
    await run(390, '', process.env.LOOKS ? process.env.LOOKS.split(',') : ALL);
    if (LEVEL === 'full') { await run(360, '', ['retro', 'warm', 'neon']); await run(390, 'Tomato', ALL); await run(390, 'Ocean', ALL); }
  } finally { await browser.close(); }
  console.log(engine + ' (' + LEVEL + '): ' + stacks + ' stack openings, ' + checks + ' card checks, ' + texts + ' texts measured (' + artifacts + ' symbol-glyph texts not measurable), ' + problems.size + ' problems');
  for (const p of [...problems].slice(0, +(process.env.SHOW || 80))) console.log('  ' + p);
  if (problems.size) process.exitCode = 1;
}
if (!process.exitCode) console.log('verify-all-stacks ok');
