// Looks (theme packs) and accent colors. The CSS for each look lives in style.css under [data-look="<id>"].
export interface Look { id: string; name: string; about: string; dark?: boolean }

// `dark: true` means the look is always dark, whatever Light / Dark / Auto says.
export const LOOKS: readonly Look[] = [
  { id: 'paper', name: 'Paper & Ink', about: 'Cream paper, black ink. The original.' },
  { id: 'squishy', name: 'Squishy', about: 'Puffy, soft, rounded shapes.' },
  { id: 'blocks', name: 'Bold Blocks', about: 'Big flat blocks of bright color.' },
  { id: 'pillow', name: 'Soft Pillow', about: 'Shapes that rise and sink into one color.' },
  { id: 'reallife', name: 'Real Life', about: 'Leather, paper and stitching.' },
  { id: 'clean', name: 'Clean Paper', about: 'Lots of space, one accent color.' },
  { id: 'boxes', name: 'Tidy Boxes', about: 'Rounded boxes of different sizes.' },
  { id: 'flat', name: 'Flat Color', about: 'Solid colors, no shadows.' },
  { id: 'cards', name: 'Cards & Shadows', about: 'Cards that float above the page.' },
  { id: 'frosted', name: 'Frosted Glass', about: 'See-through, blurry panels.' },
  { id: 'drops', name: 'Water Drops', about: 'Round, glassy, shiny drops.' },
  { id: 'aurora', name: 'Northern Lights', about: 'A slow, glowing color sky.', dark: true },
  { id: 'midnight', name: 'Midnight', about: 'Pure black. Easy on the eyes.', dark: true },
  { id: 'chunky', name: 'Chunky Outline', about: 'Thick black lines and loud colors.' },
  { id: 'shiny', name: 'Shiny 2000', about: 'Chrome, bubbles and pill buttons.' },
  { id: 'neon', name: 'Neon Control Room', about: 'Glowing lines on a dark screen.', dark: true },
  { id: 'layers', name: 'Floating Layers', about: 'Soft shapes stacked in depth.' },
];

export const DEFAULT_LOOK = 'paper';
export const SWATCHES: readonly { name: string; hex: string }[] = [
  { name: 'Tomato', hex: '#d93a2b' }, { name: 'Sunset', hex: '#e8661c' }, { name: 'Honey', hex: '#f2b705' },
  { name: 'Lime', hex: '#8cc63f' }, { name: 'Mint', hex: '#2fc7a0' }, { name: 'Ocean', hex: '#0f6fb5' },
  { name: 'Sky', hex: '#4fb3f6' }, { name: 'Grape', hex: '#7b3fc4' }, { name: 'Rose', hex: '#e8478b' },
  { name: 'Slate', hex: '#4a5568' },
];

export interface Theme { look: string; accent?: string }

export const isLookId = (id: unknown): boolean => LOOKS.some((l) => l.id === id);
export const lookById = (id: unknown): Look => LOOKS.find((l) => l.id === id) || LOOKS[0];
export const isHexColor = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);

// Untrusted input -> a safe theme, or undefined when there is nothing usable.
export function cleanTheme(input: unknown): Theme | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const t = input as { look?: unknown; accent?: unknown };
  const out: Theme = { look: isLookId(t.look) ? (t.look as string) : DEFAULT_LOOK };
  if (isHexColor(t.accent)) out.accent = t.accent.toLowerCase();
  return out;
}

// WCAG 2.x relative luminance and contrast ratio.
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
// Text color for use on top of an accent: black or white, whichever reads better (always >= 4.5:1).
export function onAccent(hex: string): string { return contrast(hex, '#000000') >= contrast(hex, '#ffffff') ? '#000000' : '#ffffff'; }
