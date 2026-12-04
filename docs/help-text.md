# Help text

The Help sheet (the ? button, or Menu > Help) shows these nine steps. The words live in `src/help.ts`; `test/help.test.ts` checks this file matches. A small "New here? Tap Help" chip shows once on the first visit (remembered in `pocketstack.helpseen`, in memory when storage is blocked) and never blocks the page.

1. **Play.** Tap buttons. Swipe left or right, or use the arrows, to change cards.
2. **Edit.** Tap Edit. Add text, a button or pictures (pick many at once). Drag to move, drag the round dot to resize.
3. **Props.** Tap an object twice, or tap Props, to change its name, words and actions. Type in Add a step to search.
4. **Scripts.** Props > Actions builds what a button does, with no code. It can copy text or open a link. Script: `on mouseUp /   go next card / end mouseUp`
5. **Backdrop.** A backdrop sits behind cards, and many cards can share one. Menu > Backdrop.
6. **Look and color.** Menu > Look and color changes the look, the color, and light or dark.
7. **Samples.** Menu > Open a sample shows ready-made stacks to try.
8. **Save and share.** Menu > Export HTML makes one file to send to a friend. Export JSON and Import JSON save and load a stack.
9. **Undo.** Made a mistake? In Edit mode, tap Undo.
