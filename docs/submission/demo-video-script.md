# Demo video script v2 (final cut: 2:40 to 2:55, never over 3:00)

Recorded app: the `integration` branch build (271,962 bytes, 272 KB, 145 tests passing; confirm the numbers again on the final commit, see the Kiro card). The screen recording `demo/pocketstack-demo-v2.mp4` covers every shot marked SCREEN. Shots marked PHONE you film yourself. The old `pocketstack-demo.mp4` stays as a fallback.

Recording lengths (demo/pocketstack-demo-v2.mp4, 2:49): title 0:00-0:12, build 0:12-0:36, app ideas 0:36-1:31 (55 s, cut to 3 or 4 apps), export 1:31-1:41, offline file 1:41-1:52, looks 1:52-2:16, Kiro card 2:16-2:40, end card 2:40-2:49. Trim and re-time to the table below with your phone clips.

Voice in first person, short and plain. No music with lyrics, no logos, no third-party clips. Say "HyperCard" in words only. Never show Apple logos.

| Time | Who | Shot | On screen | Voice-over |
|---|---|---|---|---|
| 0:00-0:12 | SCREEN | Title card, then the app opens | "PocketStack: HyperCard Reborn", "Kiroween 2026 · Resurrection" | "In 1990 a school librarian could build her own software. Today she can't. HyperCard died. PocketStack brings it back, on your phone." |
| 0:12-0:50 | SCREEN | Build without code. Tap Edit. + Button. Props. In Actions tap + Add a step, type `sm` in Search steps, tap Show a message. Add a step again, add Add a number to a counter. Done. Switch to Play, tap the button: the message shows. | Captions as in the recording | "Tap Edit. Add a button. Open Props. Add a step: I type 'sm' and it finds Show a message. Add a number to a counter. Play. No code. The script writes itself. It is still there under Advanced." |
| 0:50-1:25 | SCREEN | App ideas, 8 to 10 s each: Calm Circle (feed ends), Table for Many, Real Monthly Cost, Safe Ride Code. Quick flash of Quiz Maker and Checklist (starters). | One idea sentence per app | "Six small apps ship inside, each with one idea. This feed ends. This one splits a group order. This one shows a cheaper flat can cost more. This one checks the ride code. Plus starters: Quiz Maker, Mini Blog, Checklist." |
| 1:25-1:50 | SCREEN + PHONE | SCREEN: Menu, Export HTML, then the saved file opens in a fresh browser with the network off. PHONE (about 10 s, you film): airplane-mode icon visible, send the one file in a chat app, open it on a friend's phone. | "reading-log.html", offline proof | "Menu, Export HTML. One file. I send it in a chat. My friend taps it. No signal, no install, no account. It opens." |
| 1:50-2:15 | SCREEN | Menu, Look and color. Flick 7 looks: Floating Glass, Tidy Boxes, Cutout Collage, Neon Command, Old Computer, Warm Paper, Midnight Glow, Squishy Toy (8 in the recording). Change the accent. Light and Dark. | Look name as caption | "Fifteen looks. Any accent color. Light or dark. The look travels inside the file." |
| 2:15-2:40 | SCREEN | "How it was built with Kiro" card | Numbers from the final commit | "I built it with Kiro Crew: a conductor bot and worker sessions. The last features were spec first. There are steering files, hooks, property tests with fast-check, and an MCP config. All in the repo." |
| 2:40-2:55 | SCREEN | End card | Live URL, repo URL, "Kiroween 2026 · Resurrection" | "PocketStack. HyperCard, resurrected, one file at a time." |

## Kiro card: say only this (docs/kiro-usage.md)
- Built with Kiro Crew: a conductor bot plus worker sessions, on one machine.
- Spec-first for the last features: `.kiro/specs/submission-hardening` and `.kiro/specs/actions-builder`.
- Steering files in `.kiro/steering`, hooks in `.kiro/hooks`, one MCP entry in `.kiro/settings/mcp.json`.
- Property-based tests with fast-check (`test/properties.test.ts`, `test/actions.test.ts`).
- Numbers: 145 tests passing, 15 looks, 13 sample stacks (4 samples, 3 starters, 6 app ideas), 3 browser engines tested (Chromium, Firefox, WebKit), 272 KB one file, MIT.
- Do NOT say: Kiro IDE, Kiro CLI, Powers, or that hooks and agents ran inside an IDE. The hooks were authored, and the same checks ran as a git pre-commit hook. Re-run `npm test` and `ls -l dist/pocketstack.html` on the final commit and fix the numbers if they changed.

## What to say if you narrate (one line per caption)
- Title: "In 1990 a librarian could build her own software. Today she can't. PocketStack brings that back."
- "Tap Edit." / "Add a Button." / "Open Props." : "I tap Edit, add a button, open its properties."
- "Add a step." : "Actions lists plain steps. No code."
- "Type sm: Show a message." : "I type two letters and it finds Show a message."
- "Add a number to a counter." : "Then one that counts up."
- "Play: the message shows." : "I play it. It works."
- "The script writes itself. See it under Advanced." : "The script wrote itself. It is there under Advanced if I want it."
- Calm Circle: "The feed ends. Go outside."
- Table for Many: "One person orders for the table. The bill splits."
- Real Monthly Cost: "A cheaper flat can cost more."
- Safe Ride Code: "The driver checks your code."
- Quiz Maker / Checklist: "Starters, ready to change."
- Export: "One file. The player and the stack are both inside."
- Offline: "It opens with no network."
- Looks: "Fifteen looks. Pick one, pick a color."
- Light/Dark: "Light or dark."
- Kiro card: see the list above.
- End: "Try it at tannu371.github.io/pocketstack."

## Recording checklist
- Phone screen recording: iOS Control Center > Screen Recording, or Android Quick Settings > Screen recorder. 1080p or better, 30 fps, microphone off (voice-over later).
- Airplane-mode proof: the icon must show in the status bar for the whole file-open shot. Turn it on before you open the file.
- Send the exported `.html` file to the friend's phone by a chat app. Open it from the chat, not from a browser address bar. Hide real names and chats, turn on Do Not Disturb.
- Phone clips: crop to the same 390:844 shape or put them in the 1:25-1:50 slot at full height. Keep each under 12 s.
- No copyrighted music. Silence, your own voice, or a loop you made.
- Put the screen recording on the timeline at its own speed (it is already 30 fps, 780x1888 with a caption strip). Do not cover the bottom caption strip.
- Total length under 3:00. Aim for 2:50.
- YouTube: visibility Public (not Unlisted), "Made for kids": No. Title "PocketStack: HyperCard Reborn (Kiroween 2026, Resurrection)". Description: one line, both URLs, "Built with Kiro Crew", #KiroweenHackathon26.
- Open the YouTube link in a private window to check it plays. Also test https://tannu371.github.io/pocketstack/ in a private window, then paste the video link into Devpost.
