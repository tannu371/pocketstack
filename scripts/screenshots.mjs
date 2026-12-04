// Writes the curated screenshots in docs/screenshots/ from dist/pocketstack.html (Chromium). Needs PLAYWRIGHT_CORE (and CHROME for a system Chrome).
// The contact sheet of all 15 looks comes from `npm run verify` (shots/looks/all.png) and is copied here.
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'screenshots'); mkdirSync(out, { recursive: true });
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const url = pathToFileURL(join(root, 'dist', 'pocketstack.html')).href;
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const open = async (w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'light' });
  const p = await ctx.newPage(); await p.goto(url); await p.waitForSelector('.obj');
  await p.addStyleTag({ content: '#helpChip{display:none!important}' });
  return p;
};
const sample = async (p, name) => { await p.click('#menuBtn'); await p.click('#sampleBtn'); await p.click('.sample-card[data-sample="' + name + '"]'); await p.waitForFunction((n) => document.getElementById('title').textContent === n, name); };
const look = async (p, id) => { await p.click('#menuBtn'); await p.click('#lookBtn'); await p.click('.look-tile[data-look-id="' + id + '"]'); await p.click('#lookDlg .btn.primary'); await p.click('#menuDlg .btn.primary'); };

let p = await open(390, 844);
await sample(p, 'Reading Log'); await p.screenshot({ path: join(out, 'play.png') });
await p.click('#modeBtn'); await p.click('.obj:not(.dim) >> nth=0'); await p.screenshot({ path: join(out, 'edit.png') });
await p.click('#modeBtn');
await p.click('#menuBtn'); await p.click('#sampleBtn'); await p.screenshot({ path: join(out, 'sample-picker.png') }); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
await p.click('#helpBtn'); await p.screenshot({ path: join(out, 'help.png') }); await p.keyboard.press('Escape');
await p.click('#menuBtn'); await p.click('#backBtn'); await p.screenshot({ path: join(out, 'backdrop.png') });
await p.close();
p = await open(390, 844);
await p.click('#modeBtn'); await p.click('[data-add=image]'); await p.waitForSelector('#propsDlg[open]'); await p.screenshot({ path: join(out, 'image-chooser.png') });
await p.close();
p = await open(360, 740); await sample(p, 'Clinic Triage'); await look(p, 'warm'); await p.screenshot({ path: join(out, 'phone-360.png') }); await p.close();
p = await open(390, 844); await sample(p, 'Tiny Adventure'); await look(p, 'glow'); await p.screenshot({ path: join(out, 'phone-390.png') }); await p.close();
await browser.close();
const sheet = join(root, 'shots', 'looks', 'all.png');
if (existsSync(sheet)) copyFileSync(sheet, join(out, 'contact-sheet.png'));
for (const f of ['play', 'edit', 'sample-picker', 'help', 'backdrop', 'image-chooser', 'phone-360', 'phone-390', 'contact-sheet']) console.log(f, existsSync(join(out, f + '.png')) ? statSync(join(out, f + '.png')).size : 'MISSING');
