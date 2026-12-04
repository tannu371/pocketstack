// Inline CSS + JS into one HTML file: dist/pocketstack.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, 'src', f), 'utf8');
const ORDER = ['format.js', 'script.js', 'samples.js', 'app.js'];

// ES modules -> one script: drop import lines and `export` keywords.
const js = ORDER.map((f) => read(f).replace(/^import .*$/gm, '').replace(/^export (?=class|function|const|let)/gm, '')).join('\n');
if (/<\/script/i.test(js)) throw new Error('JS contains "</script": it would end the inline script early');

const out = read('index.html')
  .replace('/*__CSS__*/', () => read('style.css'))
  .replace('/*__JS__*/', () => '(function () {\n"use strict";\n' + js + '\n})();');

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'pocketstack.html'), out);
console.log('built dist/pocketstack.html (' + Buffer.byteLength(out) + ' bytes)');
