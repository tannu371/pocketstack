// Local TF-IDF search over docs/*.md and AGENTS.md. Usage: npm run search -- "query words"
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const words = (t) => t.toLowerCase().match(/[a-z0-9_]{2,}/g) || [];
const files = readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => 'docs/' + f).concat('AGENTS.md');
const chunks = [];
for (const f of files) {
  let title = f;
  for (const part of readFileSync(join(root, f), 'utf8').split(/\n(?=#{1,3} )/)) {
    const h = /^#{1,3} (.*)/.exec(part); if (h) title = h[1];
    chunks.push({ f, title, text: part.trim(), tf: words(part).reduce((m, w) => (m[w] = (m[w] || 0) + 1, m), {}) });
  }
}
const q = words(process.argv.slice(2).join(' '));
if (!q.length) { console.error('usage: npm run search -- "words"'); process.exit(1); }
const idf = (w) => Math.log(1 + chunks.length / (1 + chunks.filter((c) => c.tf[w]).length));
const hits = chunks.map((c) => ({ c, s: q.reduce((a, w) => a + (c.tf[w] ? (1 + Math.log(c.tf[w])) * idf(w) : 0), 0) }))
  .filter((h) => h.s > 0).sort((a, b) => b.s - a.s).slice(0, 3);
if (!hits.length) console.log('no matches');
for (const { c, s } of hits) console.log('## ' + c.f + ' > ' + c.title + ' (' + s.toFixed(2) + ')\n' + c.text.split('\n').slice(0, 12).join('\n') + '\n');
