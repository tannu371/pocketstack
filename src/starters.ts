import { FORMAT_VERSION, type Card, type ObjectType, type Stack, type StackObject } from './format';
// Starter stacks: ready-made stacks a person can edit. Built only from what the app already has.
let n = 0;
function mk(type: ObjectType, name: string, x: number, y: number, w: number, h: number, text = '', script = '', extra: Partial<StackObject> = {}): StackObject {
  n += 1;
  return { id: 's' + n, type, name, x, y, w, h, text, src: '', visible: true, script, ...extra };
}
const on = (name: string, body: string[]): string => 'on ' + name + '\n' + body.map((l) => '  ' + l).join('\n') + '\nend ' + name;
const tap = (...body: string[]): string => on('mouseUp', body);
const goto = (card: string): string => tap('go to card "' + card + '"');

// ---------- Quiz Maker ----------
const QUIZ: { q: string; a: string[]; right: number }[] = [
  { q: 'What is the capital of France?', a: ['Paris', 'Rome', 'Madrid'], right: 0 },
  { q: 'How many days are in a week?', a: ['Five', 'Six', 'Seven'], right: 2 },
  { q: 'Which one is a fruit?', a: ['Carrot', 'Mango', 'Potato'], right: 1 },
  { q: 'What do plants need to grow?', a: ['Sunlight', 'Plastic', 'Sand only'], right: 0 },
  { q: 'Which planet do we live on?', a: ['Mars', 'Venus', 'Earth'], right: 2 },
];

function quiz(): Stack {
  const bg = { id: 'bg1', name: 'Quiz', objects: [mk('text', 'Title', 20, 12, 320, 36, 'Quiz Maker')] };
  const cards: Card[] = QUIZ.map((item, i) => {
    const flag = 'answered' + (i + 1);
    // the first tap on a card counts; later taps only say "Already answered", so nobody can score twice
    const answer = (right: boolean): string => tap(
      'if ' + flag + ' = "yes" then',
      '  set text of text "Feedback" to "Already answered. Tap Next."',
      'else',
      '  put "yes" into ' + flag,
      ...(right ? ['  add 1 to score', '  set text of text "Feedback" to "Correct"'] : ['  set text of text "Feedback" to "Not quite"']),
      'end if');
    const objects = [
      mk('text', 'Question', 20, 52, 320, 96, item.q),
      ...item.a.map((label, j) => mk('button', 'Answer ' + (j + 1), 20, 156 + j * 62, 320, 52, label, answer(j === item.right))),
      mk('text', 'Feedback', 20, 346, 320, 36, ''),
      mk('text', 'Count', 20, 490, 150, 36, 'Question ' + (i + 1) + ' of 5'),
      mk('button', 'Next', 200, 484, 140, 52, i === 4 ? 'Finish' : 'Next', goto(i === 4 ? 'Result' : 'Question ' + (i + 2))),
    ];
    if (i === 0) objects.push(mk('text', 'How to edit', 20, 394, 320, 84, 'How to edit this quiz: tap Edit, then tap any words to change them. The right answer stays in its place.'));
    return { id: 'c' + (i + 1), name: 'Question ' + (i + 1), bg: 'bg1', objects };
  });
  const result: Card = {
    id: 'c6', name: 'Result', bg: 'bg1',
    objects: [
      mk('text', 'Score', 20, 80, 320, 50, '', on('openCard', [
        'put "You scored " & score & " of 5" into text "Score"',
        'if score = 5 then',
        '  put "Perfect. Well done!" into text "Message"',
        'else',
        '  if score >= 3 then',
        '    put "Good work. Try again for a perfect score." into text "Message"',
        '  else',
        '    put "Keep going. Try again and do better." into text "Message"',
        '  end if',
        'end if',
      ])),
      mk('text', 'Message', 20, 150, 320, 110, ''),
      mk('button', 'Try again', 70, 300, 220, 56, 'Try again', tap('put 0 into score', ...QUIZ.map((_, i) => 'put "no" into answered' + (i + 1)), 'go to card "Question 1"')),
    ],
  };
  return { v: FORMAT_VERSION, vars: { score: 0 }, name: 'Quiz Maker', backgrounds: [bg], cards: cards.concat(result) };
}

