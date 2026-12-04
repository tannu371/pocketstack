// Plays each starter (Quiz Maker, Mini Blog, Checklist) in three looks at 360 and 390 wide: no sideways scroll, no cut text,
// no console errors, axe clean on the first card, then the exported file opens offline with empty storage and works.
// Called from verify.mjs for each engine.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const LOOKS = ['retro', 'warm', 'neon'];
const btn = (page, name) => page.getByRole('button', { name, exact: true });

// Each play-through returns when it has proved the starter works. `check` is called after every step.
const PLAYS = {
  'Quiz Maker': async (page, check) => {
    const run = async (answers) => {
      for (let i = 0; i < 5; i++) {
        await page.waitForSelector('.o-text:has-text("' + (i + 1) + ' of 5")');
        await btn(page, answers[i]).click(); await check('answer ' + (i + 1));
        await page.waitForSelector('.o-text:has-text("' + (answers.right ? 'Correct' : 'Not quite') + '")');
        await btn(page, i === 4 ? 'Finish' : 'Next').click();
      }
    };
    const right = ['Paris', 'Seven', 'Mango', 'Sunlight', 'Earth']; right.right = true;
    await run(right); await page.waitForSelector('.o-text:has-text("You scored 5 of 5")'); await check('result 5');
    await btn(page, 'Try again').click(); await page.waitForSelector('.o-text:has-text("1 of 5")');
    await run(['Rome', 'Six', 'Carrot', 'Plastic', 'Mars']); await page.waitForSelector('.o-text:has-text("You scored 0 of 5")'); await check('result 0');
    await btn(page, 'Try again').click(); await page.waitForSelector('.o-text:has-text("1 of 5")');
    await btn(page, 'Paris').click(); await btn(page, 'Paris').click(); await btn(page, 'Rome').click();
    await page.waitForSelector('.o-text:has-text("Already answered")'); await btn(page, 'Next').click();
    for (const a of ['Seven', 'Mango', 'Sunlight', 'Earth']) { await btn(page, a).click(); await btn(page, a === 'Earth' ? 'Finish' : 'Next').click(); }
    await page.waitForSelector('.o-text:has-text("You scored 5 of 5")');
  },
  'Mini Blog': async (page, check) => {
    await btn(page, 'Post 1: First steps').click(); await page.waitForSelector('.o-image, img'); await check('post 1');
    assert.ok(await page.locator('.o-text:has-text("first stack")').count());
    await btn(page, 'Back').click(); await btn(page, 'Post 2: A rainy day').click(); await check('post 2');
    assert.ok(await page.locator('.o-text:has-text("rained")').count());
    await btn(page, 'Home').click(); await btn(page, 'About me').click(); await check('about');
    assert.ok(await page.locator('.o-text:has-text("My name is Sam")').count());
    await btn(page, 'Home').click(); await page.waitForSelector('.o-text:has-text("Hello, I am Sam")');
  },
  'Checklist': async (page, check) => {
    await page.waitForSelector('.o-text:has-text("Done: 0 of 6")');
    assert.equal(await page.locator('.o-button[aria-pressed="false"]').count(), 6, 'six unticked toggles, each with a name');
    await btn(page, 'Tick Passport').click(); await btn(page, 'Tick Phone charger').click(); await check('two ticked');
    assert.equal(await page.locator('.o-button[aria-pressed="true"]').count(), 2);
    await page.waitForSelector('.o-text:has-text("Done: 2 of 6")');
    await btn(page, 'Tick Passport').click(); await page.waitForSelector('.o-text:has-text("Done: 1 of 6")');
    await btn(page, 'Clear all').click(); await page.waitForSelector('.o-text:has-text("Done: 0 of 6")'); await check('cleared');
    assert.equal(await page.locator('.o-button[aria-pressed="true"]').count(), 0);
  },
};

export async function verifyStarters({ engine, mk, url, errors, root }) {
  const out = join(root, 'shots', 'starters'); mkdirSync(out, { recursive: true });
  const problems = [];
  const watch = (page, tag) => { page.on('pageerror', (e) => errors.push(tag + ' ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ' ' + m.text()); }); };
  const makeCheck = (page, label) => async (step) => {
    const bad = await page.evaluate(() => {
      const r = [];
      if (document.documentElement.scrollWidth > innerWidth) r.push('sideways scroll');
      for (const o of document.querySelectorAll('.o-text')) if (o.scrollHeight > o.clientHeight + 1 || o.scrollWidth > o.clientWidth + 1) r.push('cut text: ' + o.textContent.slice(0, 30));
      for (const o of document.querySelectorAll('.o-button')) if (o.scrollWidth > o.clientWidth + 1 || o.scrollHeight > o.clientHeight + 1) r.push('cut button: ' + o.textContent.slice(0, 30));
      return r;
    });
    for (const b of bad) problems.push(label + ' ' + step + ': ' + b);
  };
  const open = async (page, name) => {
    await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="' + name + '"]');
    try { await page.waitForSelector('#msgDlg[open]', { timeout: 300 }); await page.click('#msgOk'); } catch (e) { /* no confirm needed */ }
    await page.waitForFunction((n) => document.getElementById('title').textContent === n, name);
  };
  const setLook = async (page, id) => { await page.click('#menuBtn'); await page.click('#lookBtn'); await page.click('.look-tile[data-look-id="' + id + '"]'); await page.click('#lookDlg .btn.primary'); await page.click('#menuDlg .btn.primary'); await page.waitForFunction(() => !document.querySelector('dialog[open]')); };

  for (const width of [360, 390]) {
    const ctx = await mk({ viewport: { width, height: 780 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce', acceptDownloads: true });
    const page = await ctx.newPage(); watch(page, 'starters' + width);
    await page.goto(url); await page.waitForSelector('.obj');
    await page.addScriptTag({ content: AXE });
    for (const look of LOOKS) {
      await setLook(page, look);
      for (const name of Object.keys(PLAYS)) {
        const label = name + ' ' + look + ' ' + width;
        await open(page, name);
        const check = makeCheck(page, label);
        await check('first card');
        const axe = await page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ': ' + v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')));
        for (const a of axe) problems.push(label + ' axe ' + a);
        if (engine === 'chromium' && look === 'warm' && width === 390) await page.screenshot({ path: join(out, name.replace(/ /g, '-') + '.png') });
        await PLAYS[name](page, check);
      }
    }
    await ctx.close();
  }

  // The exported single file reopens with empty storage, offline, and works.
  const ctx = await mk({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, acceptDownloads: true });
  const page = await ctx.newPage(); watch(page, 'starters-export');
  await page.goto(url); await page.waitForSelector('.obj');
  for (const name of Object.keys(PLAYS)) {
    await open(page, name);
    await page.click('#menuBtn');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    const file = join(out, name.replace(/ /g, '-') + '-' + engine + '.html'); await dl.saveAs(file);
    if (await page.isVisible('#menuDlg')) await page.click('#menuDlg .btn.primary');
    const c2 = await mk({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    const reqs = [];
    await c2.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); reqs.push(u); return r.abort(); });
    const p2 = await c2.newPage(); watch(p2, 'export-' + name);
    await p2.goto(pathToFileURL(file).href); await p2.waitForSelector('.obj');
    assert.equal(await p2.textContent('#title'), name);
    await PLAYS[name](p2, makeCheck(p2, 'export ' + name));
    assert.deepEqual(reqs, [], name + ' export made requests');
    await c2.close();
  }
  await ctx.close();
  assert.deepEqual(problems, [], 'starters: ' + problems.slice(0, 12).join(' // '));
}
