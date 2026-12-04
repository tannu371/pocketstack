// Browser check of dist/pocketstack.html at 390x844 (+360x640). Not part of the build.
// Needs playwright-core: PLAYWRIGHT_CORE=/path/to/playwright-core and CHROME=/path/to/chrome.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const exe = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(join(root, 'shots'), { recursive: true });
const shot = (page, n) => page.screenshot({ path: join(root, 'shots', n + '.png') });
const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;

const browser = await chromium.launch({ executablePath: exe, headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = []; const requests = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(r.url()); });
page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Zed' : undefined));

await page.goto(url);
await page.waitForSelector('.obj');
assert.equal(await page.textContent('#counter'), '1 / 4');
await shot(page, '01-flashcards-light');
// no horizontal overflow
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow');
// play: reveal, next via button
await page.click('.o-button:has-text("Show answer")');
assert.ok(await page.isVisible('.o-text:has-text("Paris")'));
await shot(page, '02-answer-revealed');
await page.click('#nextBtn');
assert.equal(await page.textContent('#counter'), '2 / 4');
// swipe left via pointer events
const box = await page.locator('#stage').boundingBox();
await page.mouse.move(box.x + 300, box.y + 200); await page.mouse.down(); await page.mouse.move(box.x + 100, box.y + 205, { steps: 5 }); await page.mouse.up();
assert.equal(await page.textContent('#counter'), '3 / 4');
// touch targets
const small = await page.evaluate(() => [...document.querySelectorAll('.bar .btn, .o-button')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => h < 44 || w < 44));
console.log('targets below 44px:', JSON.stringify(small));

// adventure sample with ask
await page.click('#menuBtn'); await page.selectOption('#sampleSel', 'Tiny Adventure');
assert.equal(await page.textContent('#title'), 'Tiny Adventure');
await page.click('.o-button:has-text("Tell me your name")');
assert.ok((await page.textContent('.o-text')).includes('Welcome, Zed'));
await shot(page, '03-adventure');
await page.click('.o-button:has-text("Take the cave path")');
assert.equal(await page.textContent('#counter'), '2 / 4');

// editor: add button, drag, resize, script, undo
await page.click('#modeBtn');
await shot(page, '04-edit-mode');
await page.click('[data-add=button]');
const n0 = await page.locator('.obj').count();
const o = page.locator('.obj.sel'); const b0 = await o.boundingBox();
await page.mouse.move(b0.x + 20, b0.y + 20); await page.mouse.down(); await page.mouse.move(b0.x + 80, b0.y + 120, { steps: 6 }); await page.mouse.up();
const b1 = await page.locator('.obj.sel').boundingBox();
assert.ok(b1.y - b0.y > 80, 'drag moved');
const h = await page.locator('.obj.sel .handle').boundingBox();
await page.mouse.move(h.x + 16, h.y + 16); await page.mouse.down(); await page.mouse.move(h.x + 70, h.y + 40, { steps: 5 }); await page.mouse.up();
const b2 = await page.locator('.obj.sel').boundingBox();
assert.ok(b2.width > b1.width + 30, 'resized');
await page.click('#propsBtn');
await page.fill('#pName', 'Hop'); await page.fill('#pText', 'Hop home');
await page.fill('#pScript', 'on mouseUp\n  go to card "Start"\nend mouseUp');
await shot(page, '05-props');
await page.click('#pDone');
await page.click('#modeBtn');
await page.click('.o-button:has-text("Hop home")');
assert.equal(await page.textContent('#counter'), '1 / 4');
// undo in edit
await page.click('#modeBtn'); await page.click('#undoBtn');
assert.equal(await page.locator('.obj', { hasText: 'Hop home' }).count(), 0);
// persistence
await page.reload(); await page.waitForSelector('.obj');
assert.equal(await page.textContent('#title'), 'Tiny Adventure');


