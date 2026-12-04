// Card backgrounds: the gallery catalog (colors, gradients, patterns, textures), picture backgrounds, and the auto text color helper.
// A card stores `back` (see docs/stack-format.md). No back means "None": the look's own paper.
import { contrast } from './themes';

export const INK_DARK = '#000000'; // pure black: the best of black and white is always >= 4.58:1 on any color
export const INK_LIGHT = '#ffffff';
export type Ink = typeof INK_DARK | typeof INK_LIGHT;

export type BackFit = 'cover' | 'contain' | 'tile';
export type Back =
  | { t: 'color'; color: string }
  | { t: 'preset'; id: string }
  | { t: 'image'; src: string; fit: BackFit; ink: Ink; veil: number };

export interface BackStyle { color: string; image?: string; size?: string; repeat?: string; position?: string }
export interface Preset { id: string; name: string; group: 'color' | 'gradient' | 'pattern' | 'texture'; style: BackStyle; colors: string[] }

// Text color for a set of background colors: the one (dark or white) whose WORST contrast over all of them is higher.
export function inkFor(colors: string[]): Ink {
  const worst = (ink: string) => Math.min(...colors.map((c) => contrast(c, ink)));
  return worst(INK_DARK) >= worst(INK_LIGHT) ? INK_DARK : INK_LIGHT;
}
export const worstContrast = (colors: string[], ink: string): number => Math.min(...colors.map((c) => contrast(c, ink)));

const svg = (body: string, size: number) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '">' + body + '</svg>') + '")';
const noise = (rgb: string, alpha: number, freq: string) => {
  const [r, g, b] = rgb.split(' ');
  return svg('<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ' + r + ' 0 0 0 0 ' + g + ' 0 0 0 0 ' + b + ' 0 0 0 ' + alpha + ' 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/>', 160);
};

const solid = (id: string, name: string, c: string): Preset => ({ id, name, group: 'color', style: { color: c }, colors: [c] });
const grad = (id: string, name: string, a: string, b: string): Preset => ({ id, name, group: 'gradient', style: { color: a, image: 'linear-gradient(160deg, ' + a + ', ' + b + ')' }, colors: [a, b] });
const pat = (id: string, name: string, base: string, line: string, image: string, size: string, extra: string[] = []): Preset => ({ id, name, group: 'pattern', style: { color: base, image, size }, colors: [base, line, ...extra] });

export const PRESETS: readonly Preset[] = [
  solid('snow', 'Snow', '#ffffff'), solid('cream', 'Cream', '#fbf3dc'), solid('sky', 'Sky', '#cfe8ff'), solid('mint', 'Mint', '#d4f5e4'), solid('blush', 'Blush', '#ffdce6'),
  solid('lavender', 'Lavender', '#e5dcff'), solid('sunny', 'Sunny', '#fff0a8'), solid('stone', 'Stone', '#3a4556'), solid('ink', 'Ink', '#14161c'), solid('forest', 'Forest', '#1f3d33'),
  grad('sunrise', 'Sunrise', '#ffe0b5', '#ffb3b3'), grad('ocean', 'Ocean', '#bfe9ff', '#9db8ff'), grad('meadow', 'Meadow', '#e3f9a6', '#a8e8b3'),
  grad('lilac', 'Lilac', '#efe1ff', '#c9d4ff'), grad('dusk', 'Dusk', '#3b2f6b', '#7a3c6e'), grad('night', 'Night', '#0f2027', '#2c5364'),
  pat('dots', 'Dots', '#fbf3dc', '#e3d3a1', 'radial-gradient(#e3d3a1 2px, transparent 2.5px)', '20px 20px'),
  pat('grid', 'Grid', '#ffffff', '#cfd8e6', 'linear-gradient(#cfd8e6 1px, transparent 1px), linear-gradient(90deg, #cfd8e6 1px, transparent 1px)', '24px 24px'),
  pat('lines', 'Lines', '#fffef6', '#c9d6ea', 'linear-gradient(transparent 27px, #c9d6ea 28px)', '100% 28px'),
  pat('graph', 'Graph paper', '#f4fbf4', '#9ccb9c', 'linear-gradient(#9ccb9c 1px, transparent 1px), linear-gradient(90deg, #9ccb9c 1px, transparent 1px), linear-gradient(#cfe6cf 1px, transparent 1px), linear-gradient(90deg, #cfe6cf 1px, transparent 1px)', '60px 60px, 60px 60px, 12px 12px, 12px 12px', ['#cfe6cf']),
  pat('notebook', 'Notebook', '#fffef2', '#b9cdf0', 'linear-gradient(90deg, transparent 43px, #f19a9a 43px, #f19a9a 45px, transparent 45px), linear-gradient(transparent 27px, #b9cdf0 28px)', '100% 100%, 100% 28px', ['#f19a9a']),
  pat('checker', 'Checker', '#ffffff', '#e8e8f0', 'conic-gradient(#e8e8f0 25%, #ffffff 0 50%, #e8e8f0 0 75%, #ffffff 0)', '32px 32px'),
  pat('stripes', 'Stripes', '#ffffff', '#ffe4ec', 'repeating-linear-gradient(45deg, #ffe4ec 0 12px, #ffffff 12px 24px)', 'auto'),
  pat('nightgrid', 'Night grid', '#101826', '#243247', 'linear-gradient(#243247 1px, transparent 1px), linear-gradient(90deg, #243247 1px, transparent 1px)', '24px 24px'),
  pat('nightdots', 'Night dots', '#1f2937', '#4b5563', 'radial-gradient(#4b5563 2px, transparent 2.5px)', '20px 20px'),
  { id: 'paper', name: 'Paper', group: 'texture', style: { color: '#f6efe0', image: noise('.35 .28 .18', 0.22, '.8'), size: '160px 160px' }, colors: ['#f6efe0', '#d3cab9'] },
  { id: 'linen', name: 'Linen', group: 'texture', style: { color: '#e9e3d6', image: 'repeating-linear-gradient(0deg, rgba(0,0,0,.06) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,.06) 0 1px, transparent 1px 3px)' }, colors: ['#e9e3d6', '#dad4c7'] },
  { id: 'grain', name: 'Grain', group: 'texture', style: { color: '#e6e8ec', image: noise('.2 .2 .25', 0.3, '.9'), size: '160px 160px' }, colors: ['#e6e8ec', '#b2b3b8'] },
  { id: 'noise', name: 'Noise', group: 'texture', style: { color: '#1d2330', image: noise('.9 .9 1', 0.22, '.7'), size: '160px 160px' }, colors: ['#1d2330', '#4a5061'] },
];
export const presetById = (id: unknown): Preset | undefined => PRESETS.find((p) => p.id === id);

