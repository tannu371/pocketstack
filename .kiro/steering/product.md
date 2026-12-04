---
inclusion: always
---
# Product

PocketStack is a HyperCard-style runtime and authoring tool for the browser. A person who is not a programmer builds a small working app (a stack of cards with buttons, text, fields and pictures), then hands it to a friend as ONE self-contained `.html` file that opens offline on a phone.

## Who it is for
Teachers, librarians, health workers and hobbyists who need a small tool for their own community and have no developer, server or budget.

## Product rules (these decide trade-offs)
- The product is a file. No backend, database, accounts or LLM at runtime. A stack must still open years later with no signal.
- Output is a single HTML file of 500 KB or less. Assets (images, fonts) are inlined as data URIs.
- Mobile first: works at 360px wide, every touch target is at least 44px, no hover-only features.
- Plain words in the UI ("Backdrop", "Just this card"). Help is short and written for a first-time user (`docs/help-text.md`).
- Looks are a feature: 15 looks, Light/Dark/Auto, one accent color. A look is saved in the stack, so an exported file opens with the same look.
- Stated limits (see `docs/pitch.md`): no sync, no multi-user, no search across stacks.
