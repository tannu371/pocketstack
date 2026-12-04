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
- `ask "question"` (result goes to `it`) ; `answer "message"`
- `if <cond> then` ... `else` ... `end if` ; `repeat N times` ... `end repeat`

## Objects
`me`, or `button|field|text|image "Name"` (case-insensitive; searches the card, then its background). `field "x"` as a value is its text.

## Expressions
Strings `"..."`, numbers, `true/false/empty`, variables, `it`, `&` (join), `&&` (join with space), `+ - * /`, `= <> < > <= >= contains`, `and or not`, `random N`, `number of cards`. Numeric-looking strings compare as numbers. An unknown variable evaluates to its own name (as in HyperTalk). Variables are global to the stack: set on one card, read on any other. They are saved in the stack (`vars`), so they survive reload, Export HTML and Export JSON. `it` is saved too.

## Errors and limits
Parse errors list line numbers (shown live in the Props dialog; a script with errors does not run). Runtime errors show a toast with the line. A run stops after 20000 steps. `ask`/`answer` use the browser's native prompt/alert (synchronous).
