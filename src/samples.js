// Sample stacks. Built with small helpers so they stay readable.
function mk(type, name, x, y, w, h, text, script, extra) {
  return Object.assign({ id: 'o' + (mk.n = (mk.n || 0) + 1), type, name, x, y, w, h, text: text || '', src: '', visible: true, script: script || '' }, extra || {});
}

function flashcards() {
  const deck = [
    ['Capital of France?', 'Paris'],
    ['7 x 8 = ?', '56'],
    ['Chemical symbol for gold?', 'Au'],
    ['How many legs does a spider have?', '8'],
  ];
  const bg = {
    id: 'bg1', name: 'Deck',
    objects: [
      mk('text', 'Title', 20, 16, 320, 40, 'Flashcards'),
      mk('button', 'Prev', 20, 488, 100, 52, 'Back', 'on mouseUp\n  go previous card\nend mouseUp'),
      mk('button', 'Next', 240, 488, 100, 52, 'Next', 'on mouseUp\n  go next card\nend mouseUp'),
    ],
  };
  const cards = deck.map(([q, a], i) => ({
    id: 'c' + (i + 1), name: 'Card ' + (i + 1), bg: 'bg1',
    objects: [
      mk('text', 'Question', 20, 90, 320, 100, q),
      mk('text', 'Answer', 20, 300, 320, 60, a, '', { visible: false }),
      mk('button', 'Reveal', 70, 400, 220, 56, 'Show answer', 'on mouseUp\n  show text "Answer"\nend mouseUp'),
    ],
  }));
  return { v: 1, name: 'Flashcards', backgrounds: [bg], cards };
}

function adventure() {
  const bg = { id: 'bg1', name: 'Parchment', objects: [] };
  const card = (id, name, text, buttons) => ({
    id, name, bg: 'bg1',
    objects: [mk('text', 'Story', 20, 24, 320, 280, text)].concat(buttons.map((b, i) => mk('button', b[0], 30, 330 + i * 70, 300, 56, b[0], 'on mouseUp\n  go to card "' + b[1] + '"\nend mouseUp'))),
  });
  const start = card('c1', 'Start', 'You wake in a quiet forest. A path leads to a cave. Another leads to a river.', [['Take the cave path', 'Cave'], ['Follow the river', 'River']]);
  start.objects.push(mk('button', 'Name', 30, 480, 300, 52, 'Tell me your name', 'on mouseUp\n  ask "What is your name?"\n  put "Welcome, " & it & ". The cave or the river?" into text "Story"\nend mouseUp'));
  const cave = card('c2', 'Cave', 'The cave is dark. Something glitters in the corner: a small brass key.', [['Take the key', 'Key'], ['Go back', 'Start']]);
  const river = card('c3', 'River', 'The river is wide and cold. A boat is tied to a post, but it needs a key.', [['Go back', 'Start']]);
  river.objects.push(mk('button', 'Try boat', 30, 400, 300, 56, 'Try the boat', 'on mouseUp\n  answer "It is locked. Maybe the cave has a key."\nend mouseUp'));
  const key = card('c4', 'Key', 'You pocket the key and hurry to the river. The boat unlocks. You sail home. The end!', [['Play again', 'Start']]);
  key.objects[1].script = 'on mouseUp\n  play beep\n  go to card "Start"\nend mouseUp';
  return { v: 1, name: 'Tiny Adventure', backgrounds: [bg], cards: [start, cave, river, key] };
}

export const SAMPLES = { 'Flashcards': flashcards, 'Tiny Adventure': adventure };
