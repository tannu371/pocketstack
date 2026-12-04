import { FORMAT_VERSION, type Card, type Stack, type StackObject, type VarValue } from './format';
import { APP_IMG as IM } from './app-images';
// Six app-style sample stacks ("App ideas" in the sample picker). Each has one idea that works with plain fields, counters and if/else.
// Every card is 360 x 560: a header (name and "?") and a tab bar are on the shared backdrop; the card area is y 56 to 500.

const on = (name: string, body: string[]): string => 'on ' + name + '\n' + body.map((l) => '  ' + l).join('\n') + '\nend ' + name;
const nums = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

function kit() {
  let n = 0;
  const o = (type: StackObject['type'], name: string, x: number, y: number, w: number, h: number, text = '', script = '', src = '', visible = true): StackObject => ({ id: 'o' + ++n, type, name, x, y, w, h, text, src, visible, script });
  return {
    T: (name: string, x: number, y: number, w: number, h: number, text: string, openCard: string | string[] | null = null, visible = true) => o('text', name, x, y, w, h, text, Array.isArray(openCard) ? on('openCard', openCard) : openCard || '', '', visible),
    B: (name: string, x: number, y: number, w: number, h: number, text: string, body: string[], visible = true) => o('button', name, x, y, w, h, text, on('mouseUp', body), '', visible),
    F: (name: string, x: number, y: number, w: number, h: number, text = '') => o('field', name, x, y, w, h, text),
    I: (name: string, x: number, y: number, w: number, h: number, src: string, visible = true) => o('image', name, x, y, w, h, '', '', src, visible),
  };
}
type Kit = ReturnType<typeof kit>;

// The shared backdrop: app name, a "?" button (the idea card) and a bar of tab buttons.
function frame(k: Kit, name: string, tabs: string[][], cards: Card[], vars: Record<string, VarValue>): Stack {
  const w = Math.floor(344 / tabs.length);
  const objects = [
    k.T('App name', 12, 8, 280, 36, name),
    k.B('Idea', 304, 0, 52, 52, '?', ['go to card "Idea"']),
    ...tabs.map((t, i) => k.B('Tab ' + t[1], 8 + i * (w + 2), 504, w, 52, t[0], ['go to card "' + t[1] + '"'])),
  ];
  return { v: FORMAT_VERSION, name, vars, backgrounds: [{ id: 'bg1', name: 'App frame', objects }], cards };
}
const card = (id: string, name: string, objects: StackObject[]): Card => ({ id, name, bg: 'bg1', objects });
// Home and idea cards are the same shape in every app.
function home(k: Kit, pic: string, promise: string, go: string): Card {
  return card('home', 'Home', [k.I('Picture', 84, 64, 192, 144, pic), k.T('Promise', 20, 216, 320, 126, promise), k.B('Try it', 60, 358, 240, 56, 'Try it', ['go to card "' + go + '"'])]);
}
function idea(k: Kit, hook: string, extra: StackObject[] = []): Card {
  return card('idea', 'Idea', [k.T('Heading', 20, 62, 320, 34, 'What is the idea?'), k.T('Hook', 20, 104, 320, 210, hook), k.B('Got it', 60, 330, 240, 56, 'Got it', ['go to card "Home"']), ...extra]);
}
const heading = (k: Kit, t: string) => k.T('Heading', 16, 58, 328, 34, t);

