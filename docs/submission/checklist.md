# Submission checklist

Deadline: 2026-12-04 14:00 Pacific, no extensions. Do the steps in order. Items marked **YOU** can only be done by you.

## A. GitHub (YOU, with approval)
Run these yourself. Nothing here was run for you.
```
cd /Users/tannu/.kiro/crew/workspace-member-mate/pocketstack
git checkout feat/pocketstack
git log --oneline | head -20
# create an EMPTY public repo on github.com first (no README, no license), then:
git remote add origin https://github.com/<you>/pocketstack.git
git branch -M main
git push -u origin main
```
(If you want to keep the branch name, push `feat/pocketstack:main` instead.) Fresh GitHub repos need these one-time steps:
1. DONE. Repo is public: https://github.com/tannu371/pocketstack. Pages source is GitHub Actions.
2. DONE. "Deploy to GitHub Pages" ran green. Live URL: https://tannu371.github.io/pocketstack/ (served bytes match `dist/pocketstack.html`).
3. DONE by agent: Chromium, Firefox and WebKit at 390x844 on the live URL. **YOU** still open it once on a real phone and run the 5 judge steps from `devpost.md`.
4. **YOU** Check the About box: description, website (live URL), topics, and that the license shows **MIT**.
5. Check that `.kiro/` is visible in the repo on github.com (it is not in `.gitignore`).
6. DONE. Placeholders replaced in `README.md`, `docs/submission/*` and `package.json`. Push this commit.

Still yours: video (B), Devpost registration and fields (C), blog and social posts (edit the voice, then publish), student details (below).

## B. Video
1. Record using `demo-video-script.md` (under 2:45).
2. Upload to YouTube as **Public**. Check it in a private window.

## C. Devpost fields (paste from `docs/submission/devpost.md`)
| Devpost field | Paste |
|---|---|
| Project name | "Project name" block |
| Elevator pitch | "Elevator pitch" block (173 characters) |
| Category | Resurrection (use "Category" text if there is a reason box) |
| About the project | Inspiration, What it does, How we built it, Challenges, Accomplishments, What we learned, What is next |
| Built with | "Built with" list |
| Try it out links | https://tannu371.github.io/pocketstack/ and https://github.com/tannu371/pocketstack |
| Video demo link | YouTube URL |
| Testing instructions | "Testing instructions for judges" |
| Third-party disclosure | "Third-party and pre-existing work" |
| Kiro usage write-up | "How Kiro was used" (or the same text from `docs/kiro-usage.md`) |
| Images | `docs/screenshots/contact-sheet.png`, `play.png`, `edit.png`, `phone-390.png` |
| Repo | Public GitHub URL |

## D. Bonus prizes
We qualify for, after you complete the step:
- **Blog:** publish `blog-post.md` on dev.to or Medium (YOU). Add the live URL and repo URL, and the Kiroween 2026 mention is already in it. Paste the post URL where Devpost asks.
- **Social Blitz:** post one variant from `social-post.md` on a public account (YOU). Each starts with #KiroweenHackathon26. Paste the post link.
- **Best Demo:** the video above.

Ask yourself, do not assume (we cannot verify these for you):
- **Student** prize: only if you are a student with proof.
- **Ghost of Kiroween Past:** check the rules for what it requires, and whether using Kiro Crew counts.
- **Startup** prize: only if you meet the company rules.

## E. Things only you can do
- Create the GitHub repo and push (section A). Sign in to Devpost, accept the rules, and press Submit before the deadline.
- Record the video, ideally on a real phone with airplane mode visible.
- Publish the blog post and the social post, and paste their links.
- Decide the Student, Ghost and Startup questions.
- Confirm you are allowed to submit under the Devpost rules (team, eligibility).

## F. Last look (5 minutes before submitting)
- The live URL opens, no console errors, works in airplane mode after loading.
- The repo is public, License shows MIT, `.kiro/` is visible, README shows the screenshots.
- The video link opens in a private window.
- Devpost shows the project as submitted, not draft.

## E. Best Student Project
Devpost asks for:
- The **Best Student Project** category selected on the submission.
- For every team member: LinkedIn profile, student email, year, degree, and school name.
- Proof of enrollment may be requested later. Keep a student ID or enrollment letter ready.
