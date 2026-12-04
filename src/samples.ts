import { FORMAT_VERSION, type Card, type ObjectType, type Stack, type StackObject } from './format';
// Sample stacks. Built with small helpers so they stay readable.
let mkCount = 0;
function mk(type: ObjectType, name: string, x: number, y: number, w: number, h: number, text = '', script = '', extra: Partial<StackObject> = {}): StackObject {
  mkCount += 1;
  return { id: 'o' + mkCount, type, name, x, y, w, h, text, src: '', visible: true, script, ...extra };
}

function flashcards(): Stack {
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
  return { v: FORMAT_VERSION, vars: {}, name: 'Flashcards', backgrounds: [bg], cards };
}

function adventure(): Stack {
  // the backdrop is shared scenery: one line at the bottom that every card shows (it teaches Menu > Backdrop)
  const bg = { id: 'bg1', name: 'Storybook', objects: [mk('text', 'Scenery', 20, 522, 320, 30, '~ Forest, cave and river ~')] };
  const card = (id: string, name: string, text: string, buttons: string[][]): Card => ({
    id, name, bg: 'bg1',
    objects: [mk('text', 'Story', 20, 24, 320, 280, text)].concat(buttons.map((b, i) => mk('button', b[0], 30, 330 + i * 70, 300, 56, b[0], 'on mouseUp\n  go to card "' + b[1] + '"\nend mouseUp'))),
  });
  const start = card('c1', 'Start', 'You wake in a quiet forest. A path leads to a cave. Another leads to a river.', [['Take the cave path', 'Cave'], ['Follow the river', 'River']]);
  start.objects.push(mk('button', 'Name', 30, 462, 300, 52, 'Tell me your name', 'on mouseUp\n  ask "What is your name?"\n  put "Welcome, " & it & ". The cave or the river?" into text "Story"\nend mouseUp'));
  const cave = card('c2', 'Cave', 'The cave is dark. Something glitters in the corner: a small brass key.', [['Take the key', 'Key'], ['Go back', 'Start']]);
  const river = card('c3', 'River', 'The river is wide and cold. A boat is tied to a post, but it needs a key.', [['Go back', 'Start']]);
  river.objects.push(mk('button', 'Try boat', 30, 400, 300, 56, 'Try the boat', 'on mouseUp\n  answer "It is locked. Maybe the cave has a key."\nend mouseUp'));
  const key = card('c4', 'Key', 'You pocket the key and hurry to the river. The boat unlocks. You sail home. The end!', [['Play again', 'Start']]);
  key.objects[1].script = 'on mouseUp\n  play beep\n  go to card "Start"\nend mouseUp';
  return { v: FORMAT_VERSION, vars: {}, name: 'Tiny Adventure', backgrounds: [bg], cards: [start, cave, river, key] };
}

const on = (name: string, body: string[]): string => 'on ' + name + '\n' + body.map((l) => '  ' + l).join('\n') + '\nend ' + name;

function readingLog(): Stack {
  const bg = {
    id: 'bg1', name: 'Notebook',
    objects: [
      mk('text', 'Title', 20, 16, 320, 40, 'Reading Log'),
      mk('button', 'Log tab', 20, 488, 100, 52, 'Log', on('mouseUp', ['go to card "Log"'])),
      mk('button', 'Summary tab', 220, 488, 120, 52, 'Summary', on('mouseUp', ['go to card "Summary"'])),
    ],
  };
  const add = on('mouseUp', [
    'if field "Student" = empty then',
    '  answer "Please type the student name."',
    'else',
    '  if field "Pages" > 0 then',
    '    add field "Pages" to total',
    '    add 1 to entries',
    '    put field "Student" & " read " & field "Book" & " (" & field "Pages" & " pages)" into last',
    '    put empty into field "Book"',
    '    put empty into field "Pages"',
    '    put "Saved. Total pages: " & total into text "Status"',
    '  else',
    '    answer "Please type the number of pages."',
    '  end if',
    'end if',
  ]);
  const log = {
    id: 'c1', name: 'Log', bg: 'bg1',
    objects: [
      mk('text', 'Student label', 20, 70, 320, 34, 'Student name'),
      mk('field', 'Student', 20, 100, 320, 48),
      mk('text', 'Book label', 20, 156, 320, 34, 'Book title'),
      mk('field', 'Book', 20, 186, 320, 48),
      mk('text', 'Pages label', 20, 242, 320, 34, 'Pages read'),
      mk('field', 'Pages', 20, 272, 160, 48),
      mk('button', 'Add entry', 20, 336, 320, 56, 'Add entry', add),
      mk('text', 'Status', 20, 404, 320, 60, '', on('openCard', ['add 0 to total', 'put "Total pages so far: " & total into text "Status"'])),
    ],
  };
  const summary = {
    id: 'c2', name: 'Summary', bg: 'bg1',
    objects: [
      mk('text', 'Entries', 20, 80, 320, 40, '', on('openCard', [
        'add 0 to total', 'add 0 to entries',
        'put "Entries: " & entries into text "Entries"',
        'put "Total pages: " & total into text "Pages total"',
        'if entries > 0 then',
        '  put "Average: " & total / entries & " pages" into text "Average"',
        '  put "Latest: " & last into text "Latest"',
        'else',
        '  put "Average: none yet" into text "Average"',
        '  put "Latest: none yet" into text "Latest"',
        'end if',
      ])),
      mk('text', 'Pages total', 20, 130, 320, 40, ''),
      mk('text', 'Average', 20, 180, 320, 40, ''),
      mk('text', 'Latest', 20, 230, 320, 100, ''),
      mk('button', 'Reset', 70, 380, 220, 56, 'Start over', on('mouseUp', ['put 0 into total', 'put 0 into entries', 'put empty into last', 'go to card "Log"'])),
    ],
  };
  return { v: FORMAT_VERSION, vars: {}, name: 'Reading Log', backgrounds: [bg], cards: [log, summary] };
}

