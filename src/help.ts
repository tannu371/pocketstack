// Help sheet: nine short steps. The same words are in docs/help-text.md (test/help.test.ts keeps them in step).
export interface HelpStep { title: string; text: string; icon: string; code?: string }
export const HELP_STEPS: readonly HelpStep[] = [
  { title: 'Play', text: 'Tap buttons. Swipe left or right, or use the arrows, to change cards.', icon: 'M8 5v14l11-7z' },
  { title: 'Edit', text: 'Tap Edit. Add text, a button or pictures (pick many at once). Drag to move, drag the round dot to resize.', icon: 'M4 20h4L19 9l-4-4L4 16z' },
  { title: 'Props', text: 'Tap an object twice, or tap Props, to change its name, words and actions. Type in Add a step to search.', icon: 'M4 7h16M4 12h16M4 17h16' },
  { title: 'Scripts', text: 'Props > Actions builds what a button does, with no code. It can copy text or open a link. Script:', icon: 'M9 7l-5 5 5 5M15 7l5 5-5 5', code: 'on mouseUp\n  go next card\nend mouseUp' },
  { title: 'Backdrop', text: 'A backdrop sits behind cards, and many cards can share one. Menu > Backdrop.', icon: 'M7 3h12v14H7zM4 7v14h12' },
  { title: 'Look and color', text: 'Menu > Look and color changes the look, the color, and light or dark.', icon: 'M12 3a9 9 0 100 18 3 3 0 003-3c0-2 1-2 3-2a3 3 0 003-3A9 9 0 0012 3z' },
  { title: 'Samples', text: 'Menu > Open a sample shows ready-made stacks to try.', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { title: 'Save and share', text: 'Menu > Export HTML makes one file to send to a friend. Export JSON and Import JSON save and load a stack.', icon: 'M12 16V4M7 9l5-5 5 5M5 14v6h14v-6' },
  { title: 'Undo', text: 'Made a mistake? In Edit mode, tap Undo.', icon: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-2' },
];