// ---------- Mini Blog ----------
// Two small generated pictures (160 x 60 PNG) so the file stays small.
const PIC_DAY = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAAA8CAIAAABuCSZCAAACeklEQVR42u3U62oTURTF8fU4Pkkfop99CBFBRESEIiIiiIiIIFLbWltrTJO0SZqmado0rbWt1vv1NfTDQDk0t8mcrDPnnL3h9zUz/9kLgkuzf1XEcPnFHxUxXJn7rSKGq/O/VMRwbf6nihiuL/xQEcONl99VxHBz8ZuKGG69+qoihpmlLypiuL302aV/x9O9HDeIgjvLn9zoO63JWYkouPv61IGR6ybcxIiCeysf2VKum3DQIwruv/lANda6CXaSKHhQOOHJsG6CWiUKHhaOeTIPTK0SBY/eHpFkXjfBCxMFj4vvSSwH5oWJgierhySWA/PCRMHT0jsSy4F5YaLgWfmAxHJgXpgoeF7eJ7EcmBcmCmYrXRLLgXlhomBubY8n87rUKlGwsN7hyTwwtUoULFZ3qTKsy04SBcu1Hbax1nXQIwpWam0HUq7rJkYUFOrbboxc11mJKChutFzqO63jBlFQamxFaWpmelxR3gGVzWY0Mow6SDQ3QbW5GboJ7tor9OOg3myEizqtKdwTobG1ERxnu/YK7lZotuoByXFaU0AXQ2u7FgRPpjUFcTe021XPeTityfPr4Sy0s7PuG8+nNXl4veSAOBfa3VnzQUDTenhAswd9Kw92K7kId1dvD4ghlYed8hAXLk6NNPwJJuq5R3aS3pv+8+1POqgBaUKP9kqmNB2mcz835burs6WHXMDypCNfDeq9TCfd1TPsf0jLVF6YeYQEuxNuTubgdpPtZKee7hfddMLlyai3Y3QGlJplYNLJGLfTzkGpyKVjgufTzuGpyLHD8nzamSYV+UZkOJ+mjgWe3EvpwEoHVjqwDqx0YKUDKx1Y6cDK2n8LFtW/O8g3SQAAAABJRU5ErkJggg==';
const PIC_NIGHT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAAA8CAIAAABuCSZCAAACaUlEQVR42u3U2WoUQRjF8fMkXnvt9SCIuEVjiMGoIzHEaFxCDEaNxBCXyTKOY3bHccwK4gv5JHkELxpCkVm656uur6uKA7/b6f73d2BQulqhiOHitWWKGC7dWKaI4fLACkUMV26uUsRwfXCVIoaB22sUMdwaqlLEMDRcpYhh+M5XihhGRmqUo5OTf+0K7MHo3RrlouO0pkKqcH/0G9lLXTehH4byvTpZyrhuQrkNYw/qZKOvdROaeRgvfycxwboJtUJMPFwnMfHAaoV4MrZOMuJ1EzqRmHq0QTKWA+tE4vn4JslYDqwTiemJTZKxHFgnEjOPt0jGcmCdSMxObpOM5cA6kZh7uk0ylgPrROLt1A6JiddVK8T8s10SEw+sVoiFF7tkQ7CuZh4WX/4gS32tq9yGpekG2cu4rn4YPs80KBep6xZShcqrn5SjjtMW2IOV2WaULpTK/YryDqi+bkZDMGo30dwEtblfoctx13ahHwf1N61wOZ3WFO6JsPGuFRy1XdsFdytszf8OSIHTmgK6GHbe7wXBk2lNQdwNjYU9z3k4rcnz6+E0tPlh3zeeT2vy8HrJAXEmtLV44IOApvXwgGYPOlbuLx0UItxdvT0gelQefjzs4dz5UqreTzA5PXdqp6P3Zv98+5N2a0CW0ONPR6YsHaYzPzcVu6va0j0uYHnS1FfD6b1Mf74cnXL9D2mZ6i7MPELCdSd0TqZwu3w7Xaf+rRzrdELzZE5v56IzoFTJwI5O5uJ27OyWikI6cjwfO3unosAOy/OxM0sqio0QnI+pfYEn9yIOTByYODAHJg5MHJg4MHFgsvYfmnyn0LBt0EsAAAAASUVORK5CYII=';