function clinicTriage(): Stack {
  const bg = { id: 'bg1', name: 'Notebook', objects: [mk('text', 'Title', 20, 12, 320, 36, 'Clinic Triage')] };
  const question = (id: string, name: string, q: string, variable: string, next: string): Card => ({
    id, name, bg: 'bg1',
    objects: [
      mk('text', 'Question', 20, 70, 320, 120, q),
      mk('button', 'Yes', 20, 220, 150, 70, 'Yes', on('mouseUp', ['put "yes" into ' + variable, 'go to card "' + next + '"'])),
      mk('button', 'No', 190, 220, 150, 70, 'No', on('mouseUp', ['put "no" into ' + variable, 'go to card "' + next + '"'])),
    ],
  });
  const patient = {
    id: 'c1', name: 'Patient', bg: 'bg1',
    objects: [
      mk('text', 'Intro', 20, 56, 320, 40, 'Patient details', on('openCard', [
        'if fresh = "yes" then',
        '  put empty into field "Name"', '  put empty into field "Age"', '  put empty into field "Village"',
        '  put "no" into fresh',
        'end if',
      ])),
      mk('text', 'Name label', 20, 100, 320, 34, 'Name'),
      mk('field', 'Name', 20, 130, 320, 48),
      mk('text', 'Age label', 20, 190, 320, 34, 'Age'),
      mk('field', 'Age', 20, 220, 160, 48),
      mk('text', 'Village label', 20, 280, 320, 34, 'Village'),
      mk('field', 'Village', 20, 310, 320, 48),
      mk('button', 'Start', 190, 488, 150, 52, 'Start', on('mouseUp', ['put field "Name" & ", age " & field "Age" into who', 'put "no" into fever', 'put "no" into breathing', 'put "no" into danger', 'go to card "Fever"'])),
    ],
  };
  const result = {
    id: 'c5', name: 'Result', bg: 'bg1',
    objects: [
      mk('text', 'Patient line', 20, 60, 320, 60, '', on('openCard', ['put "Patient: " & who into text "Patient line"'])),
      mk('text', 'Result', 20, 140, 320, 120, '', on('openCard', [
        'if danger = "yes" then',
        '  put "HIGH RISK: danger sign. Refer now." into text "Result"',
        'else',
        '  if breathing = "yes" and fever = "yes" then',
        '    put "HIGH RISK: fever with hard breathing. Refer today." into text "Result"',
        '  else',
        '    if breathing = "yes" or fever = "yes" then',
        '      put "MEDIUM RISK: treat and check again in 2 days." into text "Result"',
        '    else',
        '      put "LOW RISK: rest, fluids, home care." into text "Result"',
        '    end if',
        '  end if',
        'end if',
      ])),
      mk('button', 'Advice', 190, 488, 150, 52, 'Advice', on('mouseUp', ['go to card "Referral"'])),
    ],
  };
  const referral = {
    id: 'c6', name: 'Referral', bg: 'bg1',
    objects: [
      mk('text', 'Advice', 20, 60, 320, 260, '', on('openCard', [
        'if danger = "yes" or breathing = "yes" then',
        '  put "Send to the nearest hospital now. Keep the patient warm and upright. Send a family member along with this note." into text "Advice"',
        'else',
        '  if fever = "yes" then',
        '    put "Give fever medicine as per local guide. Plenty of fluids. Come back if still ill after 2 days." into text "Advice"',
        '  else',
        '    put "No referral needed. Explain warning signs and when to come back." into text "Advice"',
        '  end if',
        'end if',
      ])),
      mk('button', 'Reset', 70, 400, 220, 56, 'New patient', on('mouseUp', [
        'put "no" into fever', 'put "no" into breathing', 'put "no" into danger',
        'put "yes" into fresh',
        'go to card "Patient"',
      ])),
    ],
  };
  const cards = [
    patient,
    question('c2', 'Fever', 'Does the patient have a fever (hot to the touch)?', 'fever', 'Breathing'),
    question('c3', 'Breathing', 'Is the patient breathing fast or with difficulty?', 'breathing', 'Danger'),
    question('c4', 'Danger', 'Any danger sign: cannot drink, convulsions, or very sleepy?', 'danger', 'Result'),
    result, referral,
  ];
  return { v: FORMAT_VERSION, vars: {}, name: 'Clinic Triage', backgrounds: [bg], cards };
}

export const SAMPLES: Record<string, () => Stack> = { 'Flashcards': flashcards, 'Tiny Adventure': adventure, 'Reading Log': readingLog, 'Clinic Triage': clinicTriage };

// One plain line for the sample picker.
export const SAMPLE_INFO: Record<string, string> = {
  'Flashcards': 'Flip cards to study. Tap to see the answer.',
  'Tiny Adventure': 'A short story where you choose the path.',
  'Reading Log': 'Write down books and count the pages you read.',
  'Clinic Triage': 'Answer a few questions to see how urgent a case is.',
};
