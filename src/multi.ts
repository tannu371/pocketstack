// Adding several pictures at once: choosing which files to use, laying them out on a card, and adding them in one step.
// Pure functions (no DOM) so test/multi.test.ts can check them. The file reading is in app.ts.
import { CARD_H, CARD_W, newCard, newObject, tidyLayers, type Card, type Stack } from './format';
import type { Back } from './backs';

export const MAX_BATCH = 20;           // pictures taken at once
export const SOFT_BYTES = 2_500_000;   // above this the stack is "getting big": say so
export const HARD_BYTES = 4_200_000;   // above this nothing more is added (localStorage holds about 5 MB)
export interface Item { src: string; name: string; back?: Back }
export interface FileLike { name: string; type?: string }

// Which files to read: images only, at most MAX_BATCH, in the order picked.
export function chooseFiles<T extends FileLike>(files: T[], max = MAX_BATCH): { use: T[]; skipped: string[]; over: number } {
  const use: T[] = [], skipped: string[] = []; let over = 0;
  for (const f of files) {
    const ok = !f.type ? /\.(png|jpe?g|gif|webp|bmp|avif|heic|heif|svg)$/i.test(f.name) : /^image\//.test(f.type);
    if (!ok) skipped.push(f.name || 'a file'); else if (use.length >= max) over++; else use.push(f);
  }
  return { use, skipped, over };
}
export const baseName = (file: string): string => file.replace(/\.[^.\\/]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40);
export const stackBytes = (s: Stack): number => JSON.stringify(s).length;
// How many of these pictures still fit under the hard limit, given the stack's current size.
export function fitCount(current: number, items: { src: string }[], hard = HARD_BYTES): number {
  let total = current, n = 0;
  for (const it of items) { total += it.src.length + 200; if (total > hard) break; n++; }
  return n;
}

export interface Rect { x: number; y: number; w: number; h: number }
// n boxes in a tidy grid inside a w x h card: the column count that makes the boxes biggest. Never overlap, never leave the card.
export function gridLayout(n: number, w = CARD_W, h = CARD_H, margin = 12, gap = 8): Rect[] {
  if (n <= 0) return [];
  const innerW = Math.max(1, w - 2 * margin), innerH = Math.max(1, h - 2 * margin);
  let best = { cols: 1, rows: n, size: -1 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = (innerW - (cols - 1) * gap) / cols, ch = (innerH - (rows - 1) * gap) / rows;
    const size = Math.min(cw, ch);
    if (size > best.size + 1e-9) best = { cols, rows, size };
  }
  const { cols, rows } = best;
  const cw = Math.max(1, Math.floor((innerW - (cols - 1) * gap) / cols)), ch = Math.max(1, Math.floor((innerH - (rows - 1) * gap) / rows));
  const usedW = cols * cw + (cols - 1) * gap, usedH = rows * ch + (rows - 1) * gap;
  const x0 = Math.max(0, Math.floor((w - usedW) / 2)), y0 = Math.max(0, Math.floor((h - usedH) / 2));
  const out: Rect[] = [];
  for (let i = 0; i < n; i++) out.push({ x: x0 + (i % cols) * (cw + gap), y: y0 + Math.floor(i / cols) * (ch + gap), w: cw, h: ch });
  return out;
}
// One picture, centered, as big as the card allows.
export function centerLayout(w = CARD_W, h = CARD_H, margin = 20): Rect {
  const bw = Math.max(1, w - 2 * margin), bh = Math.max(1, h - 2 * margin);
  return { x: margin > w ? 0 : margin, y: margin > h ? 0 : margin, w: bw, h: bh };
}

// All pictures on this card (one undo step: the caller wraps this in one mutate). The first fills `into` when given.
export function addToCard(card: Card, items: Item[], into?: string): void {
  const target = into ? card.objects.find((o) => o.id === into) : undefined;
  const boxes = gridLayout(items.length);
  let rest = items, at = 0;
  if (target && items.length) { Object.assign(target, boxes[0], { src: items[0].src }); if (!target.name || target.name === 'Image') target.name = items[0].name || target.name; rest = items.slice(1); at = 1; }
  rest.forEach((it, i) => card.objects.push(newObject('image', { ...boxes[i + at], src: it.src, name: it.name || 'Image' })));
}
// One new card per picture, after card number `after`, in picked order. asBack: the picture is the card's background instead of an object.
export function addCards(s: Stack, after: number, items: Item[], asBack = false): number {
  const src = s.cards[after], first = after + 1;
  const made = items.map((it) => {
    const c = newCard(src.bg, it.name);
    if (asBack && it.back) c.back = it.back; else { const r = centerLayout(); c.objects.push(newObject('image', { ...r, src: it.src, name: it.name || 'Image' })); }
    return c;
  });
  s.cards.splice(first, 0, ...made);
  tidyLayers(s);
  return made.length;
}
