import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HELP_STEPS } from '../src/help';

test('help has 6 to 8 short steps and the same words are in docs/help-text.md', () => {
  const doc = readFileSync(new URL('../docs/help-text.md', import.meta.url), 'utf8');
  assert.ok(HELP_STEPS.length >= 6 && HELP_STEPS.length <= 8);
  for (const s of HELP_STEPS) {
    assert.ok(s.text.length <= 110, 'one short line: ' + s.title);
    assert.ok(doc.includes(s.title) && doc.includes(s.text), 'docs/help-text.md is missing: ' + s.title);
    assert.match(s.icon, /^[MmLlHhVvZzAaCcQqSs0-9 ,.\-]+$/);
  }
  assert.equal(HELP_STEPS.filter((s) => s.code).length, 1);
});
