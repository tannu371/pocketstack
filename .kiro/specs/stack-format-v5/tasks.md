# Tasks: stack format v5 and PocketTalk

> Documenting existing behavior. The first group is already done and is listed for traceability. Written 2026-12-04.

## Already in the repo
- [x] Format versions 1 to 5 with upgrade (`test/format.test.ts`)
- [x] Parser never throws, run only fails with ScriptError, arithmetic and division properties (`test/properties.test.ts`)
- [x] Export/import round trip as JSON and embedded HTML property
- [x] Layers, themes and card backgrounds example tests

## Proposed (not done unless ticked)
- [ ] `jsonForHtml` property: no `</` in output, parses back to the input
- [ ] `tidyLayers` idempotence property over random layer operations