function blog(): Stack {
  const bg = {
    id: 'bg1', name: 'Blog frame',
    objects: [
      mk('text', 'Header', 20, 10, 320, 40, 'My Mini Blog'),
      mk('button', 'Home', 110, 488, 140, 52, 'Home', goto('Home')),
    ],
  };
  const post = (id: string, name: string, title: string, pic: string, alt: string, body: string): Card => ({
    id, name, bg: 'bg1',
    objects: [
      mk('text', 'Heading', 20, 60, 320, 56, title),
      mk('image', alt, 20, 124, 320, 120, '', '', { src: pic }),
      mk('text', 'Paragraph', 20, 256, 320, 160, body),
      mk('button', 'Back', 20, 424, 140, 52, 'Back', goto('Home')),
    ],
  });
  const cards: Card[] = [
    {
      id: 'c1', name: 'Home', bg: 'bg1',
      objects: [
        mk('text', 'Welcome', 20, 64, 320, 44, 'Hello, I am Sam'),
        mk('text', 'Intro', 20, 114, 320, 66, 'I write about small things I make. Pick a post to read.'),
        mk('button', 'Read post 1', 20, 200, 320, 56, 'Post 1: First steps', goto('Post 1')),
        mk('button', 'Read post 2', 20, 270, 320, 56, 'Post 2: A rainy day', goto('Post 2')),
        mk('button', 'About me', 20, 340, 320, 56, 'About me', goto('About')),
      ],
    },
    post('c2', 'Post 1', 'First steps', PIC_DAY, 'Picture of a sunny morning', 'Today I made my first stack. It took ten minutes. Tap Edit to change this text and write your own story.'),
    post('c3', 'Post 2', 'A rainy day', PIC_NIGHT, 'Picture of an evening sky', 'It rained all day, so I stayed in and drew pictures. Tap Edit to put in your own picture.'),
    {
      id: 'c4', name: 'About', bg: 'bg1',
      objects: [
        mk('text', 'Heading', 20, 60, 320, 56, 'About me'),
        mk('text', 'Paragraph', 20, 124, 320, 200, 'My name is Sam. I like to draw, bake and learn new things. Write a few lines about yourself here.'),
        mk('button', 'Back', 20, 424, 140, 52, 'Back', goto('Home')),
      ],
    },
  ];
  return { v: FORMAT_VERSION, vars: {}, name: 'Mini Blog', backgrounds: [bg], cards };
}

// ---------- Checklist ----------
const ITEMS = ['Passport', 'Phone charger', 'Water bottle', 'Snacks', 'Umbrella', 'Notebook'];

function checklist(): Stack {
  const count = 'set text of text "Count" to "Done: " & done & " of 6"';
  const bg = {
    id: 'bg1', name: 'List',
    objects: [
      mk('text', 'Title', 20, 12, 320, 36, 'Packing list'),
      mk('text', 'Count', 20, 52, 320, 32, 'Done: 0 of 6', on('openCard', ['add 0 to done', count])),
    ],
  };
  const rows: StackObject[] = [];
  ITEMS.forEach((label, i) => {
    const flag = 'ticked' + (i + 1);
    rows.push(
      mk('button', 'Tick ' + (i + 1), 20, 96 + i * 58, 64, 48, '[ ]', tap(
        'if ' + flag + ' = "yes" then', '  put "no" into ' + flag, '  put done - 1 into done', '  set text of me to "[ ]"',
        'else', '  put "yes" into ' + flag, '  add 1 to done', '  set text of me to "[x]"', 'end if', count)),
      mk('text', 'Item ' + (i + 1), 96, 96 + i * 58, 244, 48, label),
    );
  });
  const clear = tap(...ITEMS.map((_, i) => 'set text of button "Tick ' + (i + 1) + '" to "[ ]"'), ...ITEMS.map((_, i) => 'put "no" into ticked' + (i + 1)), 'put 0 into done', count);
  const card: Card = { id: 'c1', name: 'List', bg: 'bg1', objects: rows.concat(mk('button', 'Clear all', 70, 480, 220, 52, 'Clear all', clear)) };
  return { v: FORMAT_VERSION, vars: { done: 0 }, name: 'Checklist', backgrounds: [bg], cards: [card] };
}

export const STARTERS: Record<string, () => Stack> = { 'Quiz Maker': quiz, 'Mini Blog': blog, 'Checklist': checklist };

// One plain line for the sample picker.
export const STARTER_INFO: Record<string, string> = {
  'Quiz Maker': 'Five questions with a score. Change the words to make your own.',
  'Mini Blog': 'A small blog with posts and an About page.',
  'Checklist': 'Tick things off a list and see how many are done.',
};