export const IMG_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

// Untrusted input -> a safe back, or undefined (= None).
export function cleanBack(x: unknown): Back | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const b = x as Record<string, unknown>;
  if (b.t === 'color' && typeof b.color === 'string' && HEX.test(b.color)) return { t: 'color', color: b.color.toLowerCase() };
  if (b.t === 'preset' && presetById(b.id)) return { t: 'preset', id: String(b.id) };
  if (b.t === 'image' && typeof b.src === 'string' && IMG_RE.test(b.src)) {
    const fit: BackFit = b.fit === 'contain' || b.fit === 'tile' ? b.fit : 'cover';
    const ink: Ink = b.ink === INK_LIGHT ? INK_LIGHT : INK_DARK;
    const veil = typeof b.veil === 'number' && Number.isFinite(b.veil) ? Math.max(0, Math.min(0.9, b.veil)) : 0.5;
    return { t: 'image', src: b.src, fit, ink, veil };
  }
  return undefined;
}

// What to draw and which text color to use on it.
export function resolveBack(b: Back | undefined): { style: BackStyle; ink: Ink } | null {
  if (!b) return null;
  if (b.t === 'color') return { style: { color: b.color }, ink: inkFor([b.color]) };
  if (b.t === 'preset') { const p = presetById(b.id); return p ? { style: p.style, ink: inkFor(p.colors) } : null; }
  const base = b.ink === INK_DARK ? '#ffffff' : '#000000';
  const rgb = b.ink === INK_DARK ? '255, 255, 255' : '0, 0, 0';
  const veil = 'linear-gradient(rgba(' + rgb + ', ' + b.veil + '), rgba(' + rgb + ', ' + b.veil + '))';
  const img = 'url("' + b.src + '")';
  const fit = b.fit === 'tile' ? { size: 'auto, 100px auto', repeat: 'no-repeat, repeat', position: '0 0, 0 0' } : { size: 'auto, ' + b.fit, repeat: 'no-repeat, no-repeat', position: '0 0, center' };
  return { style: { color: base, image: veil + ', ' + img, ...fit }, ink: b.ink };
}

// Picture backgrounds: choose the text color and a veil strength so the worst sampled pixel still gives >= 4.5:1 (5 for margin).
// `pixels` are #rrggbb samples of the picture. The veil is white for dark text and black for light text.
export function readableOverPicture(pixels: string[]): { ink: Ink; veil: number } {
  const blend = (px: string, veilHex: string, a: number): string => {
    const p = parseInt(px.slice(1), 16), v = parseInt(veilHex.slice(1), 16);
    const ch = (s: number) => Math.round(((p >> s) & 255) * (1 - a) + ((v >> s) & 255) * a);
    return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
  };
  const all = pixels.length ? pixels : ['#808080'];
  let best: { ink: Ink; veil: number } | null = null;
  for (const ink of [INK_DARK, INK_LIGHT] as Ink[]) {
    const veilHex = ink === INK_DARK ? '#ffffff' : '#000000';
    for (let a = 0; a <= 0.9001; a += 0.05) {
      if (worstContrast(all.map((p) => blend(p, veilHex, a)), ink) >= 5) { if (!best || a < best.veil) best = { ink, veil: +a.toFixed(2) }; break; }
    }
  }
  return best || { ink: INK_DARK, veil: 0.9 };
}
export function blendOver(pixel: string, ink: Ink, veil: number): string {
  const v = ink === INK_DARK ? 255 : 0; const p = parseInt(pixel.slice(1), 16);
  return '#' + [16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - veil) + v * veil).toString(16).padStart(2, '0')).join('');
}
