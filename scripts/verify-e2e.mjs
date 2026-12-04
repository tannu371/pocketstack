// The story a judge or a friend follows, with the network blocked, from file://: open, sample, play, edit (field + button + script),
// look and color, export one HTML file, open it with empty storage, export and import JSON, then bad input (malformed file, 6 MB picture, full storage).
// Called from verify.mjs for each engine.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// An uncompressed 24-bit BMP of about `bytes` size (a normal phone photo is 3 to 8 MB). Every engine decodes BMP.
function bmp(bytes) {
  const w = 2000, h = Math.floor(bytes / (w * 3));
  const buf = Buffer.alloc(54 + w * 3 * h);
  buf.write('BM', 0); buf.writeUInt32LE(buf.length, 2); buf.writeUInt32LE(54, 10); buf.writeUInt32LE(40, 14); buf.writeInt32LE(w, 18); buf.writeInt32LE(h, 22);
  buf.writeUInt16LE(1, 26); buf.writeUInt16LE(24, 28); buf.writeUInt32LE(w * 3 * h, 34);
  for (let i = 54; i < buf.length; i++) buf[i] = (i * 31 + (i >> 8)) & 255;
  return { name: 'big-photo.bmp', mimeType: 'image/bmp', buffer: buf };
}

export async function verifyE2e({ engine, mk, url, errors, root }) {
  const out = join(root, 'shots', 'e2e'); mkdirSync(out, { recursive: true });
  const offline = async (ctx, requests) => { await ctx.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); requests.push(u); return r.abort(); }); };
  const watch = (page, tag) => { page.on('pageerror', (e) => errors.push(tag + ' ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ' ' + m.text()); }); };
  const done = async (page) => { await page.click('#pDone'); await page.waitForFunction(() => !document.querySelector('#propsDlg[open]')); };
  const requests = [];

  // ---- 1. open, sample, play ----
  const ctx = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
  await offline(ctx, requests);
  const page = await ctx.newPage(); watch(page, 'e2e');
  await page.goto(url); await page.waitForSelector('.obj');
  await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="Reading Log"]');
  try { await page.waitForSelector('#msgDlg[open]', { timeout: 300 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
  await page.waitForFunction(() => document.getElementById('title').textContent === 'Reading Log');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');

  // ---- 2. edit: a field, a text and a button with a script ----
  await page.click('#modeBtn');
  const add = async (kind, name, text, script) => {
    await page.click('[data-add=' + kind + ']'); await page.click('#propsBtn'); await page.waitForSelector('#propsDlg[open]');
    await page.fill('#pName', name);
    if (text !== undefined) await page.fill('#pText', text);
    if (script) { await page.evaluate(() => { document.getElementById('pAdv').open = true; }); await page.fill('#pScript', script); }
    await done(page);
  };
  await add('field', 'Who');
  await add('text', 'Out', 'Out');
  await add('button', 'Greet', 'Greet', 'on mouseUp\n  put "Hello, " & field "Who" into text "Out"\nend mouseUp');
  // ---- 3. look and color ----
  await page.click('#menuBtn'); await page.click('#lookBtn');
  await page.click('.look-tile[data-look-id="warm"]'); await page.click('.swatch[aria-label="Mint"]');
  await page.click('#lookDlg .btn.primary'); await page.click('#menuDlg .btn.primary');
  await page.click('#modeBtn');
  await page.fill('input[aria-label="Who"]', 'Ana'); await page.click('.o-button:has-text("Greet")');
  await page.waitForSelector('.o-text:has-text("Hello, Ana")');

  // ---- 4. export ONE html file, open it with empty storage ----
  await page.click('#menuBtn');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
  const file = join(out, 'exported-' + engine + '.html'); await dl.saveAs(file);
  if (await page.isVisible('#menuDlg')) await page.click('#menuDlg .btn.primary');
  const ctx2 = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
  const req2 = []; await offline(ctx2, req2);
  const p2 = await ctx2.newPage(); watch(p2, 'exported');
  await p2.goto(pathToFileURL(file).href); await p2.waitForSelector('.obj');
  assert.equal(await p2.textContent('#title'), 'Reading Log');
  assert.equal(await p2.evaluate(() => document.documentElement.dataset.look), 'warm', 'exported file keeps the look');
  assert.equal(await p2.evaluate(() => document.documentElement.style.getPropertyValue('--accent')), '#2fc7a0', 'exported file keeps the accent');
  assert.equal(await p2.inputValue('input[aria-label="Who"]'), 'Ana');
  await p2.fill('input[aria-label="Who"]', 'Bo'); await p2.click('.o-button:has-text("Greet")');
  await p2.waitForSelector('.o-text:has-text("Hello, Bo")');
  assert.deepEqual(req2, [], 'exported file made requests: ' + req2.join(' '));

  // ---- 5. JSON out and back ----
  await page.click('#menuBtn');
  const [jd] = await Promise.all([page.waitForEvent('download'), page.click('#exportJsonBtn')]);
  const jfile = join(out, 'story-' + engine + '.stack.json'); await jd.saveAs(jfile);
  const before = await page.evaluate(() => document.getElementById('title').textContent);
  if (await page.isVisible('#menuDlg')) await page.click('#menuDlg .btn.primary');
  await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="Flashcards"]');
  try { await page.waitForSelector('#msgDlg[open]', { timeout: 300 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
  await page.waitForFunction(() => document.getElementById('title').textContent === 'Flashcards');
  await page.click('#menuBtn'); await page.setInputFiles('#importFile', jfile);
  await page.waitForFunction((t) => document.getElementById('title').textContent === t, before);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.look), 'warm', 'JSON import keeps the look');
  await page.waitForSelector('input[aria-label="Who"]');
  if (await page.isVisible('#menuDlg')) await page.click('#menuDlg .btn.primary');

  // ---- 6. bad input: friendly message, current stack untouched, no uncaught error ----
  const toastText = () => page.evaluate(() => document.getElementById('toast').textContent);
  const bad = [
    ['not json', 'nope.json', '{ this is not json'],
    ['wrong version', 'v99.json', JSON.stringify({ v: 99, name: 'x', backgrounds: [], cards: [] })],
    ['null card', 'nullcard.json', JSON.stringify({ v: 5, name: 'x', vars: {}, backgrounds: [{ id: 'b', name: 'b', objects: [] }], cards: [null] })],
    ['huge file', 'huge.json', ' '.repeat(12_000_100)],
  ];
  for (const [label, name, body] of bad) {
    await page.click('#menuBtn');
    await page.setInputFiles('#importFile', { name, mimeType: 'application/json', buffer: Buffer.from(body) });
    await page.waitForFunction(() => /./.test(document.getElementById('toast').textContent), null, { timeout: 5000 });
    const t = await toastText();
    assert.ok(t.length > 5 && !/undefined|TypeError|Cannot read|\[object/.test(t), label + ' message not friendly: ' + t);
    assert.equal(await page.textContent('#title'), before, label + ' changed the stack');
    await page.waitForFunction(() => document.getElementById('toast').hidden, null, { timeout: 12000 });
    if (await page.isVisible('#menuDlg')) await page.click('#menuDlg .btn.primary');
  }
  // 6 MB picture: shrunk and used, no freeze
  await page.click('#modeBtn'); await page.click('[data-add=image]'); await page.waitForSelector('#propsDlg[open]');
  const t0 = Date.now();
  await page.setInputFiles('#pImgPick input[type=file]', bmp(6_000_000));
  await page.waitForFunction(() => document.querySelector('#pImgPick .imgpick-thumb')?.getAttribute('src'), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  const imgSrc = await page.evaluate(() => { const i = document.querySelector('#pImgPick .imgpick-thumb'); return i ? i.src.length : 0; });
  assert.ok(imgSrc > 100 && imgSrc < 1_500_000, 'picture was shrunk (' + imgSrc + ' chars) in ' + (Date.now() - t0) + ' ms');
  await done(page); await page.click('#modeBtn');

  // storage full: writes throw QuotaExceededError after the probe. The page must say so once and keep working.
  const ctx3 = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx3.addInitScript(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === '__ps_probe') return real.call(this, k, v); throw new DOMException('full', 'QuotaExceededError'); }; });
  const p3 = await ctx3.newPage(); watch(p3, 'full-storage');
  await p3.goto(url); await p3.waitForSelector('.obj');
  await p3.click('#nextBtn'); await p3.waitForTimeout(400);
  await p3.fill('input[aria-label="Name"]', 'x').catch(() => {});
  await p3.waitForFunction(() => /Saving is off/.test(document.getElementById('toast').textContent), null, { timeout: 4000 });
  assert.equal(await p3.textContent('#counter'), '2 / 4', 'still works when storage is full');
  await ctx3.close(); await ctx2.close(); await ctx.close();
  assert.deepEqual(requests, [], 'network requests while offline: ' + requests.join(' '));
  console.log('e2e ok (' + engine + ')');
}
