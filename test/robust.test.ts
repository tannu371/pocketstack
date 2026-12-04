// Import robustness: whatever a file contains, parseStack either returns a usable stack or throws a plain Error (never a TypeError, never hangs).
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MAX_IMPORT_CHARS, newStack, parseStack, serializeStack } from '../src/format';

const plain = (fn: () => unknown): string => { try { fn(); return ''; } catch (e) { expect(e).toBeInstanceOf(Error); expect((e as Error).constructor).toBe(Error); return (e as Error).message; } };

describe('malformed imports', () => {
  it.each(['', ' ', 'not json', '{', '[]', 'null', '42', '"text"', 'true', '{}', '{"v":5}', '{"v":"5","cards":[],"backgrounds":[]}'])('rejects %j with a plain message', (t) => {
    expect(plain(() => parseStack(t))).toMatch(/stack|JSON/i);
  });
  it('rejects wrong versions', () => {
    for (const v of [0, -1, 6, 99, 1.5, '5', null]) { const s = JSON.parse(serializeStack(newStack())); s.v = v; expect(plain(() => parseStack(JSON.stringify(s)))).toMatch(/version/); }
  });
  it('rejects wrong shapes inside a stack', () => {
    const base = () => JSON.parse(serializeStack(newStack()));
    const cases: ((s: any) => void)[] = [
      (s) => { s.cards = 'x'; }, (s) => { s.cards = [null]; }, (s) => { s.cards = [1]; }, (s) => { s.backgrounds = [null]; }, (s) => { s.cards[0].objects = [null]; },
      (s) => { s.cards[0].objects = [{ type: 'button', x: 'a', y: 0, w: 1, h: 1 }]; }, (s) => { s.cards[0].bg = 'nope'; }, (s) => { s.vars = []; }, (s) => { s.vars = { a: {} }; },
      (s) => { s.theme = 5; },
    ];
    for (const f of cases) { const s = base(); f(s); expect(plain(() => parseStack(JSON.stringify(s))), JSON.stringify(s)).not.toBe(''); }
  });
  it('keeps __proto__ keys as data', () => {
    const s = JSON.parse(serializeStack(newStack())); s.vars = JSON.parse('{"__proto__": "x"}');
    const r = parseStack(JSON.stringify(s));
    expect(Object.getPrototypeOf(r.vars)).toBe(Object.prototype);
    expect(({} as any).x).toBeUndefined();
  });
  it('rejects a file over the import limit with a plain message before parsing it', () => {
    const msg = plain(() => parseStack(' '.repeat(MAX_IMPORT_CHARS + 1)));
    expect(msg).toMatch(/too big/i);
  });
  it('accepts a big but fair stack (many cards)', () => {
    const s = newStack(); const c = s.cards[0];
    for (let i = 0; i < 500; i++) s.cards.push({ ...c, id: 'c' + i, objects: [] });
    expect(parseStack(serializeStack(s)).cards.length).toBe(501);
  });
});

describe('fuzz', () => {
  it('any JSON value gives a stack or a plain Error', () => {
    fc.assert(fc.property(fc.jsonValue(), (v) => { plain(() => parseStack(JSON.stringify(v))); }), { numRuns: 400 });
  });
  it('any text gives a stack or a plain Error', () => {
    fc.assert(fc.property(fc.fullUnicodeString(), (t) => { plain(() => parseStack(t)); }), { numRuns: 300 });
  });
  it('a valid stack with mutated fields never throws a TypeError', () => {
    const arb = fc.record({ name: fc.anything(), vars: fc.anything(), theme: fc.anything(), cardName: fc.anything(), back: fc.anything(), bg: fc.anything(), objText: fc.anything() });
    fc.assert(fc.property(arb, (m) => {
      const s: any = JSON.parse(serializeStack(newStack()));
      s.name = m.name; s.vars = m.vars; s.theme = m.theme; s.cards[0].name = m.cardName; s.cards[0].back = m.back; s.cards[0].objects = [{ type: 'text', x: 0, y: 0, w: 5, h: 5, text: m.objText }];
      plain(() => parseStack(JSON.stringify(s)));
    }), { numRuns: 300 });
  });
});

describe('pictures in imported files', () => {
  const withSrc = (src: unknown) => { const s: any = JSON.parse(serializeStack(newStack())); s.cards[0].objects = [{ type: 'image', x: 0, y: 0, w: 50, h: 50, src }]; s.backgrounds[0].objects = [{ type: 'image', x: 0, y: 0, w: 50, h: 50, src }]; return parseStack(JSON.stringify(s)); };
  it('drops a web address, a javascript: URI and non-strings, so opening a file never makes a request', () => {
    for (const src of ['https://example.com/x.png', 'http://a/b', '//a/b.png', 'javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 5, {}, null]) {
      const r = withSrc(src); expect(r.cards[0].objects[0].src, String(src)).toBe(''); expect(r.backgrounds[0].objects[0].src).toBe('');
    }
  });
  it('keeps a real data URI picture', () => {
    const ok = 'data:image/png;base64,iVBORw0KGgo=';
    expect(withSrc(ok).cards[0].objects[0].src).toBe(ok);
  });
});
