// Draws the original flat illustrations for the app samples, saves the SVG sources to assets/apps/<app>/*.svg,
// and turns each one into a tiny 16-colour PNG data URI in src/app-images.ts (the stack Image object accepts png, jpeg, webp, gif).
// Original work, MIT like the repo. Run: PLAYWRIGHT_CORE=<path> CHROME=<path> node scripts/app-images.mjs
import { createRequire } from 'node:module';
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const K = { ink: '#2f3a4a', cream: '#fff6e5', peach: '#f6c7a1', coral: '#ef7b6b', red: '#d9534f', yellow: '#f4c542', green: '#5fae7a', dgreen: '#3a7d5a', teal: '#3fa7a0', blue: '#5b8def', navy: '#34495e', purple: '#8e6bbf', brown: '#8a5a3c', tan: '#d9a66b', pink: '#f2a7c3', grey: '#b8c0cc', white: '#ffffff' };
const R = (x, y, w, h, f, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const E = (x, y, rx, ry, f) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
const P = (d, f, s = '', w = 0) => `<path d="${d}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const L = (x1, y1, x2, y2, s, w = 3) => `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const face = (x, y, f = K.ink) => C(x - 6, y, 1.8, f) + C(x + 6, y, 1.8, f) + P(`M${x - 4} ${y + 6}Q${x} ${y + 9} ${x + 4} ${y + 6}`, 'none', f, 1.6);

const pics = [];
const add = (app, id, w, h, vw, vh, bg, body) => pics.push({ app, id, w, h, vw, vh, bg, body });
const S = (app, id, bg, body) => add(app, id, 128, 96, 128, 96, bg, body); // small 4:3 picture
const H = (app, id, bg, body) => add(app, id, 150, 100, 150, 100, bg, body); // house 3:2
const A = (app, id, bg, body) => add(app, id, 64, 64, 64, 64, bg, body); // avatar

// ---- food: Table for Many ----
S('food', 'noodles', '#fdebd0', P('M22 50h84a42 38 0 0 1-84 0z', K.coral) + P('M30 50c8-14 14 4 22-8s14 8 22-6 14 6 24-4', 'none', K.yellow, 5) + C(84, 44, 10, K.white) + C(84, 44, 4.5, K.yellow) + L(40, 20, 78, 46, K.brown, 3) + L(48, 16, 86, 42, K.brown, 3));
S('food', 'pizza', '#e8f4ea', P('M64 10L102 78Q64 92 26 78z', K.tan) + P('M64 18L94 74Q64 84 34 74z', K.yellow) + C(58, 44, 6, K.red) + C(72, 58, 6, K.red) + C(52, 66, 5, K.red) + C(68, 34, 3, K.red));
S('food', 'burger', '#fde8e8', P('M26 44a38 28 0 0 1 76 0z', K.tan) + C(46, 34, 2, K.cream) + C(64, 28, 2, K.cream) + C(82, 35, 2, K.cream) + P('M24 46q8 8 16 0t16 0 16 0 16 0 16 0v6H24z', K.green) + R(26, 52, 76, 12, K.brown, 6) + P('M26 66h76a10 10 0 0 1-10 14H36a10 10 0 0 1-10-14z', K.tan));
S('food', 'salad', '#eaf3fb', P('M22 48h84a42 36 0 0 1-84 0z', K.teal) + C(44, 42, 13, K.green) + C(66, 36, 15, K.dgreen) + C(88, 42, 13, K.green) + C(56, 46, 6, K.red) + C(78, 47, 6, K.red) + C(68, 30, 5, K.yellow));
S('food', 'taco', '#fff3d6', P('M16 70a48 48 0 0 1 96 0z', K.yellow) + P('M26 66q10-14 20-4t20-4 20 4 16-4v8H26z', K.green) + C(50, 58, 5, K.red) + C(72, 56, 5, K.red) + C(90, 60, 4, K.red) + L(16, 72, 112, 72, K.brown, 3));
S('food', 'dumplings', '#efe9fb', E(64, 62, 52, 18, K.white) + P('M26 62a18 20 0 0 1 36 0z', K.cream, K.ink, 2) + P('M66 62a18 20 0 0 1 36 0z', K.cream, K.ink, 2) + P('M46 50a16 18 0 0 1 32 0z', K.cream, K.ink, 2) + L(36, 48, 36, 56, K.grey, 2) + L(86, 48, 86, 56, K.grey, 2) + L(62, 38, 62, 46, K.grey, 2));
// ---- property: Real Monthly Cost ----
const sky = '#dcefff';
H('home', 'elm', sky, R(0, 80, 150, 20, K.green) + R(35, 38, 80, 44, K.peach) + P('M28 40L75 12L122 40z', K.coral) + R(66, 56, 18, 26, K.brown, 2) + R(42, 48, 16, 14, K.blue, 2) + R(92, 48, 16, 14, K.blue, 2));
H('home', 'pine', sky, R(0, 82, 150, 18, K.grey) + R(40, 14, 70, 68, K.tan) + R(48, 22, 14, 12, K.cream) + R(68, 22, 14, 12, K.cream) + R(88, 22, 14, 12, K.cream) + R(48, 44, 14, 12, K.cream) + R(88, 44, 14, 12, K.cream) + R(66, 60, 18, 22, K.navy, 2));
H('home', 'lake', '#fde9d6', R(0, 74, 150, 26, K.teal) + R(20, 34, 110, 42, K.cream) + R(20, 30, 110, 8, K.navy) + R(30, 46, 22, 18, K.blue, 2) + R(64, 46, 22, 18, K.blue, 2) + R(98, 46, 22, 18, K.blue, 2) + C(128, 14, 9, K.yellow));
H('home', 'oak', sky, R(0, 82, 150, 18, K.green) + R(30, 40, 90, 42, K.purple) + P('M30 40L45 22H105L120 40z', K.navy) + R(62, 56, 22, 26, K.cream, 2) + R(38, 50, 16, 14, K.cream, 2) + R(96, 50, 16, 14, K.cream, 2) + C(118, 16, 8, K.yellow));
H('home', 'mill', '#efe8de', R(0, 84, 150, 16, K.brown) + R(14, 36, 40, 48, K.coral) + R(56, 28, 40, 56, K.yellow) + R(98, 40, 40, 44, K.teal) + R(20, 46, 12, 12, K.cream) + R(62, 38, 12, 12, K.cream) + R(104, 50, 12, 12, K.cream));
// ---- shopping: Think Twice Cart ----
S('shop', 'headphones', '#e9f0ff', P('M32 62V50a32 32 0 0 1 64 0v12', 'none', K.navy, 7) + R(24, 56, 18, 28, K.coral, 8) + R(86, 56, 18, 28, K.coral, 8));
S('shop', 'sneaker', '#fff0e3', P('M18 70V36q14 10 24 2l8 10q12 4 28 6c18 2 32 6 32 16v0z', K.blue) + R(14, 68, 100, 10, K.white, 5) + L(46, 52, 54, 58, K.white, 3) + L(56, 50, 64, 56, K.white, 3));
S('shop', 'backpack', '#eaf6ee', R(34, 20, 60, 62, K.green, 22) + R(46, 52, 36, 22, K.dgreen, 6) + P('M52 22a12 12 0 0 1 24 0', 'none', K.dgreen, 5) + R(56, 58, 16, 5, K.yellow, 2));
S('shop', 'lamp', '#fff8d9', P('M44 16h40l14 34H30z', K.yellow) + L(64, 50, 64, 76, K.navy, 5) + E(64, 80, 22, 6, K.navy));
S('shop', 'watch', '#f4ecfb', R(52, 8, 24, 20, K.navy, 4) + R(52, 68, 24, 20, K.navy, 4) + C(64, 48, 26, K.navy) + C(64, 48, 21, K.cream) + L(64, 48, 64, 34, K.ink, 3) + L(64, 48, 74, 54, K.red, 3));
S('shop', 'kettle', '#e6f6f5', P('M30 82V50a34 30 0 0 1 68 0v32z', K.teal) + P('M44 28a20 14 0 0 1 40 0z', K.dgreen) + P('M98 44q22-4 14 20', 'none', K.navy, 5) + P('M30 54l-14-12', 'none', K.navy, 5) + R(40, 74, 48, 5, K.cream, 2));
// ---- language: Trip Phrases (one picture per phrase) ----
S('words', 'toilet', '#e6f2ff', R(34, 10, 60, 76, K.blue, 8) + C(52, 28, 6, K.white) + R(47, 36, 10, 24, K.white, 4) + C(76, 28, 6, K.white) + P('M68 36h16l4 24H64z', K.white));
S('words', 'table', '#fff1e0', E(64, 40, 42, 12, K.tan) + L(40, 46, 34, 82, K.brown, 5) + L(88, 46, 94, 82, K.brown, 5) + C(24, 36, 10, K.coral) + C(104, 36, 10, K.coral));
S('words', 'bill', '#eaf6ee', P('M34 10h60v76l-10-6-10 6-10-6-10 6-10-6-10 6z', K.white, K.grey, 2) + L(44, 28, 84, 28, K.ink, 3) + L(44, 42, 84, 42, K.ink, 3) + L(44, 56, 70, 56, K.ink, 3) + C(80, 62, 8, K.yellow));
S('words', 'water', '#e3f3fb', P('M40 14h48l-6 70H46z', '#bfe3f5', K.blue, 3) + P('M43 40h42l-3 44H46z', K.blue) + L(60, 4, 76, 14, K.coral, 4));
S('words', 'price', '#fdf0d0', P('M24 48L56 16h44v44L68 92z', K.yellow, K.brown, 3) + C(84, 32, 6, K.cream) + L(48, 56, 72, 80, K.brown, 3) + L(40, 74, 62, 52, K.brown, 3));
S('words', 'help', '#fde8e8', C(64, 48, 36, K.white) + C(64, 48, 36, 'none') + R(56, 22, 16, 52, K.red, 3) + R(38, 40, 52, 16, K.red, 3));
S('words', 'train', '#e9efff', R(24, 22, 80, 46, K.blue, 10) + R(32, 30, 20, 16, K.cream, 3) + R(58, 30, 20, 16, K.cream, 3) + R(84, 30, 12, 16, K.cream, 3) + C(42, 74, 7, K.navy) + C(86, 74, 7, K.navy) + L(8, 86, 120, 86, K.grey, 4));
S('words', 'confused', '#f1eafb', P('M24 16h80a8 8 0 0 1 8 8v32a8 8 0 0 1-8 8H60l-18 18V64H24a8 8 0 0 1-8-8V24a8 8 0 0 1 8-8z', K.purple) + P('M54 32q0-10 10-10t10 8q0 8-10 12v6', 'none', K.white, 5) + C(64, 58, 3, K.white));
// ---- ride: Safe Ride Code ----
S('ride', 'car', '#e6f2ff', R(0, 78, 128, 18, K.grey) + P('M14 70V56q0-6 8-8l16-18h44l18 18q10 2 10 10v12z', K.yellow) + P('M40 34h22v16H30zM66 34h20l12 16H66z', '#cfe8ff') + C(38, 72, 10, K.navy) + C(92, 72, 10, K.navy) + C(38, 72, 4, K.grey) + C(92, 72, 4, K.grey) + R(8, 60, 10, 6, K.red, 2));
A('ride', 'driver', '#dcefff', C(32, 70, 28, K.teal) + C(32, 28, 14, K.peach) + P('M17 26a15 15 0 0 1 30 0q-15-6-30 0z', K.brown) + face(32, 30));
// ---- social: Calm Circle (avatars) ----
const avatar = (id, bg, shirt, hair, skin) => A('calm', id, bg, C(32, 70, 28, shirt) + C(32, 30, 15, skin) + P('M16 30a16 16 0 0 1 32 0q-16-8-32 0z', hair) + face(32, 33));
avatar('maya', '#fde8e8', K.coral, K.brown, K.peach);
avatar('omar', '#e6f2ff', K.blue, K.ink, '#c98f64');
avatar('lena', '#eaf6ee', K.green, K.yellow, K.peach);
avatar('sam', '#f1eafb', K.purple, K.navy, '#e8b896');
avatar('priya', '#fff3d6', K.teal, K.ink, '#b97a56');
add('calm', 'sun', 240, 160, 240, 160, '#fde9d6', C(120, 100, 40, K.yellow) + R(0, 100, 240, 60, K.teal) + R(0, 112, 240, 6, K.blue) + P('M0 100q30-24 60 0t60 0 60 0 60 0V110H0z', K.dgreen) + C(30, 30, 12, K.white) + C(44, 26, 14, K.white));

const out = { files: {} };
const gray = (hex) => { const n = parseInt(hex.slice(1), 16); const v = Math.round(0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)); const g = Math.round(150 + v * 0.35); return [g, g, g]; };