// ---------- 1. Calm Circle ----------
const POSTS: [string, string, string][] = [
  ['Maya', 'maya', 'Baked bread for the whole street today. It is still warm.'],
  ['Omar', 'omar', 'First day at the new job. Nervous, but okay.'],
  ['Lena', 'lena', 'Walked the dog by the river. Saw three ducks.'],
  ['Sam', 'sam', 'Rough week. A quick hello would be nice.'],
  ['Priya', 'priya', 'Finished my first 5 km run. Slow, but done!'],
];
function calmCircle(): Stack {
  const k = kit();
  const render = [
    ...nums(5).map((i) => 'hide image "Pic' + i + '"'),
    'if post > 5 then',
    ...['Thanks', 'Metoo', 'Hugs', 'Next'].map((b) => '  hide button "' + b + '"'),
    '  show button "Again"', '  show button "Rest"',
    '  put "All done" into text "Author"', '  put empty into text "Pos"',
    '  put "You are all caught up. Go outside." into text "Body"',
    'else',
    ...['Thanks', 'Metoo', 'Hugs', 'Next'].map((b) => '  show button "' + b + '"'),
    '  hide button "Again"', '  hide button "Rest"',
    '  put "Post " & post & " of 5" into text "Pos"',
    ...POSTS.flatMap(([who, pic, body], i) => ['  if post = ' + (i + 1) + ' then', '    put "' + who + '" into text "Author"', '    put "' + body + '" into text "Body"', '    show image "Pic' + (i + 1) + '"', '  end if']),
    '  set text of button "Thanks" to "Thanks " & thanks',
    '  set text of button "Metoo" to "Me too " & metoo',
    '  set text of button "Hugs" to "Sending hugs " & hugs',
    'end if',
  ];
  const react = (v: string, label: string) => ['add 1 to ' + v, 'add 1 to taps', 'set text of me to "' + label + ' " & ' + v];
  const feed = card('feed', 'Feed', [
    ...POSTS.map((p, i) => k.I('Pic' + (i + 1), 16, 62, 64, 64, IM['calm/' + p[1]], false)),
    k.T('Author', 92, 64, 250, 32, '', render),
    k.T('Pos', 92, 98, 250, 36, ''),
    k.T('Body', 16, 134, 328, 132, ''),
    k.B('Thanks', 8, 276, 112, 66, 'Thanks', react('thanks', 'Thanks')),
    k.B('Metoo', 124, 276, 112, 66, 'Me too', react('metoo', 'Me too')),
    k.B('Hugs', 240, 276, 112, 66, 'Sending hugs', react('hugs', 'Sending hugs')),
    k.B('Next', 60, 366, 240, 56, 'Next post', ['add 1 to post', 'add 1 to taps', 'put random 6 into thanks', 'put random 4 into metoo', 'put random 3 into hugs', 'go to card "Feed"']),
    k.B('Again', 60, 366, 240, 56, 'Read again', ['put 1 into post', 'go to card "Feed"'], false),
    k.B('Rest', 60, 436, 240, 56, 'See my time', ['go to card "Me"'], false),
  ]);
  const chip = (m: string, i: number) => k.B('Chip ' + m, 8 + i * 88, 214, 84, 50, m, ['put "' + m + '" into mood', 'put "Feeling: ' + m + '" into text "Mood line"']);
  const post = card('post', 'Post', [
    heading(k, 'Share something small'),
    k.F('Message', 16, 98, 328, 100),
    ...['Glad', 'Calm', 'Tired', 'Okay'].map(chip),
    k.T('Mood line', 16, 270, 328, 36, 'Feeling: Calm'),
    k.B('Post it', 60, 312, 240, 56, 'Post to my circle', [
      'if field "Message" = empty then', '  put "Write a few kind words first." into text "Sent"', 'else',
      '  put field "Message" & " (" & mood & ")" into last', '  put empty into field "Message"', '  put "Shared with your circle of 12. Thank you!" into text "Sent"', 'end if']),
    k.T('Sent', 16, 376, 328, 64, ''),
    k.T('Hint', 16, 440, 328, 64, 'Keep it short: about 140 characters.'),
  ]);
  const me = card('me', 'Me', [
    heading(k, 'Time well spent'),
    k.T('Spent', 16, 98, 328, 64, '', on('openCard', [
      'put taps * 10 into rest', 'put 0 into mins',
      'repeat 30 times', '  if rest >= 60 then', '    put rest - 60 into rest', '    add 1 to mins', '  end if', 'end repeat',
      'put "Today: " & mins & " min " & rest & " sec" into text "Spent"',
      'if mins >= 3 then', '  put "That is 3 minutes. Lovely. Time to put the phone down." into text "Nudge"', 'else', '  put "Under 3 minutes. Nice and light." into text "Nudge"', 'end if',
      'put "Your last post: " & last into text "Last"'])),
    k.T('Nudge', 16, 170, 328, 84, ''),
    k.T('Last', 16, 262, 328, 110, ''),
    k.T('Note', 16, 376, 328, 64, 'Every tap counts as about 10 seconds.'),
    k.B('New day', 60, 444, 240, 52, 'Start a new day', ['put 1 into post', 'put 0 into taps', 'put empty into last', 'go to card "Feed"']),
  ]);
  const cards = [
    home(k, IM['calm/sun'], 'A small circle of 12 friends. The feed stops after 5 posts. Read it all in under a minute.', 'Feed'),
    feed, post, me,
    idea(k, 'The feed ends after 5 posts. No follower counts and no endless scroll.\nYou react with kind words, and the app shows how little time you needed.'),
  ];
  return frame(k, 'Calm Circle', [['\u2302 Home', 'Home'], ['\u2665 Feed', 'Feed'], ['\u270E Post', 'Post'], ['\u263A Me', 'Me']], cards,
    { post: 1, taps: 0, thanks: 3, metoo: 2, hugs: 1, mood: 'Calm', last: 'nothing yet', mins: 0, rest: 0 });
}