// Reading Log: running total across cards, saved with the stack
await page.click('#menuBtn'); await page.selectOption('#sampleSel', 'Reading Log'); 
assert.equal(await page.textContent('#title'), 'Reading Log');
await page.fill('input[aria-label="Student"]', 'Ana'); await page.fill('input[aria-label="Book"]', 'Matilda'); await page.fill('input[aria-label="Pages"]', '30');
await page.click('.o-button:has-text("Add entry")');
await page.fill('input[aria-label="Book"]', 'BFG'); await page.fill('input[aria-label="Pages"]', '20');
await page.click('.o-button:has-text("Add entry")');
assert.ok((await page.textContent('.o-text:has-text("Saved. Total pages")')).includes('50'));
await page.click('.o-button:has-text("Summary")');
assert.ok(await page.isVisible('.o-text:has-text("Total pages: 50")'));
assert.ok(await page.isVisible('.o-text:has-text("Average: 25 pages")'));
await shot(page, '08-reading-log-summary');
await page.reload(); await page.waitForSelector('.obj');
assert.equal(await page.textContent('#title'), 'Reading Log');
assert.ok(await page.isVisible('.o-text:has-text("Total pages: 50")'), 'variables saved with the stack');
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow reading log');

// Clinic Triage: 6 cards, scripted risk result
await page.click('#menuBtn'); await page.selectOption('#sampleSel', 'Clinic Triage');
assert.equal(await page.textContent('#counter'), '1 / 6');
await page.fill('input[aria-label="Name"]', 'Raj'); await page.fill('input[aria-label="Age"]', '4');
await page.click('.o-button:has-text("Start")');
await page.click('.o-button:has-text("Yes")'); await page.click('.o-button:has-text("Yes")'); await page.click('.o-button:has-text("No")');
assert.equal(await page.textContent('#counter'), '5 / 6');
assert.ok(await page.isVisible('.o-text:has-text("HIGH RISK: fever with hard breathing")'));
await shot(page, '09-clinic-result');
await page.click('.o-button:has-text("Advice")');
assert.ok(await page.isVisible('.o-text:has-text("hospital")'));
await page.click('.o-button:has-text("New patient")');
assert.equal(await page.textContent('#counter'), '1 / 6');
assert.equal(await page.inputValue('input[aria-label="Name"]'), '');

// JSON export and import round trip
await page.click('#menuBtn');
const [jd] = await Promise.all([page.waitForEvent('download'), page.click('#exportJsonBtn')]);
const jpath = join(root, 'shots', 'clinic.stack.json'); await jd.saveAs(jpath);
assert.ok(jd.suggestedFilename().endsWith('.stack.json'));
await page.click('#menuBtn'); await page.selectOption('#sampleSel', 'Flashcards');
await page.click('#menuBtn'); await page.setInputFiles('#importFile', jpath);
await page.waitForFunction(() => document.getElementById('title').textContent === 'Clinic Triage');
await page.click('#menuBtn'); await page.selectOption('#sampleSel', 'Tiny Adventure');

// export -> open exported file offline
await page.click('#menuBtn');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
const out = join(root, 'shots', 'exported.html'); await dl.saveAs(out);
const html = readFileSync(out, 'utf8');
assert.ok(html.includes('Tiny Adventure') && !html.includes('src="http'));
const ctx2 = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p2 = await ctx2.newPage(); p2.on('pageerror', (e) => errors.push('p2 ' + e.message));
await p2.goto(pathToFileURL(out).href); await p2.waitForSelector('.obj');
assert.equal(await p2.textContent('#title'), 'Tiny Adventure');
assert.ok(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at 360');
await shot(p2, '06-exported-360x640');
// dark mode + reduced motion
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce' });
const p3 = await ctx3.newPage(); await p3.goto(url); await p3.waitForSelector('.obj');
await p3.click('#nextBtn');
assert.equal(await p3.evaluate(() => getComputedStyle(document.getElementById('stage')).animationName), 'none');
await shot(p3, '07-dark');
await browser.close();
assert.deepEqual(requests, [], 'network requests: ' + requests.join(','));
assert.deepEqual(errors, [], 'page errors');
console.log('verify ok');
