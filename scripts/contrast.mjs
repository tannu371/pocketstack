// Pure contrast helpers (WCAG 2.x). Used by test/contrast.test.ts and, injected as plain functions, by contrast-audit.mjs in the browser.
// Keep this file free of imports and of anything but top-level `export function` declarations: the audit strips `export ` and runs it in the page.

// "rgb(1, 2, 3)", "rgba(1 2 3 / .5)" or "color(srgb .1 .2 .3 / .5)" -> { r, g, b, a } with r,g,b in 0..255, or null.
export function parseColor(str) {
  const s = String(str).trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
  let k = 1;
  if (!m) { m = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(s); k = 255; }
  if (!m) return null;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: parseFloat(m[1]) * k, g: parseFloat(m[2]) * k, b: parseFloat(m[3]) * k, a };
}

// Colour `fg` (with its alpha) painted over the opaque colour `bg`: the colour the eye sees.
export function blendOver(fg, bg) {
  return { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 };
}

export function lum(c) {
  const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}

// Contrast of text colour `fg` (may be translucent) over opaque background `bg`.
export function ratioOver(fg, bg) {
  const a = lum(blendOver(fg, bg)), b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// WCAG "large text": 24px+, or 18.66px+ and bold.
export function isLargeText(px, weight) { return px >= 24 || (px >= 18.66 && weight >= 700); }

// Lowest contrast of `fg` over a list of background pixels [[r,g,b], ...]. `skip` (0..1) ignores that share of the worst pixels (anti-aliasing, gradient edges).
export function worstRatio(fg, pixels, skip) {
  const rs = [];
  for (const p of pixels) rs.push(ratioOver(fg, { r: p[0], g: p[1], b: p[2], a: 1 }));
  rs.sort((x, y) => x - y);
  return rs[Math.min(rs.length - 1, Math.floor(rs.length * (skip || 0)))];
}
