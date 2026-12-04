# Requirements: Actions builder

> **How and when this was written.** Written on 2026-12-04, before any code for this feature, by a Kiro Crew worker session. It drove the work in `tasks.md`. It was written in the repo, not in the Kiro IDE spec editor, and was not reviewed through the IDE review flow.

## Introduction
User request: "Writing script for non-technical people will be difficult. Can we create a better interface that works as script under the scenes?" The Actions builder lets a person build what a button (or a card opening) does by adding plain-language steps. The app writes the PocketTalk script behind the scenes. The text script stays available. The stack format does not change: a script is still a string on the object.

## Requirements

### R1. Steps become a script
**User story:** As a teacher, I want to add steps like "Go to the next card", so that my button works without me writing code.
1. THE SYSTEM SHALL offer these steps: go to the next, previous, first or last card; go to a chosen card; show or hide something; set the text of something; remember a value in a counter; add a number to a counter; show a message; ask a question and keep the answer; play a beep; if / then / otherwise; repeat a number of times.
2. THE SYSTEM SHALL accept as a value: typed words, a number, the text of a field, or a counter.
3. THE SYSTEM SHALL offer two events: "When tapped" (`mouseUp`) and "When this card opens" (`openCard`).
4. WHEN `stepsToScript` is given any step list the builder can make THE SYSTEM SHALL return a script that parses with no error and runs with the existing interpreter.
5. THE SYSTEM SHALL use only the existing PocketTalk grammar. THE SYSTEM SHALL NOT change `src/script.ts`.

### R2. Script becomes steps, safely
1. WHEN `scriptToSteps` is given a script made by `stepsToScript` THE SYSTEM SHALL return equal steps (round trip).
2. WHEN a script uses something the builder cannot show (an unknown command, a calculation, a comment, two handlers, a parse error, `global`) THE SYSTEM SHALL return `ok: false` with a plain reason, and SHALL NOT throw.
3. THE SYSTEM SHALL convert each script in the built-in samples to steps, or return `ok: false`, and never throw.
4. THE SYSTEM SHALL NOT change a script's text unless the person edits a step.

### R3. The Actions area in Props
1. WHEN Props opens for an object THE SYSTEM SHALL show an "Actions" section ("When tapped, do this:") with one card per step, each a plain sentence with small inline themed editors.
2. WHEN there are no steps THE SYSTEM SHALL show "No steps yet. Tap + Add a step."
3. WHEN the person taps "+ Add a step" THE SYSTEM SHALL open a themed sheet listing steps in groups (Move around, Show and hide, Change things, Remember, Ask and tell, Decide, Repeat) with an icon and a one-line hint each, and a "Recipes" group at the top.
4. WHEN a step needs a card, an object or a counter THE SYSTEM SHALL list the stack's real cards, objects by name and existing counters, and "New counter..." SHALL ask for a name in plain words.
5. THE SYSTEM SHALL let the person move a step up or down and delete it, with 44 px buttons that work by keyboard.
6. THE SYSTEM SHALL keep an "Advanced: see or edit the script" section, closed by default, with the existing textarea, in sync both ways. WHEN the person edits the text and leaves the field THE SYSTEM SHALL re-read it into steps.
7. IF the script cannot be shown as steps THEN THE SYSTEM SHALL show "This button uses a custom script. Edit it under Advanced." and SHALL NOT overwrite the text.
8. WHEN steps are edited, then Done is tapped, THE SYSTEM SHALL save one undo step for the whole dialog, as Props does today.
9. WHERE "Try it" can run safely THE SYSTEM SHALL offer it, running the steps on the current card, undoable.

### R4. House rules
1. THE SYSTEM SHALL use `makeChoice` for every choice and no native `<select>`.
2. THE SYSTEM SHALL look right in all 15 looks, light and dark, with AA contrast, rounded corners that match, 44 px targets, and no sideways scroll at 360 and 390 px.
3. THE SYSTEM SHALL give every control an accessible name and honor `prefers-reduced-motion`.
4. THE SYSTEM SHALL work in Chrome and Firefox 90, Safari 14 and Samsung 15 (no feature without a fallback).
5. THE SYSTEM SHALL stay one file of 500 KB or less with zero external requests.
6. THE SYSTEM SHALL use plain words: "Actions", "steps", "counter", "number box". THE SYSTEM SHALL NOT say variable, handler, AST or interpreter.
7. THE SYSTEM SHALL keep Reading Log and Clinic Triage working unchanged.

### R5. Proof
1. Property tests (fast-check) SHALL show: random steps -> script -> parses -> same steps; and behavior on the stub host equals the expected effects.
2. A browser check SHALL build a button from steps, switch to Advanced, edit text, Play, and also run after export and reopen from `file://`, in Chromium, Firefox and WebKit.
3. A 6 MB image and a 40-step button SHALL not make the dialog slow.

### R6. Share and open (added 2026-12-04, during the work, from a second request)
1. THE SYSTEM SHALL add the commands `open link <value>` and `copy <value>` and the value `all fields` to PocketTalk, and every earlier script SHALL stay valid.
2. IF a link does not start with http, https, mailto or tel, or has a space, or is over 2048 characters THEN THE SYSTEM SHALL stop the script with a plain error and SHALL NOT open anything.
3. WHEN a script opens a link THE SYSTEM SHALL ask "This stack wants to open ... Open it?" with Open and Cancel every time, and SHALL open nothing on Cancel.
4. WHEN a script copies text THE SYSTEM SHALL use the clipboard, else the old copy command, else show a box with the text and a Select all button, and SHALL say "Copied" when it worked.
5. WHEN either command runs from a card opening THE SYSTEM SHALL stop with a plain error (only a tap may start them).
6. THE SYSTEM SHALL offer the steps "Open a web link" and "Copy my answers to the clipboard" in a "Share and open" group, and the recipe "Copy all answers".

### R7. Search the steps (added 2026-12-04, during the work, from user feedback)
1. WHEN the person types in the search box of the "Add a step" sheet THE SYSTEM SHALL filter the steps and recipes live, ignoring case, by label, group, hint and synonyms.
2. THE SYSTEM SHALL also match initials (`sm`, `gtn`, `aac`) and the start of a word (`cou`).
3. THE SYSTEM SHALL rank: label starts with the text, initials, start of a word, inside the text, synonym; and SHALL keep a stable order for equal ranks.
4. WHILE a search is typed THE SYSTEM SHALL show a flat list with the group as a small tag; IF nothing matches THEN it SHALL show "Nothing matches. Try another word." and a Clear search button.
5. THE SYSTEM SHALL say "N steps found" in a live region; Enter SHALL add the first result; Down arrow SHALL move into the list; the first Escape SHALL clear the text and the second SHALL close the sheet.
6. THE SYSTEM SHALL NOT focus the box automatically on touch devices, SHALL keep it at the top of the sheet, and SHALL keep the sheet inside the visible area when the keyboard is open.
7. THE SYSTEM SHALL show the same box in a step's picker when it has more than 8 entries.

## Out of scope
New script commands, changing sizes or positions by step, arithmetic other than "add", comments in steps, the Kiro IDE spec review flow.
