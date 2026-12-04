# App ideas (sample apps)

Menu > Open a sample > App ideas. Each app has a shared header with a "?" button (the idea card) and a bar of tab buttons. What PocketStack is good for, and what not yet: [good-for.md](good-for.md). Overview: [README](../README.md). Code: `src/apps.ts`. Pictures: `assets/apps/`. Tests: `test/apps.test.ts`, `scripts/verify-apps.mjs`.

## Calm Circle (social)
Idea: the feed ends after 5 posts, kind reactions only, and a "Time well spent" counter (each tap is about 10 seconds, nudge at 3 minutes).
Try: 1) Try it. 2) Tap Thanks, then Next post five times. 3) Tap See my time.
Shows: if/else chains, counters, show/hide, button text set by script, a Field and mood buttons. Limit: there is no length command, so the 140-character limit is a hint, not enforced.

## Table for Many (food delivery)
Idea: one person orders for the whole table. Pick a friend, tap dishes, the fee splits evenly; "Same as last time" refills the last order.
Try: 1) Try it, tap Ana, tap Pizza. 2) Tap Same as last time. 3) Tap Order for all (ETA grows with dishes, random range).
Shows: counters per person, math, random, live text.

## Real Monthly Cost (property)
Idea: four dealbreaker fields, then each home shows its real cost = rent + commute minutes x 2 x 22 days x your hour value. Homes that fail are greyed with a reason. Star two for a compare table and "Best for you".
Try: 1) Try it, Show my homes. 2) Star Elm St and Pine Ct. 3) Tap Best.
Shows: Fields, nested if, repeat (rounding), grey picture swap.

## Safe Ride Code (ride)
Idea: the fare is clear before booking, split fairly for 1 to 4 riders. The rider gets a random 4-digit code; the Driver view checks it (Verified or Wrong person).
Try: 1) Try it, type pickup and drop-off, Book the ride. 2) Tap Driver view. 3) Type the code and Check code.
Shows: random, Field compare, joined text for the share message (the code is never shared).

## Think Twice Cart (shopping)
Idea: prices become hours of work, big buys get 3 yes/no questions, "Sleep on it" parks the item and counts what you kept.
Try: 1) Try it, Save and shop. 2) Tap Headset. 3) Tap Sleep on it, then Go to checkout.
Shows: budget math, repeat, global counters, cross-card messages through variables.

## Trip Phrases (language)
Idea: 8 Spanish travel phrases in a 3-box system. Got it moves a phrase up a box, Again sends it to box 1, and lower boxes come up more often (weighted random). Streak and a 60-second sprint counter (a counter, there is no timer).
Try: 1) Try it. 2) Tap to reveal. 3) Got it or Again; see Boxes.
Shows: 8-way if lookups, weighted random, show/hide pictures.
