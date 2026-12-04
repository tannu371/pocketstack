// Rules for the built single file. Returns a list of problems (empty = ok).
// Only an inline icon (<link rel="icon"|"apple-touch-icon" href="data:...">) may be a <link>.
const iconLink = (tag) => /\brel=["']?(?:icon|apple-touch-icon)["'\s>]/i.test(tag) && /\bhref=["']data:/i.test(tag);
const checks = [
  [/<script[^>]*\bsrc=/i, 'external script'],
  [/\b(?:src|href)=["']https?:/i, 'http(s) src/href'],
  [/url\(\s*["']?https?:/i, 'http(s) url()'],
  [/@import/, '@import'],
  [/\bfetch\s*\(/, 'fetch call'],
  [/XMLHttpRequest|WebSocket|EventSource|sendBeacon/, 'network API'],
];
export function distProblems(html) {
  const bad = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    if (!iconLink(tag) || /\b(?:src|href)=["']https?:/i.test(tag)) bad.push('link tag (external stylesheet or preload)');
  }
  for (const [re, what] of checks) if (re.test(html)) bad.push('found ' + what);
  return [...new Set(bad)];
}
