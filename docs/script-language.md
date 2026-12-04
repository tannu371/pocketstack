# PocketTalk script language

HyperTalk-inspired. A script is a list of handlers. Keywords are case-insensitive. `--` starts a comment.

```
on mouseUp
  ask "Your name?"
  put "Hi, " & it into field "Greeting"
  if field "Greeting" contains "Zed" then
    play beep
  else
    go next card
  end if
end mouseUp
```

## Handlers
`on mouseUp` (button tapped), `on openCard` (runs for every object when its card is shown in play mode).

## Commands
- `go next card` / `go previous card` / `go first card` / `go last card` (next/previous wrap around)
- `go to card 3` / `go to card "Name"`
- `show <object>` / `hide <object>`
- `set <text|name|visible|left|top|width|height> of <object> to <value>`
- `put <value> into <object|variable>` ; `add <number> to <object|variable>`
- `global name, name` (optional: makes sure the variables exist and are empty; every variable is already shared by all cards and scripts)
- `play beep` (or `beep`)
- `open link <value>`: opens a web address, only after the person taps Open in a confirm dialog (every time, no "remember"). Only `http`, `https`, `mailto` and `tel` links work, at most 2048 characters, with no spaces; `javascript:`, `data:`, `file:` and anything else stops the script with a plain error. Works only from a tap (`on mouseUp`), never from `on openCard`.
- `copy <value>`: puts text on the clipboard and shows a "Copied" toast. If the browser blocks both clipboard methods, a box with the text and a Select all button opens instead. Works only from a tap. Example: `copy "Name: " & field "Name" & " Score: " & score`
- `ask "question"` (result goes to `it`) ; `answer "message"`
- `if <cond> then` ... `else` ... `end if` ; `repeat N times` ... `end repeat`

## Objects
`me`, or `button|field|text|image "Name"` (case-insensitive; searches the card, then its background). `field "x"` as a value is its text.

## Expressions
Strings `"..."`, numbers, `true/false/empty`, variables, `it`, `&` (join), `&&` (join with space), `+ - * /`, `= <> < > <= >= contains`, `and or not`, `random N`, `number of cards`, `all fields` (one line `Name: value` for each field on the current card and its backdrop). Numeric-looking strings compare as numbers. An unknown variable evaluates to its own name (as in HyperTalk). Variables are global to the stack: set on one card, read on any other. They are saved in the stack (`vars`), so they survive reload, Export HTML and Export JSON. `it` is saved too.

## Errors and limits
Parse errors list line numbers (shown live in the Props dialog; a script with errors does not run). Runtime errors show a toast with the line. A run stops after 20000 steps. `ask`/`answer` use the browser's native prompt/alert (synchronous).

## Actions builder (steps)
The Props dialog has an **Actions** area where a person builds a handler from plain steps instead of typing it. `src/actions.ts` writes the script (`stepsToScript`) and reads one back (`scriptToSteps`). It uses only the grammar above and does not change the interpreter. The text script stays under **Advanced** and is the saved value; the two stay in sync.

| Step | Script it writes |
|---|---|
| Go to the next, previous, first or last card | `go next card`, `go previous card`, ... |
| Go to a chosen card | `go to card "Name"` |
| Show / Hide something | `show button "A"` / `hide text "B"` |
| Set the text of something | `set text of field "A" to <value>` |
| Remember a number or words | `put <value> into counter` |
| Add a number to a counter | `add <value> to counter` |
| Show a message | `answer <value>` |
| Ask a question (keep the answer) | `ask <value>` then `put it into counter` or a field |
| Play a beep | `play beep` |
| Copy my answers to the clipboard | `copy <value>` (value can be `all fields`) |
| Open a web link | `open link <value>` |
| If / then / otherwise | `if <value> = / <> / contains / > / < <value> then` ... `else` ... `end if` |
| Repeat | `repeat <number> times` ... `end repeat` |

A value is typed words, a number, `field "Name"` or a counter. A counter is a script variable with a one-word lower-case name (the UI turns "Total pages" into `total_pages`; names such as `it` or `field` are not allowed). Typed words cannot hold a quote mark or a line break (PocketTalk strings cannot), so `"` becomes `'` and a line break becomes a space.

The builder shows a script as steps only when every line is one of the steps above, in one `on mouseUp` or one `on openCard` handler, with no `--` notes. Anything else (joining words with `&`, math, `global`, `set width`, two handlers, a syntax error) is a **custom script**: the Actions area says so, the text is never changed, and it can be edited under Advanced. Of the 33 scripts in the built-in samples, 24 show as steps and 9 (the ones that join words) stay custom (`test/actions.test.ts`). In the three starters and six app ideas, 113 of 165 scripts show as steps and 52 stay custom (`test/apps.test.ts`); none gives an error.

Search in **+ Add a step**: type to filter the steps and recipes as you type. It matches the step's words, its group, its hint and a few hidden synonyms (for example "forward" finds Go to the next card, "url" finds Open a web link), and it matches initials: `sm` finds Show a message, `gtn` or `gn` finds Go to the next card, `aac` finds Add a number to a counter. Best matches come first (label starts with the text, initials, start of a word, inside the text, synonym). With a search the list is flat and each row shows its group as a small tag. Enter adds the first result, Down arrow moves into the list, Escape clears the text and a second Escape closes the sheet. Pickers inside a step (cards, things, counters) get the same box when they list more than 8 entries. The box is not focused automatically on touch phones, so the keyboard does not cover the list. Code: `src/stepsearch.ts`.
