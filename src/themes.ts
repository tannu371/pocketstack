// Looks (theme packs) and accent colors. The CSS for each look lives in style.css under [data-look="<id>"].
export interface Look { id: string; name: string; about: string; dark?: boolean }

// `dark: true` means the look is always dark, whatever Light / Dark / Auto says.
export const LOOKS: readonly Look[] = [
  { id: 'retro', name: 'Old Computer', about: '90s desktop windows, pixels and gray bevels.' },
  { id: 'boxes', name: 'Tidy Boxes', about: 'Rounded tiles of different sizes in a grid.' },
  { id: 'grid', name: 'Clean Grid', about: 'Thin lines, big type, one accent color.' },
  { id: 'warm', name: 'Warm Paper', about: 'Oatmeal paper and book-style serif type.' },
  { id: 'gadget', name: 'Gadget Panel', about: 'A hardware panel with lights and switches.' },
  { id: 'glow', name: 'Midnight Glow', about: 'Pure black with a soft glow and fine lines.', dark: true },
  { id: 'glass', name: 'Floating Glass', about: 'See-through frosted panels over color.' },
  { id: 'neon', name: 'Neon Command', about: 'Angled panels and glowing text on a radar.', dark: true },
  { id: 'chunky', name: 'Chunky Outline', about: 'Thick black lines and loud clashing colors.' },
  { id: 'toy', name: 'Squishy Toy', about: 'Puffy pastel clay buttons that squish.' },
  { id: 'sketch', name: 'Sketchbook', about: 'Wobbly pen lines on notebook paper.' },
  { id: 'collage', name: 'Cutout Collage', about: 'Ripped paper, dots and tape.' },
  { id: 'shiny', name: 'Shiny 2000', about: 'Glossy gel buttons, bubbles and sky.' },
  { id: 'terminal', name: 'Green Screen', about: 'Old terminal text on a dark glowing screen.', dark: true },
  { id: 'cinema', name: 'Cinema Scroll', about: 'Cards in 3D that swing like a camera.' },
];

export const DEFAULT_LOOK = 'retro';

// Look ids from earlier versions (saved in the browser or inside stacks) and the nearest current look.
export const LOOK_MIGRATION: Readonly<Record<string, string>> = {
  paper: 'retro', squishy: 'toy', blocks: 'chunky', pillow: 'toy', reallife: 'gadget', clean: 'grid', boxes: 'boxes', flat: 'boxes',
  cards: 'boxes', frosted: 'glass', drops: 'glass', aurora: 'glow', midnight: 'glow', chunky: 'chunky', shiny: 'shiny', neon: 'neon', layers: 'cinema',
};
// A known id stays; an old id maps to its nearest look; anything else is the default look.
export function migrateLook(id: unknown): string {
  if (typeof id !== 'string') return DEFAULT_LOOK;
  if (LOOKS.some((l) => l.id === id)) return id;
  return Object.prototype.hasOwnProperty.call(LOOK_MIGRATION, id) ? LOOK_MIGRATION[id] : DEFAULT_LOOK;
}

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
  const out: Theme = { look: migrateLook(t.look) };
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

// Green Screen text follows the accent: the accent, lightened until it reads on near-black (>= 7:1). Returns the three text colors.
export function phosphor(accent: string): { ink: string; soft: string } {
  const n = parseInt(accent.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const hex = () => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  let k = 0;
  while (contrast(hex(), '#000000') < 7 && k++ < 40) { r += (255 - r) * 0.1; g += (255 - g) * 0.1; b += (255 - b) * 0.1; }
  const ink = hex();
  const soft = '#' + [r, g, b].map((v) => Math.round(v * 0.82 + 255 * 0.0).toString(16).padStart(2, '0')).join('');
  return { ink, soft: contrast(soft, '#000000') >= 4.5 ? soft : ink };
}