// ---------- 2. Table for Many ----------
const DISHES: [string, string, number][] = [['Noodles', 'noodles', 9], ['Pizza', 'pizza', 11], ['Burger', 'burger', 10], ['Salad', 'salad', 8], ['Tacos', 'taco', 7], ['Dim sum', 'dumplings', 6]];
const FRIENDS = ['Me', 'Ana', 'Ben', 'Cy'];
const FEE = 6;
function tableForMany(): Stack {
  const k = kit();
  const live = (): string[] => ['put "Me $" & tot1 & "  Ana $" & tot2 & "  Ben $" & tot3 & "  Cy $" & tot4 into text "Live"'];
  const tile = (d: [string, string, number], i: number): StackObject[] => {
    const x = 8 + (i % 3) * 119, y = 194 + Math.floor(i / 3) * 128;
    return [k.I('Pic ' + d[0], x, y, 112, 64, IM['food/' + d[1]]),
      k.B(d[0], x, y + 66, 112, 56, d[0] + ' $' + d[2], ['add 1 to dishes', ...nums(4).flatMap((p) => ['if who = ' + p + ' then', '  add ' + d[2] + ' to tot' + p, 'end if']), ...live()])];
  };
  const order = card('order', 'Order', [
    k.T('Now', 16, 54, 328, 30, 'Ordering for: Me', ['put "Ordering for: " & whoname into text "Now"', ...live()]),
    ...FRIENDS.map((f, i) => k.B('Friend ' + f, 8 + i * 88, 86, 84, 48, f, ['put ' + (i + 1) + ' into who', 'put "' + f + '" into whoname', 'put "Ordering for: ' + f + '" into text "Now"'])),
    k.T('Live', 8, 136, 344, 56, ''),
    ...DISHES.flatMap(tile),
    k.B('Same', 8, 450, 172, 50, 'Same as last time', ['put prev1 into tot1', 'put prev2 into tot2', 'put prev3 into tot3', 'put prev4 into tot4', 'put prevd into dishes', ...live()]),
    k.B('Order', 188, 450, 164, 50, 'Order for all', [
      'put tot1 into prev1', 'put tot2 into prev2', 'put tot3 into prev3', 'put tot4 into prev4', 'put dishes into prevd',
      'put 18 + dishes * 2 + random 8 into eta', 'go to card "Done"']),
  ]);
  const row = (i: number): StackObject => k.T('Row' + i, 16, 98 + (i - 1) * 54, 328, 52, '', i === 1 ? on('openCard', [
    'put 0 into n', ...nums(4).flatMap((p) => ['if tot' + p + ' > 0 then', '  add 1 to n', 'end if']),
    'put 0 into split', 'if n > 0 then', '  put ' + FEE + ' / n into split', 'end if',
    ...nums(4).flatMap((p) => ['if tot' + p + ' > 0 then', '  put "' + FRIENDS[p - 1] + ': $" & tot' + p + ' & " + $" & split & " fee = $" & (tot' + p + ' + split) into text "Row' + p + '"', 'else', '  put "' + FRIENDS[p - 1] + ': not eating" into text "Row' + p + '"', 'end if']),
    'put "Delivery fee $' + FEE + ' is shared by " & n & " people." into text "Fee"']) : '');
  const group = card('group', 'Group', [heading(k, 'Who pays what'), ...nums(4).map(row), k.T('Fee', 16, 320, 328, 60, ''), k.B('Back', 60, 390, 240, 52, 'Back to the menu', ['go to card "Order"'])]);
  const done = card('done', 'Done', [
    heading(k, 'Order placed'),
    k.T('Summary', 16, 98, 328, 110, '', on('openCard', ['put tot1 + tot2 + tot3 + tot4 + ' + FEE + ' into grand', 'put dishes & " dishes. Total $" & grand & " with the $' + FEE + ' fee shared." into text "Summary"', 'put "Arriving in about " & eta & " minutes." into text "Eta"'])),
    k.T('Eta', 16, 214, 328, 64, ''),
    k.T('Taps', 16, 284, 328, 64, 'Same as last time, Order for all: 2 taps.'),
    k.B('New order', 60, 370, 240, 56, 'Start a new order', ['put 0 into tot1', 'put 0 into tot2', 'put 0 into tot3', 'put 0 into tot4', 'put 0 into dishes', 'go to card "Order"']),
  ]);
  const cards = [
    home(k, IM['food/noodles'], 'One person orders for the whole table. Everyone picks a dish and the bill splits itself.', 'Order'),
    order, group, done,
    idea(k, 'Group ordering first: pick a friend, tap their dish, and the fee splits evenly.\n"Same as last time" refills everyone in one tap.'),
  ];
  return frame(k, 'Table for Many', [['\u2302 Home', 'Home'], ['\u2615 Order', 'Order'], ['\u2605 Split', 'Group'], ['\u2713 Done', 'Done']], cards,
    { who: 1, whoname: 'Me', dishes: 0, tot1: 0, tot2: 0, tot3: 0, tot4: 0, prev1: 18, prev2: 9, prev3: 22, prev4: 10, prevd: 6, eta: 0, n: 0, split: 0, grand: 0 });
}

