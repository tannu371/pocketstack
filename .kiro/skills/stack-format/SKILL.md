---
name: stack-format
description: Use when reading, changing or validating the PocketStack stack JSON format or the export/embedding of stacks.
---
1. Read `docs/stack-format.md` (or `npm run search -- "stack format"`).
2. Code lives in `src/format.js`. Change the format only with a `FORMAT_VERSION` bump, update the doc, and extend `test/format.test.mjs`.
3. Embedded JSON must go through `jsonForHtml`. Validate imports with `parseStack`.
4. Run `npm test`.
