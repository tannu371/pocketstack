# Pitch

## 10 seconds
In 1990, a school librarian could build her own software. By 2005, she couldn't. HyperCard died, and we never replaced the thing it actually did: let people who aren't programmers make working tools for their own community. This is a HyperCard runtime and editor that runs in the browser, so she can do it again.

## 90-second demo video

Goal of the video: a non-programmer builds a working tool, sends one file, and it runs on a phone with no signal. Shot on a laptop screen capture plus one phone clip. Voice-over in the first person of a teacher. No music with lyrics.

The authoring takes about 4 minutes in real time (target, not yet timed with a first-time user). The video shows it sped up 8x with a running clock in the corner.

| Time | Shot | On screen | Voice-over |
|---|---|---|---|
| 0:00-0:08 | Teacher at a desk, a paper reading chart on the wall. Cut to an empty PocketStack. | Title card "PocketStack". | "I track reading on paper. I want a tool that adds up pages for me." |
| 0:08-0:20 | Edit mode. Tap **+ Text**, type "Reading Log". Tap **+ Field** three times, name them Student, Book, Pages (Props dialog). | Clock starts at 0:00. Objects drop on the card; drag to place. | "Fields for name, book and pages." |
| 0:20-0:38 | **+ Button**, label "Add entry". Open Props, paste the script (below). Red line numbers appear for a typo, she fixes it. | Script editor with the live error list. | "One button. Three lines tell it what to do." |
| 0:38-0:48 | **Menu > Add card**, name it Summary. Add a text object with an `openCard` script that shows the total. Add a "Summary" button on the first card. | Card counter 1 / 2 to 2 / 2. | "A second card shows the running total." |
| 0:48-1:00 | Tap **Play**. Type Ana, Matilda, 30. Tap Add entry. Again with BFG, 20. Open Summary. | Clock reads about 4:00. "Total pages: 50. Average: 25 pages." | "Fifty pages. It remembers." |
| 1:00-1:10 | **Menu > Export HTML**. File `reading-log.html` appears, size shown (about 60 KB). Share it by chat. | File size label. | "One file. That is the whole app." |
| 1:10-1:25 | Phone in hand, airplane mode on. Open the file from the chat. Add an entry. Swipe to the summary. | Airplane-mode icon visible. Phone at 390 px wide. | "No signal, no install, no account." |
| 1:25-1:30 | Back to the librarian line. | End card: "Make your own tools." | "She can do it again." |

Script pasted in the Add entry button (a shorter version of the one in the built-in *Reading Log* sample in `src/samples.ts`):

```
on mouseUp
  if field "Pages" > 0 then
    add field "Pages" to total
    add 1 to entries
    put "Saved. Total pages: " & total into text "Status"
  end if
end mouseUp
```

Shot notes: record at 390x844 for the phone part; the Playwright script in `scripts/verify.mjs` already drives the same flow and can be slowed down for a backup take. Show the exported file opening from the Files app or chat attachment, not from the browser, so it is clear it is a file.

## Why there is no backend, database, auth or LLM

The product is a file. Everything below follows from that.

- **No backend.** A stack must open on a phone with no signal, years later, from a chat attachment. A server is something that can be switched off, billed, or blocked. The file has the player and the data inside, so nothing can be switched off. Hosting (`vercel.json`, `netlify.toml`) only serves one static page that people can download the first time.
- **No database.** The stack is a JSON document (`docs/stack-format.md`). Variables are saved inside it. The browser keeps a working copy in localStorage, and Export HTML or Export JSON is the backup. The cost is no sharing of live data between phones. A teacher collects results by exporting and merging, which is slow, and that is a real limit.
- **No auth.** No accounts means no passwords to lose, no sign-up wall for a student, and no personal data held by us. A health worker's patient notes stay on that phone. The cost is no access control: anyone who has the file or the phone can read it.
- **No LLM.** A model needs a network, a key and a payment, and it sends the user's words to a third party. For a clinic notebook that is the wrong default. The script language is small on purpose (about 15 commands) so a person can read and predict it. A model could help write scripts later, but as a separate tool that outputs a stack file, not as something the runtime depends on.
- **What this buys.** One file of about 60 KB (limit 500 KB), no external requests (checked by `scripts/check-dist.mjs` and by `npm run verify`), and a Content-Security-Policy in the deploy config that blocks all network calls.
- **What it costs.** No sync, no multi-user, no search across stacks, no reminders. If a user needs those, PocketStack is not the right tool, and that is a stated limit.

## Deploy (not done)

`vercel.json` and `netlify.toml` build with `npm run build` and serve `dist/`, with `/` rewritten to `pocketstack.html`. Nothing has been deployed and no account was used. Someone with an account runs `npx vercel` or connects the repository to Netlify.
