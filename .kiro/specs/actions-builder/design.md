# Design: Actions builder

> Written 2026-12-04 before the work, by a Kiro Crew worker session. It drove `tasks.md`.

## Shape
Two layers. `src/actions.ts` is pure TypeScript with no DOM: a step model, `stepsToScript`, `scriptToSteps`, and small helpers (counter names, a plain sentence per step). The UI in `src/app.ts` and `src/style.css` only edits a step list and calls these.

## Model
```
Value  = text(v) | num(v) | field(name) | counter(name)
Obj    = me | {kind: button|field|text|image, name}
Target = counter(name) | Obj
Step   = go(dir) | goCard(value) | show(obj) | hide(obj) | setText(obj, value)
       | remember(counter, value) | addTo(counter, value) | answer(value)
       | ask(question, keepIn?: counter or field) | beep
       | if(cond, then[], else[]) | repeat(count: value, body[])
Cond   = value  is | isnot | contains | more | less  value
```
Event is `mouseUp` or `openCard`. One handler per script.

## Codegen (existing grammar only)
| Step | Script |
|---|---|
| go next/prev/first/last | `go next card` ... |
| goCard | `go to card 3` / `go to card "Name"` |
| show / hide | `show button "A"` |
| setText | `set text of field "A" to <value>` |
| remember | `put <value> into total` |
| addTo | `add <value> to total` |
| answer | `answer <value>` |
| ask | `ask <value>` then optional `put it into <target>` |
| if | `if a = b then` / `else` / `end if` (is `=`, is not `<>`, contains, more `>`, less `<`) |
| repeat | `repeat N times` / `end repeat` |

Values: text `"..."` (a quote mark becomes `'`, a line break becomes a space, because PocketTalk strings cannot hold them), number, `field "x"`, counter name.

Counter names are one word of letters, digits and `_`, lower case, and not a PocketTalk word (`it`, `me`, `field`, `then`...). The UI turns "Total pages" into `total_pages`.

## scriptToSteps
Parse with `parseScript`. Refuse (with a plain reason) on: parse errors, more than one handler, a handler other than the two events, `--` comments outside quotes, `global`, any expression that is not one Value, `set` of size or place, any `if` condition that is not one comparison. `put v into field` and `set text` both become `setText`. Reasons are plain words, never grammar terms. Nothing is rewritten: the text changes only when the person edits a step.

## UI
Props dialog: the Script label becomes an "Actions" section: event chooser (`makeChoice`, segmented), a list of step cards (sentence + inline pickers/inputs + up, down, delete), `+ Add a step` opening a themed sheet (`<dialog>`, same dialog stack as `makeChoice` sheets), "Try it", and a `<details>` "Advanced: see or edit the script" holding the textarea and its error line.
Sync rules: steps edit -> regenerate text, textarea updated. Textarea `change` (blur) -> `scriptToSteps`; ok -> rebuild step list; not ok -> custom-script note, text untouched. The step list is the working state until Done; Done saves the textarea text (as now), so the existing undo step and Cancel behave as before. While "custom script" is shown, step buttons are hidden, so nothing can overwrite the text.
"Try it" runs the current text through the same `fire` path on a snapshot: the stack is snapshotted before and restored after through the undo history rules (one undo entry), so a tap in the dialog is reversible by Undo.

## Fallbacks
Plain buttons, `<details>`, `<dialog>` already shimmed by `installDialogShim`; no new CSS features beyond those in `src/style.css` (lightningcss lowers for the targets). Reorder is by buttons, not drag, so it works by touch and keyboard.

## Risks
Large step lists (40) re-render the whole list on each edit: acceptable, measured in verify. Quotes in typed words are altered (shown as `'`): stated in the docs.