// ---------- 3. Real Monthly Cost ----------
const HOMES: [string, string, number, number, number][] = [['Elm St', 'elm', 1450, 2, 20], ['Pine Ct', 'pine', 1200, 1, 50], ['Lake View', 'lake', 1800, 3, 15], ['Oak Loft', 'oak', 1300, 2, 35], ['Mill Row', 'mill', 1100, 1, 60]];
function realMonthlyCost(): Stack {
  const k = kit();
  const rules = card('rules', 'Rules', [
    heading(k, 'Your dealbreakers'),
    k.T('L1', 16, 96, 200, 36, 'Top rent $'), k.F('MaxRent', 224, 92, 120, 44, '1500'),
    k.T('L2', 16, 144, 200, 36, 'Least beds'), k.F('MinBeds', 224, 140, 120, 44, '1'),
    k.T('L3', 16, 192, 200, 36, 'Max minutes'), k.F('MaxCommute', 224, 188, 120, 44, '55'),
    k.T('L4', 16, 240, 200, 36, '1 hour = $'), k.F('TimeValue', 224, 236, 120, 44, '15'),
    k.T('Hint', 16, 290, 328, 120, 'Commute cost = minutes x 2 trips x 22 days x what your hour is worth. Minutes are one way.'),
    k.B('Show', 60, 424, 240, 56, 'Show my homes', ['put field "MaxRent" into maxrent', 'put field "MinBeds" into minbeds', 'put field "MaxCommute" into maxcom', 'put field "TimeValue" into tv', 'go to card "Homes"']),
  ]);
  const rowScript = (i: number, h: typeof HOMES[number]): string[] => [
    'put (' + h[4] + ' * 44 * tv) / 60 + 0.5 into y', 'put 0 into c',
    'repeat 40 times', '  if y >= 100 then', '    put y - 100 into y', '    add 100 to c', '  end if', 'end repeat',
    'repeat 99 times', '  if y >= 1 then', '    put y - 1 into y', '    add 1 to c', '  end if', 'end repeat',
    'put c into cc' + i, 'put ' + h[2] + ' + c into true' + i,
    'put "ok" into why', 'if ' + h[3] + ' < minbeds then', '  put "Needs " & minbeds & " bedrooms" into why', 'end if',
    'if ' + h[4] + ' > maxcom then', '  put (' + h[4] + ' - maxcom) & " min too far" into why', 'end if',
    'if ' + h[2] + ' > maxrent then', '  put "$" & (' + h[2] + ' - maxrent) & " over your rent" into why', 'end if',
    'set text of button "Star' + i + '" to "\u2606"', 'if sa = ' + i + ' then', '  set text of button "Star' + i + '" to "\u2605"', 'end if', 'if sb = ' + i + ' then', '  set text of button "Star' + i + '" to "\u2605"', 'end if',
    'if why = "ok" then', '  put "' + h[0] + ' $' + h[2] + '. True cost $" & true' + i + ' & ". Fits you." into text "Row' + i + '"',
    '  show image "Pic' + i + '"', '  hide image "Grey' + i + '"', '  show button "Star' + i + '"',
    'else', '  put "' + h[0] + ' $' + h[2] + '. No: " & why into text "Row' + i + '"', '  hide image "Pic' + i + '"', '  show image "Grey' + i + '"', '  hide button "Star' + i + '"', 'end if'];
  const homes = card('homes', 'Homes', [
    ...HOMES.flatMap((h, j) => { const i = j + 1, y = 58 + j * 88; return [
      k.I('Pic' + i, 8, y + 10, 90, 60, IM['home/' + h[1]]), k.I('Grey' + i, 8, y + 10, 90, 60, IM['home/' + h[1] + '-grey'], false),
      k.T('Row' + i, 104, y, 196, 84, '', rowScript(i, h)),
      k.B('Star' + i, 304, y + 18, 48, 48, '\u2606', ['if sa = ' + i + ' then', '  put 0 into sa', 'else', '  if sb = ' + i + ' then', '    put 0 into sb', '  else', '    put sa into sb', '    put ' + i + ' into sa', '  end if', 'end if', 'go to card "Homes"'])]; }),
  ]);
  const pick = (s: string): string[] => ['put "none" into n' + s, ...nums(5).flatMap((i) => ['if s' + s + ' = ' + i + ' then', '  put "' + HOMES[i - 1][0] + '" into n' + s, '  put ' + HOMES[i - 1][2] + ' into r' + s, '  put cc' + i + ' into c' + s, '  put true' + i + ' into t' + s, 'end if'])];
  const cell = (n: string, x: number, y: number, w: number) => k.T(n, x, y, w, 34, '');
  const short = card('short', 'Shortlist', [
    heading(k, 'Compare my stars'),
    k.T('Info', 16, 96, 328, 34, 'Star two homes first.', on('openCard', [...pick('a'), ...pick('b'),
      'put na into text "NA"', 'put nb into text "NB"', 'put "$" & ra into text "RA"', 'put "$" & rb into text "RB"', 'put "$" & ca into text "CA"', 'put "$" & cb into text "CB"', 'put "$" & ta into text "TA"', 'put "$" & tb into text "TB"',
      'if sa = 0 or sb = 0 then', '  put "Star two homes on the Homes tab." into text "Best"', 'else', '  if ta < tb then', '    put "Best for you: " & na into text "Best"', '  else', '    put "Best for you: " & nb into text "Best"', '  end if', 'end if'])),
    k.T('Hd', 8, 136, 100, 34, ''), cell('NA', 112, 136, 118), cell('NB', 234, 136, 118),
    k.T('Rent', 8, 176, 100, 34, 'Rent'), cell('RA', 112, 176, 118), cell('RB', 234, 176, 118),
    k.T('Comm', 8, 216, 100, 34, 'Commute'), cell('CA', 112, 216, 118), cell('CB', 234, 216, 118),
    k.T('True', 8, 256, 100, 34, 'Total'), cell('TA', 112, 256, 118), cell('TB', 234, 256, 118),
    k.T('Best', 16, 316, 328, 80, ''),
    k.B('Back', 60, 410, 240, 52, 'Back to the homes', ['go to card "Homes"']),
  ]);
  const cards = [
    home(k, IM['home/elm'], 'Decide in under 2 minutes. Compare homes by what they really cost each month, not the sticker price.', 'Rules'),
    rules, homes, short,
    idea(k, 'A cheap home far away can cost more. We add the cost of your commute time.\nHomes that break a dealbreaker are greyed out with the reason.'),
  ];
  return frame(k, 'Real Monthly Cost', [['\u2302 Home', 'Home'], ['\u2699 Rules', 'Rules'], ['\u2616 Homes', 'Homes'], ['\u2605 Stars', 'Shortlist']], cards,
    { maxrent: 1500, minbeds: 1, maxcom: 55, tv: 15, sa: 0, sb: 0, y: 0, c: 0, why: 'ok', cc1: 0, cc2: 0, cc3: 0, cc4: 0, cc5: 0, true1: 0, true2: 0, true3: 0, true4: 0, true5: 0, na: 'none', nb: 'none', ra: 0, rb: 0, ca: 0, cb: 0, ta: 0, tb: 0 });
}

