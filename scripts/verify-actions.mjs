// Browser check of the Actions builder in the Props dialog. Called from verify.mjs for each engine.
//  1. The story: add a Button, add steps through the UI (an If with an otherwise branch), move one, delete one, see the script under Advanced,
//     edit the text and see the steps update, a custom script is never overwritten, then Play and check the button does what the steps say.
//     Runs in 5 looks at 360 and 390 px wide.
//  2. All 15 looks, light and dark: the Actions area has no sideways scroll, every control is 44 px, text has enough contrast.
//  3. axe-core on the Props dialog with the Actions area in 3 looks.
//  4. Export HTML, open the file from file:// with the network blocked, tap the button: the steps run there too.
//  5. Both samples: every button opens to steps or the custom-script note, never an error. A 6 MB picture and a 40-step button stay fast.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const STORY_LOOKS = ['retro', 'warm', 'neon', 'chunky', 'terminal']; // Old Computer, Warm Paper, Neon Command, Chunky Outline, Green Screen
const ALL_LOOKS = ['retro', 'boxes', 'grid', 'warm', 'gadget', 'glow', 'glass', 'neon', 'chunky', 'toy', 'sketch', 'collage', 'shiny', 'terminal', 'cinema'];
const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

function bmp(bytes) {
  const w = 2000, h = Math.floor(bytes / (w * 3));
  const buf = Buffer.alloc(54 + w * 3 * h);
  buf.write('BM', 0); buf.writeUInt32LE(buf.length, 2); buf.writeUInt32LE(54, 10); buf.writeUInt32LE(40, 14); buf.writeInt32LE(w, 18); buf.writeInt32LE(h, 22);
  buf.writeUInt16LE(1, 26); buf.writeUInt16LE(24, 28); buf.writeUInt32LE(w * 3 * h, 34);
  for (let i = 54; i < buf.length; i++) buf[i] = (i * 31 + (i >> 8)) & 255;
  return { name: 'big-photo.bmp', mimeType: 'image/bmp', buffer: buf };
}

