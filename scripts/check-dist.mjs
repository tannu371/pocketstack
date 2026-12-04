// After `vite build`: dist must be ONE self-contained file, <= 500 KB, with no external references.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const bad = [];
const files = readdirSync(dist);
if (files.length !== 1 || files[0] !== 'pocketstack.html') bad.push('dist must contain only pocketstack.html, found: ' + files.join(', '));
const file = join(dist, 'pocketstack.html');
const size = statSync(file).size;
const html = readFileSync(file, 'utf8');
if (size > 500 * 1024) bad.push('file is ' + size + ' bytes, limit is 512000');
const checks = [
  [/<script[^>]*\bsrc=/i, 'external script'],
  [/<link[^>]*\bhref=/i, 'link tag (external stylesheet or preload)'],
  [/\b(?:src|href)=["']https?:/i, 'http(s) src/href'],
  [/url\(\s*["']?https?:/i, 'http(s) url()'],
  [/@import/, '@import'],
  [/\bfetch\s*\(/, 'fetch call'],
  [/XMLHttpRequest|WebSocket|EventSource|sendBeacon/, 'network API'],
];
for (const [re, what] of checks) if (re.test(html)) bad.push('found ' + what);
if (bad.length) { console.error('check-dist: ' + bad.join('; ')); process.exit(1); }
console.log('built dist/pocketstack.html (' + size + ' bytes), self-contained');
