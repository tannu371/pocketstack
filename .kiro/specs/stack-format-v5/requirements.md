# Requirements: stack format v5 and PocketTalk

> **Documenting existing behavior.** This spec was written on 2026-12-04 AFTER the format (`src/format.ts`) and the interpreter (`src/script.ts`) were built and tested. It did not drive them. It restates `docs/stack-format.md`, `docs/script-language.md` and the existing tests as EARS requirements, and names the property-based tests (fast-check) that check each one. A property marked "exists" is in `test/`; a property marked "proposed" is not written yet.

## Introduction
A stack is a JSON document. PocketTalk is the small script language inside buttons and fields.

## Requirements

### F1. Versions
1. WHEN a stack has an integer `v` from 1 to 5 THE SYSTEM SHALL load it, and `normalizeStack` SHALL return a stack with `v` equal to 5.
2. WHEN `v` is missing, not an integer, below 1 or above 5 THE SYSTEM SHALL reject it with "unsupported version".
   - Property (exists, `test/format.test.ts`): older versions load; unknown versions throw.

### F2. Shape and validation
1. THE SYSTEM SHALL require at least one background and one card, each card's `bg` to name an existing background, object types in {button, field, text, image}, and `x y w h` to be finite numbers.
2. WHEN `vars` is present THE SYSTEM SHALL accept only text, finite numbers and booleans as values.
3. IF validation fails THEN THE SYSTEM SHALL throw an error that lists at most the first three problems.

### F3. Round trip
1. FOR ANY valid stack, export then import (JSON, and HTML-embedded) SHALL give back the same stack.
   - Property (exists, `test/properties.test.ts`: "export then import gives back the same stack").
2. WHEN a stack is embedded in HTML THE SYSTEM SHALL escape `<`, U+2028 and U+2029 (`jsonForHtml`) so the data cannot close the script element.
   - Property (proposed): for any string in any field, `jsonForHtml(s)` contains no `</`, and `JSON.parse` of it equals the input.

### F4. Layers (backdrops)
1. THE SYSTEM SHALL keep layers consistent after any change (`tidyLayers`): a solo layer has exactly one card and no objects; an unused solo layer is removed; there is always one background.
   - Property (exists in `test/layers.test.ts` as example tests; a random-operation property is proposed): `tidyLayers` is idempotent.

### F5. Theme and card backgrounds
1. WHEN a theme names an unknown look THE SYSTEM SHALL use the default look; WHEN the accent is not `#rrggbb` THE SYSTEM SHALL drop it.
2. WHEN a card background is not a valid color, preset or `data:image/(png|jpeg|webp|gif);base64,` URI THE SYSTEM SHALL drop it (`cleanBack`).

### P1. Parsing
1. FOR ANY text THE PARSER SHALL return without throwing; syntax problems are returned as errors with line numbers.
   - Property (exists): "parser never throws on random text".
### P2. Running
1. FOR ANY text that parses, running a handler SHALL either finish or fail only with a `ScriptError`.
   - Property (exists): "anything that parses runs, and fails only with ScriptError".
2. THE SYSTEM SHALL stop a script after 20000 steps with a `ScriptError`.
3. Arithmetic with `+ - * / ( )` SHALL match JavaScript; division by zero SHALL be a `ScriptError`.
   - Properties (exist): "arithmetic matches JavaScript", "division by zero is a ScriptError".
4. Variables SHALL be shared by all cards and saved with the stack; a `__proto__` key SHALL stay plain data.