// ---------- 4. Safe Ride Code ----------
function safeRideCode(): Stack {
  const k = kit();
  const chip = (id: string, label: string, x: number, y: number, w: number, body: string[]) => k.B(id, x, y, w, 50, label, body);
  const book = card('book', 'Book', [
    k.T('L1', 16, 50, 150, 36, 'Pickup'), k.F('Pickup', 16, 86, 156, 44),
    k.T('L2', 188, 50, 150, 36, 'Drop-off'), k.F('Dropoff', 188, 86, 156, 44),
    k.T('L3', 16, 136, 150, 36, 'Km'), k.F('Km', 16, 170, 156, 44, '8'),
    ...['Basic', 'Plus', 'Van'].map((t, i) => chip('Type ' + t, t, 8 + i * 118, 222, 112, ['put ' + (i + 1) + ' into rate', 'put "' + t + '" into kind', 'put "Ride type: ' + t + '" into text "Kind"'])),
    k.T('Kind', 188, 140, 164, 66, 'Ride type: Basic'),
    ...nums(4).map((p) => chip('Riders ' + p, p + (p === 1 ? ' rider' : ''), 8 + (p - 1) * 88, 278, 84, ['put ' + p + ' into riders', 'put "Riders: ' + p + '" into text "Who"'])),
    k.T('Who', 16, 334, 328, 36, 'Riders: 1'),
    k.T('Fare', 16, 372, 328, 68, 'Tap Check fare.'),
    k.B('Check', 8, 446, 168, 52, 'Check fare', [
      'put 3 + field "Km" * rate into fare', 'put 0 into each', 'repeat 300 times', '  if each * riders < fare then', '    add 1 to each', '  end if', 'end repeat',
      'put "Fare $" & fare & ". Each of " & riders & " pays $" & each & " (rounded up)." into text "Fare"']),
    k.B('Go', 184, 446, 168, 52, 'Book the ride', [
      'if field "Pickup" = empty or field "Dropoff" = empty then', '  put "Type where from and where to." into text "Fare"', 'else',
      '  put 3 + field "Km" * rate into fare', '  put field "Pickup" into pu', '  put field "Dropoff" into dr', '  put 1000 + random 8999 into code', '  put "KA-" & (10 + random 80) & "-" & (1000 + random 8999) into plate', '  go to card "Ride"', 'end if']),
  ]);
  const ride = card('ride', 'Ride', [
    k.T('Wait', 16, 52, 328, 36, 'Your driver is on the way', on('openCard', ['put "Plate " & plate into text "Plate"', 'put code into text "Code"', 'put "Fare $" & fare & " for " & kind into text "Price"'])),
    k.I('Driver', 16, 90, 64, 64, IM['ride/driver']), k.I('Car', 92, 90, 128, 96, IM['ride/car']),
    k.T('Name', 232, 92, 120, 60, 'Dev, 4.9 stars'),
    k.T('Plate', 16, 196, 328, 36, ''),
    k.T('Say', 16, 234, 328, 36, 'Say this code to the driver:'),
    k.T('Code', 16, 262, 328, 56, ''),
    k.T('Price', 16, 326, 328, 36, ''),
    k.B('Driver view', 8, 372, 168, 56, 'Driver view', ['go to card "Driver"']),
    k.B('Share', 184, 372, 168, 56, 'Share trip', ['go to card "Share"']),
    k.T('Safe', 16, 436, 328, 64, 'Never get in unless the code is Verified.'),
  ]);
  const driver = card('driver', 'Driver', [
    heading(k, 'Driver check'),
    k.T('Ask', 16, 96, 328, 64, 'Ask the rider for their 4-digit code.'),
    k.F('Code entry', 16, 168, 328, 52),
    k.B('Check', 60, 232, 240, 56, 'Check code', ['if field "Code entry" = code then', '  put "Verified. Right person." into text "Verdict"', 'else', '  put "Wrong person. Do not start the trip." into text "Verdict"', 'end if']),
    k.T('Verdict', 16, 304, 328, 90, ''),
    k.B('Back', 60, 410, 240, 52, 'Back to rider', ['put empty into field "Code entry"', 'put empty into text "Verdict"', 'go to card "Ride"']),
  ]);
  const share = card('share', 'Share', [
    heading(k, 'Share with a friend'),
    k.T('Msg', 16, 98, 328, 190, '', on('openCard', ['put "I am riding with Dev. Plate " & plate & ", " & kind & ", from " & pu & " to " & dr & ". Fare $" & fare & "." into text "Msg"'])),
    k.T('Tip', 16, 300, 328, 80, 'Read this to a friend. The 4-digit code stays secret.'),
    k.B('Back', 60, 396, 240, 52, 'Back to my ride', ['go to card "Ride"']),
  ]);
  const cards = [
    home(k, IM['ride/car'], 'Know the fare before you book. No one gets in the wrong car.', 'Book'),
    book, ride, driver, share,
    idea(k, 'The rider gets a random 4-digit code. The driver types it in on the Driver view.\nRight code: Verified. Wrong code: stop. The fare is clear before booking.'),
  ];
  return frame(k, 'Safe Ride Code', [['\u2192 Book', 'Book'], ['\u2605 Ride', 'Ride'], ['\u2713 Drive', 'Driver'], ['\u2709 Share', 'Share']], cards,
    { rate: 1, kind: 'Basic', riders: 1, fare: 0, each: 0, code: 0, plate: 'none', pu: '', dr: '' });
}

