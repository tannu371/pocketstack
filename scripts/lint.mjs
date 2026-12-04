// Lint: syntax-check every source file and enforce "no network at runtime".
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;
const fail = (m) => { console.error('lint: ' + m); bad++; };

for (const dir of ['src', 'scripts', 'test']) {
  for (const f of readdirSync(join(root, dir))) {
    const p = join(root, dir, f);
    if (/\.m?js$/.test(f)) {
      try { execFileSync(process.execPath, ['--check', p], { stdio: 'pipe' }); } catch (e) { fail(p + ': ' + String(e.stderr).split('\n').slice(0, 4).join(' ')); }
    }
  }
}
const forbidden = [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /\b(src|href)=["']https?:/, /url\(\s*["']?https?:/, /@import/, /\beval\s*\(/, /new Function/, /\binnerHTML\s*=/];
for (const f of readdirSync(join(root, 'src'))) {
  const text = readFileSync(join(root, 'src', f), 'utf8');
  for (const re of forbidden) if (re.test(text)) fail('src/' + f + ' matches forbidden pattern ' + re);
}
if (bad) process.exit(1);
console.log('lint ok');