export async function verifyActions({ engine, mk, url, errors, root }) {
  const out = join(root, 'shots', 'actions'); mkdirSync(out, { recursive: true });
  const shot = (page, n) => engine === 'chromium' ? page.screenshot({ path: join(out, n + '.png') }) : Promise.resolve();
  const watch = (page, tag) => { page.on('pageerror', (e) => errors.push(tag + ' ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ' ' + m.text()); }); };
  // The app gives back its history entry 80 ms after the last dialog closes: wait that out so a quick next tap cannot race it.
  const closeDlgs = async (page) => { for (let i = 0; i < 4; i++) { if (!(await page.evaluate(() => !!document.querySelector('dialog[open]')))) { await page.waitForTimeout(150); return; } await page.keyboard.press('Escape'); await page.waitForTimeout(60); } };
  const setLook = async (page, id, scheme) => {
    await page.click('#menuBtn'); await page.click('#lookBtn');
    await page.click('.look-tile[data-look-id="' + id + '"]');
    if (scheme && await page.locator('#modeSeg [data-mode="' + scheme + '"]').isEnabled()) await page.click('#modeSeg [data-mode="' + scheme + '"]'); // always-dark looks have no Light
    await closeDlgs(page);
  };
  // A tap can land while the page re-draws (Playwright reports a detached button): try again once.
  const openProps = async (page) => { for (let i = 0; i < 3; i++) { try { await page.click('#propsBtn', { timeout: 6000 }); await page.waitForSelector('#propsDlg[open]', { timeout: 3000 }); return; } catch (e) { if (i === 2) throw e; await closeDlgs(page); } } };
  const done = async (page) => { await page.click('#pDone'); await page.waitForFunction(() => !document.querySelector('#propsDlg[open]')); await page.waitForTimeout(150); };
  const script = (page) => page.evaluate(() => document.getElementById('pScript').value);
  const addStep = async (page, label, scope, nth = 0) => {
    await (scope ? page.locator(scope).nth(nth).locator('.act-add').first() : page.locator('#pActions > .act-list > .act-add')).click(); await page.waitForSelector('dialog.act-sheet[open]');
    await page.click('dialog.act-sheet .act-opt:has-text("' + label + '")'); await page.waitForFunction(() => !document.querySelector('dialog.act-sheet[open]'));
  };
  const scanAxe = async (page, label) => { const v = await page.evaluate(async () => { const r = await axe.run(document, { resultTypes: ['violations'] }); return r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' ' + x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')); }); assert.deepEqual(v, [], 'axe on ' + label); };
  const openAdv = async (page) => { if (!(await page.evaluate(() => document.getElementById('pAdv').open))) await page.click('#pAdv > summary'); };
  // Problems with the Props dialog as drawn: sideways scroll, small touch targets, low contrast.
  const audit = (page) => page.evaluate(() => {
    const bad = [];
    const dlg = document.getElementById('propsDlg'), body = dlg.querySelector('.dlg-body');
    if (body.scrollWidth > body.clientWidth + 1) bad.push('sideways scroll in Props (' + body.scrollWidth + ' > ' + body.clientWidth + ')');
    const r = dlg.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) bad.push('dialog wider than the screen');
    for (const el of dlg.querySelectorAll('.actions button, .actions input, .adv > summary')) {
      const b = el.getBoundingClientRect(); if (!b.width) continue;
      if (b.height < 43.5 || b.width < 43.5) bad.push('small target ' + (el.getAttribute('aria-label') || el.textContent).slice(0, 30) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
    }
    const rgb = (s) => (String(s).match(/[\d.]+/g) || []).slice(0, 4).map(Number);
    const back = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0.95)) return c.slice(0, 3); if (getComputedStyle(e).backgroundImage !== 'none') return null; } return null; };
    const lum = (c) => { const [a, b, d] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * a + 0.7152 * b + 0.0722 * d; };
    for (const el of dlg.querySelectorAll('.act-lead, .act-sub, .act-when, .act-empty, .act-note, .adv > summary, .act-sentence input')) {
      const bg = back(el), fg = rgb(getComputedStyle(el).color); if (!bg || fg.length < 3 || el.getBoundingClientRect().width === 0) continue;
      const x = lum(fg.slice(0, 3)), y = lum(bg), ra = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      if (ra < 4.5) bad.push('contrast ' + ra.toFixed(2) + ' on ' + el.className + ' "' + (el.textContent || '').slice(0, 20) + '"');
    }
    return bad;
  });

  // ---------- 1. the story, in 5 looks at 2 widths ----------
  for (const width of [360, 390]) {
    for (const look of STORY_LOOKS) {
      const ctx = await mk({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      const page = await ctx.newPage(); watch(page, 'actions ' + look + ' ' + width);
      await page.goto(url); await page.waitForSelector('.obj');
      await setLook(page, look);
      await page.click('#modeBtn');
      // a field named Who, then a button
      await page.click('[data-add=field]'); await openProps(page); await page.fill('#pName', 'Who'); await done(page);
      await page.click('[data-add=button]'); await openProps(page); await page.fill('#pName', 'Go'); await page.fill('#pText', 'Go');
      assert.ok(await page.isVisible('.act-empty'), 'empty state shows');
      assert.match(await page.textContent('.act-empty'), /No steps yet\. Tap \+ Add a step\./);
      assert.equal(await page.evaluate(() => document.getElementById('pAdv').open), false, 'Advanced starts closed');
      await shot(page, 'empty-' + look + '-' + width);
      // five different steps; the If has an otherwise branch
      await addStep(page, 'Add a number to a counter');
      await addStep(page, 'Set the text of something');
      await page.fill('.act-step[data-step="setText"] .act-sentence input[type=text]', 'Hi');
      await addStep(page, 'If ... then');
      await page.fill('.act-step[data-step="if"] .act-val input[type=number]', '1');
      await addStep(page, 'Play a beep', '.act-step[data-step="if"] .act-list.nested', 0); // then: beep
      await addStep(page, 'Show a message', '.act-step[data-step="if"] .act-list.nested', 1); // otherwise: message
      await page.fill('.act-step[data-step="answer"] input[type=text]', 'First tap');
      await addStep(page, 'Play a beep'); // top level, moved up below
      await addStep(page, 'Hide something'); // to be deleted
      await shot(page, 'steps-' + look + '-' + width);
      assert.deepEqual(await audit(page), [], look + ' ' + width + ' audit');
      // move the top-level beep above the If, delete the Hide
      const topSteps = () => page.evaluate(() => Array.from(document.querySelectorAll('#pActions > .act-list > .act-steps > .act-step')).map((e) => e.dataset.step));
      assert.deepEqual(await topSteps(), ['addTo', 'setText', 'if', 'beep', 'hide']);
      await page.click('#pActions > .act-list > .act-steps > .act-step[data-step="beep"] .act-up');
      await page.click('#pActions > .act-list > .act-steps > .act-step[data-step="hide"] .act-del');
      assert.deepEqual(await topSteps(), ['addTo', 'setText', 'beep', 'if']);
      // keyboard: the focus stays on a sensible button after a move
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.className.includes('act-') ? 'ok' : document.activeElement.tagName + '.' + document.activeElement.className), 'ok', 'focus stays in the step after a move');
      // the script behind the scenes
      await openAdv(page);
      const text = await script(page);
      assert.equal(text, 'on mouseUp\n  add 1 to count\n  set text of field "Who" to "Hi"\n  play beep\n  if count > 1 then\n    play beep\n  else\n    answer "First tap"\n  end if\nend mouseUp');
      // edit the text, leave the field: the steps follow
      await page.fill('#pScript', text.replace('"Hi"', '"Yo"')); await page.locator('#pScript').blur();
      await page.waitForFunction(() => document.querySelector('.act-step[data-step="setText"] .act-sentence input[type=text]')?.value === 'Yo');
      // a script the builder cannot show is left alone
      const custom = 'on mouseUp\n  frobnicate\nend mouseUp';
      await page.fill('#pScript', custom); await page.locator('#pScript').blur();
      await page.waitForSelector('.act-custom');
      assert.match(await page.textContent('.act-note'), /This button uses a custom script\. Edit it under Advanced\./);
      assert.equal(await script(page), custom, 'custom script not overwritten');
      assert.equal(await page.locator('.act-step').count(), 0);
      await shot(page, 'custom-' + look + '-' + width);
      // back to steps
      await page.fill('#pScript', text); await page.locator('#pScript').blur();
      await page.waitForSelector('.act-step[data-step="if"]');
      // Try it runs on a copy
      await page.click('#propsDlg button:has-text("Try it")'); await page.waitForSelector('#msgDlg[open]'); await page.click('#msgOk');
      await page.waitForFunction(() => /Nothing was changed/.test(document.querySelector('.act-result').textContent));
      await done(page);
      // Play
      await page.click('#modeBtn');
      assert.equal(await page.inputValue('input[aria-label="Who"]'), '', 'Try it changed nothing');
      await page.click('.o-button:has-text("Go")');
      await page.waitForSelector('#msgDlg[open]'); assert.match(await page.textContent('#msgText'), /First tap/); await page.click('#msgOk');
      await page.waitForFunction(() => document.querySelector('input[aria-label="Who"]').value === 'Hi');
      await page.click('.o-button:has-text("Go")'); // second tap: count is 2, so the beep branch runs and no message shows
      await page.waitForTimeout(150);
      assert.ok(!(await page.isVisible('#msgDlg[open]')), 'second tap takes the then branch');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
      await ctx.close();
    }
  }
  console.log('actions story ok (' + STORY_LOOKS.length + ' looks x 2 widths)');

  // ---------- 2. all 15 looks, light and dark ----------
  {
    const ctx = await mk({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); watch(page, 'actions looks');
    await page.goto(url); await page.waitForSelector('.obj');
    await page.click('#modeBtn'); await page.click('[data-add=field]'); await openProps(page); await page.fill('#pName', 'Who'); await done(page);
    await page.click('[data-add=button]'); await openProps(page); await openAdv(page);
    await page.fill('#pScript', 'on mouseUp\n  ask "Name?"\n  put it into who\n  add 1 to count\n  if who contains "a" then\n    set text of field "Who" to who\n  else\n    show me\n  end if\n  repeat 2 times\n    play beep\n  end repeat\n  go to card 1\nend mouseUp');
    await page.locator('#pScript').blur();
    await page.waitForSelector('.act-step[data-step="if"]');
    assert.equal(await page.locator('.act-step').count(), 8, 'every line became a step (the ask and its kept answer are one step)');
    await done(page);
    const problems = [];
    for (const look of ALL_LOOKS) for (const scheme of ['light', 'dark']) {
      try { await setLook(page, look, scheme); } catch (e) { throw new Error('setLook ' + look + ' ' + scheme + ' url=' + page.url() + ' open=' + (await page.evaluate(() => Array.from(document.querySelectorAll('dialog[open]')).map((d) => d.id || d.className).join()).catch(() => 'n/a')) + ' ' + e.message.split('\n')[0]); }
      await openProps(page);
      for (const p of await audit(page)) problems.push(look + ' ' + scheme + ': ' + p);
      if (look === 'retro' || look === 'neon') await shot(page, 'looks-' + look + '-' + scheme);
      // the step sheet with its search box, in this look: targets, contrast of the typed text, no sideways scroll
      await page.locator('#pActions > .act-list > .act-add').click(); await page.waitForSelector('dialog.act-sheet[open]');
      await page.locator('input[aria-label="Search steps"]').fill('co');
      problems.push(...(await page.evaluate((l) => { const d = document.querySelector('dialog.act-sheet'), o = []; for (const e of d.querySelectorAll('.act-search input, .act-search button:not([hidden]), .act-opt')) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || (e.tagName !== 'INPUT' && r.width < 43.5)) o.push(l + ' sheet small ' + (e.className || e.tagName)); } if (d.scrollWidth > d.clientWidth + 1) o.push(l + ' sheet sideways'); const i = d.querySelector('.act-search-in'), cs = getComputedStyle(i); if (cs.color === cs.backgroundColor) o.push(l + ' search text invisible'); return o; }, look + ' ' + scheme)));
      await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog.act-sheet[open]')); await page.waitForTimeout(150);
      await closeDlgs(page);
    }
    assert.deepEqual(problems, [], 'Actions area in 15 looks:\n' + problems.join('\n'));
    await ctx.close();
    console.log('actions looks ok (15 looks x light and dark at 360)');
  }

  // ---------- 3. axe on the Props dialog with the Actions area ----------
  {
    const ctx = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); watch(page, 'actions axe');
    await page.goto(url); await page.waitForSelector('.obj'); await page.addScriptTag({ content: AXE });
    await page.click('#modeBtn'); await page.click('[data-add=button]'); await openProps(page);
    await addStep(page, 'Add a number to a counter'); await addStep(page, 'If ... then');
    await done(page);
    const found = [];
    for (const look of ['retro', 'warm', 'glow']) {
      await setLook(page, look); await page.click('.obj.sel, .obj >> nth=0').catch(() => {}); await openProps(page);
      const scan = async (label) => { for (const v of await page.evaluate(async () => { const r = await axe.run(document, { resultTypes: ['violations'] }); return r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id + ' ' + x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')); })) found.push(look + ' ' + label + ' ' + v); };
      await scan('props'); await openAdv(page); await scan('props advanced');
      await page.click('.act-add >> nth=0'); await page.waitForSelector('dialog.act-sheet[open]'); await scan('step sheet');
      await page.keyboard.press('Escape'); await closeDlgs(page);
    }
    await ctx.close();
    assert.deepEqual(found, [], 'axe serious/critical in the Actions area:\n' + found.join('\n'));
    console.log('actions axe ok (3 looks)');
  }

  // ---------- 4. export, then run the steps from the exported file (file://, network blocked) ----------
  {
    const requests = [];
    const ctx = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
    const block = async (c) => c.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); requests.push(u); return r.abort(); });
    await block(ctx);
    const page = await ctx.newPage(); watch(page, 'actions export');
    await page.goto(url); await page.waitForSelector('.obj');
    await page.click('#modeBtn'); await page.click('[data-add=field]'); await openProps(page); await page.fill('#pName', 'Who'); await done(page);
    await page.click('[data-add=button]'); await openProps(page); await page.fill('#pName', 'Greet'); await page.fill('#pText', 'Greet');
    await addStep(page, 'Set the text of something'); await page.fill('.act-step[data-step="setText"] .act-sentence input[type=text]', 'Built from steps');
    await addStep(page, 'Add a number to a counter'); await done(page);
    await page.click('#modeBtn'); await page.click('#menuBtn');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
    const file = join(out, 'exported-actions-' + engine + '.html'); await dl.saveAs(file);
    const ctx2 = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await block(ctx2);
    const p2 = await ctx2.newPage(); watch(p2, 'actions exported');
    await p2.goto(pathToFileURL(file).href); await p2.waitForSelector('.obj');
    await p2.click('.o-button:has-text("Greet")');
    await p2.waitForFunction(() => document.querySelector('input[aria-label="Who"]')?.value === 'Built from steps');
    await p2.click('#modeBtn'); await p2.click('.obj[aria-label*="button Greet"]'); if (!(await p2.isVisible('#propsDlg[open]'))) await p2.click('#propsBtn'); await p2.waitForSelector('#propsDlg[open]');
    assert.ok(await p2.isVisible('.act-step[data-step="setText"]'), 'the exported stack opens with its steps');
    await p2.keyboard.press('Escape');
    assert.deepEqual(requests, [], 'requests: ' + requests.join(' '));
    await ctx.close(); await ctx2.close();
    console.log('actions export ok (exported file runs the steps)');
  }

  // ---------- 5. samples, a 6 MB picture and a 40-step button ----------
  {
    const ctx = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); watch(page, 'actions samples');
    await page.goto(url); await page.waitForSelector('.obj');
    let shown = 0, custom = 0;
    for (const name of ['Reading Log', 'Clinic Triage']) {
      await page.click('#menuBtn'); await page.click('#sampleBtn'); await page.click('.sample-card[data-sample="' + name + '"]');
      try { await page.waitForSelector('#msgDlg[open]', { timeout: 300 }); await page.click('#msgOk'); } catch (e) { /* no confirm */ }
      await page.waitForFunction((n) => document.getElementById('title').textContent === n, name);
      await page.click('#modeBtn');
      const n = await page.evaluate(() => document.getElementById('counter').textContent.split('/')[1]);
      for (let c = 0; c < Number(n); c++) {
        for (const layer of ['card', 'bg']) {
          if (layer === 'bg') { if (await page.locator('#layerBtn').isEnabled()) await page.click('#layerBtn'); else continue; }
          const ids = await page.evaluate(() => Array.from(document.querySelectorAll('.obj:not(.dim)')).map((e) => e.dataset.id));
          for (const id of ids) {
            await page.evaluate((i) => document.querySelector('.obj[data-id="' + i + '"]').focus(), id);
            await page.keyboard.press('Enter'); // selects it
            await page.waitForTimeout(200);
            if (!(await page.isVisible('#propsDlg[open]'))) await page.click('#propsBtn');
            await page.waitForSelector('#propsDlg[open]', { timeout: 5000 }).catch(async () => { throw new Error('Props did not open for ' + await page.evaluate((i) => document.querySelector('.obj[data-id="' + i + '"]').getAttribute('aria-label') + ' layer ' + document.getElementById('layerBtn').dataset.layer, id)); });
            const state = await page.evaluate(() => ({ steps: document.querySelectorAll('.act-step').length, custom: !!document.querySelector('.act-custom'), error: !!document.querySelector('.act-error, .errors:not(:empty)'), script: document.getElementById('pScript').value, empty: !!document.querySelector('.act-empty') }));
            assert.ok(!state.error, 'no error in Actions for ' + id);
            if (state.script.trim()) { assert.ok(state.steps > 0 || state.custom, 'script shows as steps or the custom note'); if (state.custom) custom++; else shown++; }
            else assert.ok(state.empty);
            await page.click('#pCancel'); await page.waitForFunction(() => !document.querySelector('#propsDlg[open]'));
          }
          if (layer === 'bg') await page.click('#layerBtn');
        }
        await page.click('#nextBtn');
      }
      await page.click('#modeBtn');
    }
    console.log('actions samples: ' + shown + ' scripts shown as steps, ' + custom + ' as the custom-script note, none as an error');
    assert.ok(shown + custom > 0);
    // 6 MB picture + 40 steps
    await page.click('#modeBtn'); await page.click('[data-add=image]'); await page.waitForSelector('#propsDlg[open]');
    await page.setInputFiles('#pImgPick input[type=file]', bmp(6_000_000));
    await page.waitForFunction(() => document.querySelector('#pImgPick .imgpick-thumb')?.getAttribute('src'), null, { timeout: 20000 });
    await done(page);
    await page.click('[data-add=button]'); await openProps(page); await openAdv(page);
    const forty = 'on mouseUp\n' + Array.from({ length: 40 }, (_, i) => '  add ' + (i + 1) + ' to count').join('\n') + '\nend mouseUp';
    await page.fill('#pScript', forty);
    const t0 = Date.now(); await page.locator('#pScript').blur();
    await page.waitForFunction(() => document.querySelectorAll('.act-step').length === 40);
    const tRender = Date.now() - t0;
    const t1 = Date.now(); await page.click('.act-step >> nth=39 >> .act-up'); await page.waitForFunction(() => document.querySelector('#pScript').value.includes('add 40 to count\n  add 39'));
    const tEdit = Date.now() - t1;
    const t2 = Date.now(); await done(page); const tDone = Date.now() - t2;
    console.log('actions speed (' + engine + '): 40 steps shown in ' + tRender + ' ms, one edit ' + tEdit + ' ms, Done with a 6 MB picture ' + tDone + ' ms');
    assert.ok(tRender < 3000 && tEdit < 2000 && tDone < 3000, 'slow: ' + [tRender, tEdit, tDone]);
    await ctx.close();
  }

  // ---------- 6. open link and copy: they ask first, bad links are refused, copy works or shows the box ----------
  {
    const requests = [];
    const ctx = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); requests.push(u); return r.abort(); });
    const popups = []; ctx.on('page', (pg) => popups.push(pg.url()));
    const page = await ctx.newPage(); watch(page, 'actions share'); await page.addInitScript(() => { window.__copied = []; });
    await page.goto(url); await page.waitForSelector('.obj'); await page.addScriptTag({ content: AXE });
    // clear this card first, so nothing else sits under the new buttons (the Cinema look stacks objects in 3D)
    await page.click('#modeBtn');
    for (let n = await page.locator('.obj:not(.dim)').count(); n > 0; n--) { await page.locator('.obj:not(.dim)').first().focus(); await page.keyboard.press('Enter'); await page.click('#delBtn'); }
    await page.click('[data-add=field]'); await openProps(page); await page.fill('#pName', 'Who'); await page.fill('#pY', '20'); await done(page);
    await page.click('[data-add=button]'); await openProps(page); await page.fill('#pName', 'Link'); await page.fill('#pText', 'Link'); await page.fill('#pY', '120');
    await addStep(page, 'Open a web link'); await page.fill('.act-step[data-step="openLink"] .act-val input[type=text]', 'https://example.com/hello');
    assert.match(await script(page), /open link "https:\/\/example\.com\/hello"/);
    assert.ok(await page.isVisible('.act-step[data-step="openLink"] .act-hint'), 'says it asks first');
    await done(page);
    await page.click('[data-add=button]'); await openProps(page); await page.fill('#pName', 'Copy'); await page.fill('#pText', 'Copy'); await page.fill('#pY', '220');
    await addStep(page, 'Copy my answers to the clipboard'); assert.match(await script(page), /copy all fields/); await done(page);
    await page.click('[data-add=button]'); await openProps(page); await page.fill('#pName', 'Bad'); await page.fill('#pText', 'Bad'); await page.fill('#pY', '320');
    await openAdv(page); await page.fill('#pScript', 'on mouseUp\n  open link "javascript:alert(1)"\nend mouseUp'); await done(page);
    await page.click('#modeBtn');
    await page.fill('input[aria-label="Who"]', 'Ana');
    // the link: a confirm first; Cancel does nothing
    await page.click('.o-button:has-text("Link")'); await page.waitForSelector('#msgDlg[open]');
    assert.match(await page.textContent('#msgText'), /This stack wants to open example\.com\. Open it\?/);
    assert.deepEqual(await page.locator('#msgDlg .btn:visible').allTextContents().then((t) => t.map((x) => x.trim()).sort()), ['Cancel', 'Open', '×']);
    await scanAxe(page, 'link confirm');
    await page.click('#msgCancel'); await page.waitForTimeout(400);
    assert.equal(popups.length, 1, 'Cancel opened nothing (only the stack page exists)'); assert.deepEqual(requests, [], 'Cancel made no request');
    // Open: it goes through window.open with noopener; here the network is blocked, so we only look for errors
    await page.click('.o-button:has-text("Link")'); await page.waitForSelector('#msgDlg[open]'); await page.click('#msgOk'); await page.waitForTimeout(600);
    // a bad link is refused with a plain message and no confirm
    await page.click('.o-button:has-text("Bad")'); await page.waitForTimeout(400);
    assert.ok(!(await page.isVisible('#msgDlg[open]')), 'a javascript: link never reaches the confirm');
    assert.match(await page.textContent('#toast'), /Links can only start with http, https, mailto or tel/);
    // copy: the browser's own way, or the old way, or the box (each forced in turn)
    const force = (mode) => page.evaluate((m) => {
      const def = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch (e) { /* not allowed in this browser */ } };
      def(navigator, 'clipboard', m === 'modern' ? { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } } : m === 'modern-blocked' ? { writeText: () => Promise.reject(new Error('blocked')) } : undefined);
      def(document, 'execCommand', (c) => { if (c === 'copy' && m === 'old') { window.__copied.push(document.activeElement && document.activeElement.value !== undefined ? 'old' : 'old'); return true; } return false; });
    }, mode);
    const tapCopy = async () => { await page.click('.o-button:has-text("Copy")'); };
    await force('modern'); await tapCopy();
    await page.waitForFunction(() => window.__copied.length === 1 && /Who: Ana/.test(window.__copied[0])); assert.match(await page.textContent('#toast'), /Copied/);
    await force('old'); await tapCopy(); await page.waitForFunction(() => window.__copied.length === 2); assert.match(await page.textContent('#toast'), /Copied/);
    await force('modern-blocked'); await tapCopy(); await page.waitForSelector('#copyDlg[open]');
    assert.match(await page.inputValue('#copyBox'), /Who: Ana/);
    assert.match(await page.textContent('#copyDlg'), /Copy this text/);
    await scanAxe(page, 'copy box');
    await page.click('#copyAll');
    assert.equal(await page.evaluate(() => { const b = document.getElementById('copyBox'); return b.selectionEnd - b.selectionStart === b.value.length; }), true, 'Select all selects the whole text');
    await page.click('#copyDlg .btn.primary'); await page.waitForFunction(() => !document.querySelector('#copyDlg[open]'));
    // the copy box and the confirm in every look: 44 px buttons, no sideways scroll
    const bad = [];
    for (const look of ALL_LOOKS) {
      await page.click('#menuBtn'); await page.click('#lookBtn'); await page.click('.look-tile[data-look-id="' + look + '"]'); await closeDlgs(page);
      await tapCopy(); await page.waitForSelector('#copyDlg[open]');
      bad.push(...(await page.evaluate((l) => { const d = document.getElementById('copyDlg'), o = []; for (const e of d.querySelectorAll('button, textarea')) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) o.push(l + ' copy small ' + e.id + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } if (d.scrollWidth > d.clientWidth + 1) o.push(l + ' copy sideways'); return o; }, look)));
      await closeDlgs(page);
      await page.waitForTimeout(500); // the Cinema look swings the card after a look change; a tap during the swing can miss
      await page.click('.o-button:has-text("Link")'); await page.waitForSelector('#msgDlg[open]', { timeout: 5000 }).catch(async () => { await page.screenshot({ path: join(out, 'fail-' + look + '.png') }); await page.click('.o-button:has-text("Link")'); await page.waitForTimeout(800); const again = await page.isVisible('#msgDlg[open]') + ' hit=' + await page.evaluate(() => { const b = document.querySelector('.o-button').getBoundingClientRect(); const bs = Array.from(document.querySelectorAll('.o-button')).find((x) => x.textContent === 'Link').getBoundingClientRect(); const e = document.elementFromPoint(bs.x + bs.width / 2, bs.y + bs.height / 2); return e.outerHTML.slice(0, 80) + ' dlgs=' + document.querySelectorAll('dialog[open]').length + ' body=' + document.body.className; }); throw new Error('no confirm in look ' + look + ' (second tap shows it: ' + again + '); toast=' + (await page.textContent('#toast')) + '; open=' + (await page.evaluate(() => Array.from(document.querySelectorAll('dialog[open]')).map((d) => d.id).join()))); });
      bad.push(...(await page.evaluate((l) => { const d = document.getElementById('msgDlg'), o = []; for (const e of d.querySelectorAll('button:not([hidden])')) { const r = e.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.width < 43.5)) o.push(l + ' confirm small ' + e.id); } return o; }, look)));
      await page.click('#msgCancel');
    }
    assert.deepEqual(bad, [], 'share dialogs in 15 looks');
    await ctx.close();
    console.log('actions share ok (link asks first, bad link refused, copy: modern, old way and the box; 15 looks)');
  }

  // ---------- 7. search in the step sheet: initials, junk, Enter, Escape, axe; and in a long object picker ----------
  for (const width of [360, 390]) for (const look of ['retro', 'warm', 'neon']) {
    const ctx = await mk({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); watch(page, 'actions search ' + look + ' ' + width);
    await page.goto(url); await page.waitForSelector('.obj'); await page.addScriptTag({ content: AXE });
    await setLook(page, look);
    await page.click('#modeBtn');
    if (look === 'retro') for (let i = 0; i < 9; i++) await page.click('[data-add=text]'); // a long list of things to pick from
    await page.click('[data-add=button]'); await openProps(page);
    const box = page.locator('input[aria-label="Search steps"]');
    const open = async () => { await page.locator('#pActions > .act-list > .act-add').click(); await page.waitForSelector('dialog.act-sheet[open]'); };
    await open();
    // the search box is at the top, it is a 44 px target, and the list is not covered
    const b = await box.boundingBox(); assert.ok(b.height >= 43.5, 'search box is 44 px tall');
    assert.equal(await page.locator('.act-sheet .act-group').count() > 0, true, 'groups show with no search');
    // every step is found by its full label and by its initials
    const labels = await page.locator('.act-sheet .act-opt .choice-label').allTextContents();
    assert.ok(labels.length >= 20, 'sheet lists recipes and steps');
    if (look === 'retro' && width === 360) {
      for (const l of new Set(labels)) {
        await box.fill(l); assert.ok((await page.locator('.act-sheet .act-opt .choice-label').allTextContents()).includes(l), 'label found: ' + l);
        const ini = l.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0]).join('');
        await box.fill(ini); assert.ok((await page.locator('.act-sheet .act-opt .choice-label').allTextContents()).includes(l), 'initials ' + ini + ' find: ' + l);
      }
    }
    await box.fill('sm');
    assert.equal((await page.locator('.act-sheet .act-opt .choice-label').first().textContent()).trim(), 'Show a message', 'sm finds Show a message first');
    assert.equal(await page.locator('.act-sheet .act-group').count(), 0, 'no group headings while searching');
    assert.ok(await page.locator('.act-sheet .act-opt .act-tag').first().isVisible(), 'the group shows as a small tag');
    assert.match(await page.textContent('.act-sheet [role=status]'), /\d+ steps? found/);
    await scanAxe(page, 'step sheet with a search ' + look);
    await shot(page, 'search-' + look + '-' + width);
    await box.press('Enter');
    await page.waitForFunction(() => !document.querySelector('dialog.act-sheet[open]'));
    await page.waitForSelector('#pActions .act-step[data-step="answer"]');
    // junk: the empty state, then clear
    await open(); await box.fill('zzqq');
    assert.match(await page.textContent('.act-sheet .pick-none'), /Nothing matches\. Try another word\./);
    await page.click('.act-sheet .pick-none .btn'); assert.equal(await box.inputValue(), ''); assert.ok(await page.locator('.act-sheet .act-opt').count() >= 20);
    // Escape clears the text first, closes the sheet the second time
    await box.fill('abc'); await box.press('Escape'); assert.equal(await box.inputValue(), ''); assert.ok(await page.isVisible('dialog.act-sheet[open]'), 'first Escape keeps the sheet');
    await box.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog.act-sheet[open]'));
    // ArrowDown moves into the list; the clear button works
    await open(); await box.fill('go'); await box.press('ArrowDown');
    assert.ok(await page.evaluate(() => document.activeElement.classList.contains('act-opt')), 'ArrowDown moves into the list');
    await page.click('.act-search-x'); assert.equal(await box.inputValue(), '');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    if (look === 'retro') {
      // a picker with more than 8 things gets its own search box
      await addStep(page, 'Show something');
      await page.click('.act-step[data-step="show"] .act-pick .choice-btn'); await page.waitForSelector('dialog.pick[open] .act-search-in');
      assert.ok(await page.locator('dialog.pick[open] .pick-list .pick-opt').count() > 8);
      await page.locator('dialog.pick[open] .act-search-in').fill('zzqq'); assert.match(await page.textContent('dialog.pick[open] .pick-none'), /Nothing matches/);
      await page.locator('dialog.pick[open] .act-search-in').fill('text'); assert.ok(await page.locator('dialog.pick[open] .pick-list .pick-opt').count() > 0);
      await page.keyboard.press('Escape'); assert.ok(await page.isVisible('dialog.pick[open]'), 'first Escape only clears the search'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      await page.click('.act-step[data-step="answer"] .act-val .choice-btn'); // a short list (4 kinds of value) has no search box
      assert.equal(await page.locator('dialog.pick[open] .act-search-in:visible').count(), 0, 'short pickers have no search box');
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    await ctx.close();
  }
  console.log('actions search ok (3 looks x 2 widths, axe on the open picker)');
}

// Standalone: PLAYWRIGHT_CORE=... CHROME=... node scripts/verify-actions.mjs
if (process.argv[1] && process.argv[1].endsWith('verify-actions.mjs')) {
  const { dirname } = await import('node:path'); const { fileURLToPath } = await import('node:url');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
  const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;
  for (const engine of (process.env.ENGINES || 'chromium').split(',')) {
    const exe = engine === 'chromium' ? process.env.CHROME : undefined;
    const browser = await pw[engine].launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });
    const mk = (o) => { const c = { ...o }; if (engine === 'firefox') { delete c.isMobile; delete c.hasTouch; } return browser.newContext(c); };
    const errors = [];
    try { await verifyActions({ engine, mk, url, errors, root }); assert.deepEqual(errors, [], 'page errors'); console.log('verify-actions ok: ' + engine); } finally { await browser.close(); }
  }
}