// ---------- 5. Think Twice Cart ----------
const ITEMS: [string, string, number][] = [['Headset', 'headphones', 120], ['Shoes', 'sneaker', 85], ['Bag', 'backpack', 60], ['Lamp', 'lamp', 35], ['Watch', 'watch', 150], ['Kettle', 'kettle', 25]];
function thinkTwiceCart(): Stack {
  const k = kit();
  const hours = ['put 0 into hh', 'put price * 10 / wage + 0.5 into y', 'repeat 600 times', '  if y >= 1 then', '    put y - 1 into y', '    add 1 to hh', '  end if', 'end repeat', 'put hh / 10 into hours'];
  const buy = ['add price to spent', 'add 1 to items', 'put budget - spent into left', ...hours,
    'if left < 0 then', '  put "Added " & item & ". Over budget by $" & (0 - left) & "." into msg', 'else', '  put "Added " & item & ". $" & left & " left. That is " & hours & " hours of work." into msg', 'end if'];
  const setup = card('setup', 'Setup', [
    heading(k, 'Your numbers'),
    k.T('L1', 16, 98, 200, 36, 'Budget $'), k.F('Budget', 224, 94, 120, 44, '300'),
    k.T('L2', 16, 150, 200, 36, 'Hour pays $'), k.F('Wage', 224, 146, 120, 44, '15'),
    k.T('L3', 16, 202, 200, 36, 'Think above $'), k.F('Limit', 224, 198, 120, 44, '50'),
    k.T('Hint', 16, 262, 328, 80, 'Items above that price get 3 quick questions first.'),
    k.B('Save', 60, 356, 240, 56, 'Save and shop', ['put field "Budget" into budget', 'put field "Wage" into wage', 'put field "Limit" into limit', 'put budget - spent into left', 'go to card "Shop"']),
  ]);
  const tile = (d: [string, string, number], i: number): StackObject[] => {
    const x = 8 + (i % 3) * 119, y = 124 + Math.floor(i / 3) * 132;
    return [k.I('Pic ' + d[0], x, y, 112, 68, IM['shop/' + d[1]]),
      k.B(d[0], x, y + 70, 112, 56, d[0] + ' $' + d[2], ['put ' + d[2] + ' into price', 'put "' + d[0] + '" into item', 'if price > limit then', '  put "no" into q1', '  go to card "Check"', 'else', ...buy.map((l) => '  ' + l), '  go to card "Shop"', 'end if'])];
  };
  const shop = card('shop', 'Shop', [
    k.T('Info', 16, 52, 328, 68, 'Pick something.', on('openCard', ['if msg <> empty then', '  put msg into text "Info"', 'end if', 'put wish & " slept on" into text "Wish"'])),
    ...ITEMS.flatMap(tile),
    k.T('Wish', 16, 392, 328, 36, ''),
    k.B('Cart', 60, 440, 240, 52, 'Go to checkout', ['go to card "Cart"']),
  ]);
  const q = (n: number, text: string, y: number): StackObject[] => [
    k.T('Q' + n, 8, y, 214, 62, text),
    k.B('Yes' + n, 226, y + 8, 60, 48, 'Yes', ['put "yes" into a' + n, 'put "' + text + ' YES" into text "Q' + n + '"']),
    k.B('No' + n, 292, y + 8, 60, 48, 'No', ['put "no" into a' + n, 'put "' + text + ' NO" into text "Q' + n + '"']),
  ];
  const check = card('check', 'Check', [
    k.T('Line', 16, 54, 328, 80, '', on('openCard', [...hours, 'put "?" into a1', 'put "?" into a2', 'put "?" into a3', 'put empty into text "Verdict"', 'put item & " $" & price & " is " & hours & " hours of your work." into text "Line"', 'put "Own one already?" into text "Q1"', 'put "Use it this week?" into text "Q2"', 'put "Want it tomorrow?" into text "Q3"'])),
    ...q(1, 'Own one already?', 140), ...q(2, 'Use it this week?', 206), ...q(3, 'Want it tomorrow?', 272),
    k.B('Buy', 8, 346, 168, 56, 'Buy it', ['if a1 = "?" or a2 = "?" or a3 = "?" then', '  put "Answer all 3 questions first." into text "Verdict"', 'else', '  if a1 = "no" and a2 = "yes" and a3 = "yes" then', ...buy.map((l) => '    ' + l), '    go to card "Shop"', '  else', '    put "Your answers say wait. Try Sleep on it." into text "Verdict"', '  end if', 'end if']),
    k.B('Sleep', 184, 346, 168, 56, 'Sleep on it', ['add 1 to wish', 'add price to saved', 'put "Parked " & item & ". Come back tomorrow." into msg', 'go to card "Shop"']),
    k.T('Verdict', 16, 416, 328, 80, ''),
  ]);
  const cart = card('cart', 'Cart', [
    heading(k, 'Checkout'),
    k.T('Total', 16, 98, 328, 110, '', on('openCard', ['put budget - spent into left', 'put items & " items. Total $" & spent & "." into text "Total"',
      'if left < 0 then', '  put "Over budget by $" & (0 - left) & "." into text "Left"', 'else', '  put "Budget left: $" & left & "." into text "Left"', 'end if',
      'put "You slept on " & wish & " items and kept $" & saved & " for now." into text "Saved"'])),
    k.T('Left', 16, 214, 328, 64, ''),
    k.T('Saved', 16, 284, 328, 90, ''),
    k.B('Reset', 60, 392, 240, 52, 'Start a new month', ['put 0 into spent', 'put 0 into items', 'put 0 into wish', 'put 0 into saved', 'put empty into msg', 'go to card "Setup"']),
  ]);
  const cards = [
    home(k, IM['shop/backpack'], 'A cart that guards your budget. See the work hours behind every price.', 'Setup'),
    setup, shop, check, cart,
    idea(k, 'Every price turns into hours of your work. Big buys get 3 quick questions.\n"Sleep on it" parks the item and counts what you kept.'),
  ];
  return frame(k, 'Think Twice Cart', [['\u2302 Home', 'Home'], ['\u2699 Setup', 'Setup'], ['\u2606 Shop', 'Shop'], ['\u2713 Cart', 'Cart']], cards,
    { budget: 300, wage: 15, limit: 50, spent: 0, items: 0, left: 300, wish: 0, saved: 0, msg: '', price: 0, item: 'item', hours: 0, hh: 0, y: 0, a1: '?', a2: '?', a3: '?' });
}

