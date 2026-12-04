// Build-time CSS compatibility for browsers without color-mix() (Safari < 16.2, Chrome < 111, Firefox < 113).
// Source CSS stays readable: color-mix(in srgb, var(--shade) 45%, transparent).
// The build turns that into rgba(var(--shade-rgb), .45) and adds `--shade-rgb: r, g, b;` next to every `--shade: #rrggbb;`.
// shortcut: only "color-mix(in srgb, var(--token) N%, transparent)" is supported (all that looks.css uses); anything else fails the build loudly.
const MIX = /color-mix\(\s*in srgb\s*,\s*var\((--[a-z0-9-]+)\)\s+(\d+(?:\.\d+)?)%\s*,\s*transparent\s*\)/g;

export function colorMixFallback(css) {
  const names = new Set();
  let out = css.replace(MIX, (_m, name, pct) => { names.add(name); return 'rgba(var(' + name + '-rgb), ' + +(pct / 100).toFixed(4) + ')'; });
  const left = /color-mix\(/.exec(out);
  if (left) throw new Error('css-compat: unsupported color-mix() form near: ' + out.slice(left.index, left.index + 80));
  for (const name of names) {
    const decl = new RegExp('(' + name + ')\\s*:\\s*#([0-9a-fA-F]{6})\\s*;', 'g');
    out = out.replace(decl, (m, n, hex) => {
      const v = parseInt(hex, 16);
      return m + ' ' + n + '-rgb: ' + ((v >> 16) & 255) + ', ' + ((v >> 8) & 255) + ', ' + (v & 255) + ';';
    });
  }
  return out;
}

export function colorMixPlugin() {
  return { name: 'pocketstack-color-mix-fallback', enforce: 'pre', transform(code, id) { return /\.css($|\?)/.test(id) ? { code: colorMixFallback(code), map: null } : null; } };
}
