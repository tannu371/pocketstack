// Search for the "Add a step" sheet and for long pickers. The matcher is pure (unit tested); makeSearchBox is the one themed search field.
export interface Searchable { label: string; group?: string; hint?: string; syn?: string[] }

const norm = (s: string): string => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
const wordsOf = (s: string): string[] => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

// Lower is better; null = no match.
//  0 label starts with the text   1 initials ("gn", "sm", "aac")   2 a word starts with it   3 text is inside label, group or hint   4 a synonym matches
export function matchScore(item: Searchable, query: string): number | null {
  const q = norm(query); if (!q) return 0;
  const label = norm(item.label), lw = wordsOf(item.label);
  if (label.startsWith(q)) return 0;
  const flat = q.replace(/ /g, '');
  if (flat.length >= 2 && !q.includes(' ')) {
    const ini = lw.map((w) => w[0]).join('');
    let k = 0; for (const c of ini) if (c === flat[k]) k++; // letters in order, starting with the first word
    if (ini[0] === flat[0] && k === flat.length) return 1;
    if (ini.includes(flat)) return 1; // first letters of consecutive words
  }
  const tokens = q.split(' ');
  const hay = [label, norm(item.group || ''), norm(item.hint || '')];
  const hayWords = hay.flatMap(wordsOf);
  if (tokens.every((t) => lw.some((w) => w.startsWith(t)))) return 2;
  if (hay.some((h) => h.includes(q)) || tokens.every((t) => hay.some((h) => h.includes(t)))) return 3;
  const syn = (item.syn || []).map(norm);
  if (syn.some((s) => s.includes(q) || wordsOf(s).some((w) => w.startsWith(q))) || tokens.every((t) => syn.some((s) => s.includes(t)) || hayWords.some((w) => w.startsWith(t)))) return 4;
  return null;
}
// The matches, best first. The same text always gives the same order (ties keep the original order).
export function rankItems<T extends Searchable>(items: T[], query: string): T[] {
  if (!norm(query)) return items.slice();
  const scored: { it: T; s: number; i: number }[] = [];
  items.forEach((it, i) => { const s = matchScore(it, query); if (s !== null) scored.push({ it, s, i }); });
  return scored.sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.it);
}

// ---------- the search field ----------
export interface SearchBox { el: HTMLElement; input: HTMLInputElement; clear(): void; setCount(n: number, shown: boolean): void }
export interface SearchConfig { label: string; listId: string; onInput(text: string): void; onEnter(): void; onDown(): void; onEscape(): boolean }
const SVG = 'http://www.w3.org/2000/svg';
const svg = (paths: string): SVGElement => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); for (const d of paths.split('|')) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.appendChild(p); } return s; };
export function makeSearchBox(cfg: SearchConfig): SearchBox {
  const el = document.createElement('div'); el.className = 'act-search';
  const ic = svg('M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13z|M15.5 15.5L20 20'); ic.setAttribute('class', 'act-search-ic');
  const input = document.createElement('input'); input.type = 'text'; input.className = 'act-search-in';
  input.setAttribute('role', 'searchbox'); input.setAttribute('aria-label', cfg.label); input.setAttribute('aria-controls', cfg.listId);
  input.placeholder = cfg.label; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('autocapitalize', 'off'); input.setAttribute('autocorrect', 'off'); input.setAttribute('enterkeyhint', 'search');
  const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ico-btn act-search-x'; x.setAttribute('aria-label', 'Clear search'); x.title = 'Clear search'; x.hidden = true; x.appendChild(svg('M6 6l12 12|M18 6L6 18'));
  const live = document.createElement('span'); live.className = 'sr'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  const change = () => { x.hidden = !input.value; cfg.onInput(input.value); };
  input.addEventListener('input', change);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); cfg.onDown(); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); cfg.onEnter(); }
    else if (e.key === 'Escape') { if (input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; change(); } else if (cfg.onEscape()) { e.stopPropagation(); } } // first Escape clears the text, the next one closes the sheet
  });
  x.addEventListener('click', () => { input.value = ''; change(); input.focus(); });
  el.append(ic, input, x, live);
  return { el, input, clear() { input.value = ''; x.hidden = true; live.textContent = ''; }, setCount(n, shown) { live.textContent = shown ? (n === 0 ? 'Nothing matches' : n + (n === 1 ? ' step found' : ' steps found')) : ''; } };
}
// Show the keyboard-first field on devices with a mouse or pen; on a touch phone it would cover half the screen as soon as the sheet opens.
export const canAutofocus = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