// ---------- 6. Trip Phrases ----------
const PHRASES: [string, string, string][] = [
  ['\u00BFD\u00F3nde est\u00E1 el ba\u00F1o?', 'Where is the toilet?', 'toilet'], ['Una mesa para dos, por favor', 'A table for two, please', 'table'],
  ['La cuenta, por favor', 'The bill, please', 'bill'], ['Agua, por favor', 'Water, please', 'water'],
  ['\u00BFCu\u00E1nto cuesta?', 'How much is it?', 'price'], ['Necesito ayuda', 'I need help', 'help'],
  ['\u00BFD\u00F3nde est\u00E1 la estaci\u00F3n?', 'Where is the station?', 'train'], ['No entiendo', 'I do not understand', 'confused'],
];
function tripPhrases(): Stack {
  const k = kit();
  const bump = (v: 'up' | 'reset'): string[] => nums(8).flatMap((i) => ['if cur = ' + i + ' then', '  ' + (v === 'up' ? 'add 1 to box' + i : 'put 1 into box' + i), 'end if']);
  const learn = card('learn', 'Learn', [
    ...PHRASES.map((p, i) => k.I('Pic' + (i + 1), 232, 60, 112, 84, IM['words/' + p[2]], false)),
    k.T('Phrase', 12, 60, 216, 120, '', on('openCard', [
      'if need = "yes" then', '  put 0 into pick', '  repeat 12 times', '    if pick = 0 then', '      put random 8 into c',
      ...nums(8).flatMap((i) => ['      if c = ' + i + ' then', '        put box' + i + ' into bc', '      end if']),
      '      if random 3 >= bc then', '        put c into pick', '      end if', '    end if', '  end repeat', '  if pick = 0 then', '    put 1 into pick', '  end if',
      '  put pick into cur', '  put "no" into need', '  hide text "Answer"', ...nums(8).map((i) => '  hide image "Pic' + i + '"'),
      ...nums(8).flatMap((i) => ['  if pick = ' + i + ' then', '    put "' + PHRASES[i - 1][0] + '" into text "Phrase"', '    put "' + PHRASES[i - 1][1] + '" into text "Answer"', '    show image "Pic' + i + '"', '  end if']),
      '  put sprint & " done in this sprint. Streak " & streak into text "Score"', 'end if'])),
    k.T('Answer', 12, 190, 330, 60, '', null, false),
    k.T('Score', 12, 262, 330, 56, ''),
    k.B('Reveal', 60, 326, 240, 52, 'Tap to reveal', ['show text "Answer"']),
    k.B('Got it', 8, 388, 168, 56, 'Got it', [...bump('up'), 'add 1 to streak', 'add 1 to sprint', 'put "yes" into need', 'go to card "Learn"']),
    k.B('Again', 184, 388, 168, 56, 'Again', [...bump('reset'), 'put 0 into streak', 'add 1 to sprint', 'put "yes" into need', 'go to card "Learn"']),
    k.B('Sprint', 60, 452, 240, 48, 'Start a 60s sprint', ['put 0 into sprint', 'put "yes" into need', 'go to card "Learn"']),
  ]);
  const boxes = card('boxes', 'Boxes', [
    k.T('Heading', 16, 52, 328, 32, 'My phrases and boxes', on('openCard', nums(8).flatMap((i) => ['put box' + i + ' into x', 'if x > 3 then', '  put 3 into x', 'end if', 'put "' + PHRASES[i - 1][0] + ' (box " & x & ")" into text "R' + i + '"']))),
    ...nums(8).map((i) => k.T('R' + i, 12, 86 + (i - 1) * 52, 336, 50, '')),
  ]);
  const cards = [
    home(k, IM['words/train'], 'Eight phrases you really need on a trip. Five minutes a day is enough.', 'Learn'),
    learn, boxes,
    idea(k, 'Phrases move up 3 boxes when you know them and drop back when you do not.\nBox 1 comes up most often, so you practise what you forget.', [k.B('Reset boxes', 60, 400, 240, 52, 'Reset my boxes', [...nums(8).map((i) => 'put 1 into box' + i), 'put 0 into streak', 'put 0 into sprint', 'put "yes" into need', 'go to card "Home"'])]),
  ];
  return frame(k, 'Trip Phrases', [['\u2302 Home', 'Home'], ['\u270E Learn', 'Learn'], ['\u2630 Boxes', 'Boxes']], cards,
    { need: 'yes', cur: 1, streak: 0, sprint: 0, pick: 0, c: 1, bc: 1, x: 1, ...Object.fromEntries(nums(8).map((i) => ['box' + i, 1])) });
}

export interface AppInfo { name: string; info: string; make: () => Stack }
export const APPS: AppInfo[] = [
  { name: 'Calm Circle', info: 'A friendly feed that ends after 5 posts. Read it all in a minute.', make: calmCircle },
  { name: 'Table for Many', info: 'One person orders for the whole table. The bill splits itself.', make: tableForMany },
  { name: 'Real Monthly Cost', info: 'Compare homes by what they truly cost, commute included.', make: realMonthlyCost },
  { name: 'Safe Ride Code', info: 'Know the fare first. A 4-digit code checks you have the right car.', make: safeRideCode },
  { name: 'Think Twice Cart', info: 'Shop with a budget. See prices as hours of your work.', make: thinkTwiceCart },
  { name: 'Trip Phrases', info: 'Practise 8 travel phrases with a simple 3-box memory system.', make: tripPhrases },
];