const svgOf = (p) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.vw} ${p.vh}" width="${p.w}" height="${p.h}">${R(0, 0, p.vw, p.vh, p.bg)}${p.body}</svg>`;
for (const p of pics) { p.svg = svgOf(p); mkdirSync(join(root, 'assets/apps', p.app), { recursive: true }); writeFileSync(join(root, 'assets/apps', p.app, p.id + '.svg'), p.svg + '\n'); }

// Render with the browser, then quantise to 16 colours and write a 4-bit palette PNG.
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await pw.chromium.launch({ headless: true, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
function png(w, h, pal, idx) {
  const rowB = Math.ceil(w / 2); const raw = Buffer.alloc((rowB + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (rowB + 1) + 1 + (x >> 1)] |= idx[y * w + x] << (x & 1 ? 0 : 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 4; ihdr[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', Buffer.from(pal.flat())), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function encode(w, h, px, toGrey) {
  const key = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  const hist = new Map(); for (let i = 0; i < px.length; i += 4) { const k = key(px[i], px[i + 1], px[i + 2]); hist.set(k, (hist.get(k) || 0) + 1); }
  const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k]) => [((k >> 10) << 3) | 4, (((k >> 5) & 31) << 3) | 4, ((k & 31) << 3) | 4]);
  while (top.length < 2) top.push([255, 255, 255]);
  const idx = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { let best = 0, bd = 1e9; for (let j = 0; j < top.length; j++) { const d = (px[i * 4] - top[j][0]) ** 2 + (px[i * 4 + 1] - top[j][1]) ** 2 + (px[i * 4 + 2] - top[j][2]) ** 2; if (d < bd) { bd = d; best = j; } } idx[i] = best; }
  const pal = toGrey ? top.map((c) => gray('#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''))) : top;
  return png(w, h, pal, idx);
}
const list = [];
for (const p of pics) {
  const px = await page.evaluate(async ({ svg, w, h }) => {
    const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(svg); await img.decode();
    const c = document.getElementById('c'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    return Array.from(g.getImageData(0, 0, w, h).data);
  }, { svg: p.svg, w: p.w, h: p.h });
  list.push([p.app + '/' + p.id, encode(p.w, p.h, px, false)]);
  if (p.app === 'home') list.push([p.app + '/' + p.id + '-grey', encode(p.w, p.h, px, true)]);
}
await browser.close();
let total = 0; const lines = [];
for (const [k, b] of list) { total += b.length; lines.push(`  '${k}': 'data:image/png;base64,${b.toString('base64')}',`); console.log(k, b.length); }
console.log('total png bytes', total);
writeFileSync(join(root, 'src/app-images.ts'), '// Generated by scripts/app-images.mjs from assets/apps/*/*.svg (original work, MIT). Do not edit by hand.\nexport const APP_IMG: Record<string, string> = {\n' + lines.join('\n') + '\n};\n');
