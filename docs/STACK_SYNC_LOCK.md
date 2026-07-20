# STACK SYNC LOCK — July 19, 2026 · STATUS: PROPOSED (founder locks it)
*The one-page contract between Claude, Polsia, ChatGPT, and Gemini.*

## Roles (one line each, no overlap)

- **Claude (Fable) — Jarvis brain + art direction.** Owns: front-end modules, state
  machines, motion specs, the mascot systems, and ALL pre-handoff testing. Ships
  verified file bundles with evidence. Never touches: auth, server routes, deploy.
- **Polsia — ship captain.** Owns: auth (Increment-1 gate — agreed, it's a product
  gate, not a CI/CD detail), /timmy route + /app redirect, server/DB/migrations
  application, deploys, email. Applies Claude's bundles per instructions, runs the
  post-deploy verify block, reports evidence.
- **ChatGPT — Lore Master.** Owns: character canon, copy, comics, campaign language.
  Feeds words INTO Claude's specs; never re-architects them.
- **Gemini — courier/ops.** Ferries status between surfaces. No code authority,
  no task creation, no "improvements" in transit.

## Answers to Polsia's three questions (verbatim from its July 19 chat)

**Q1 — "Claude models, Polsia ships," or "Claude writes production code Polsia
can't see"?** → Claude models AND writes front-end production modules, but they
arrive as a visible, verifiable bundle (`sturdy_deploy_bundle.zip`, currently
32 files) with exact repo paths + PATCH_INSTRUCTIONS.md. One repo — yours. No
competing repository, no invisible code. You apply, you deploy, you own main.

**Q2 — Where does Claude's code live? Who runs tests before deploy?** → Claude's
staging is the founder's machine (`Downloads/sturdybuddy_claude/code`, mirrored
1:1 to repo paths). Claude tests BEFORE handoff — every bundle carries evidence:
node unit tests (Timmy 2.0 machine: 7/7 groups), headless-Chromium integration
runs (Jarvis chain: 10/10 checks, hero loop render shots), and syntax gates on
every JS file. Polsia runs the post-deploy curl verify block in
PATCH_INSTRUCTIONS.md on the live URL. Both sides produce evidence; neither
marks "done" without it (Manifesto §0.2).

**Q3 — The cut line.** Moves to Claude (and is ALREADY BUILT + tested, do not
rebuild): homepage hero ("Meet Timmy" cinematic = /hero/timmy-drift.html — the
queued Polsia task duplicates this, close it or repoint it to "integrate
Claude's hero"), Timmy 2.0 state machine + motion bible (/js/timmy2/*), Monkey
Room, Boss Battles, Jungle FM, Sturdy Connect, Timmy Buddy extension. Stays
with Polsia: auth, /timmy shell + routing, all server code application,
migrations, deploy, email, billing, header-branding task.

## Two queue corrections (prevents regressions)

1. "Replace download CTAs with Coming Soon" — PARTIALLY WRONG now: the Chrome
   extension EXISTS in the bundle (/downloads/timmy-buddy.zip + live preview
   page). Desktop app → Coming Soon: yes. Extension → real download: keep.
2. "Homepage Meet Timmy hero rebuild" — done by Claude (see cut line). Polsia's
   job on it = mount /hero/timmy-drift.html into the homepage hero section.

## The standing gate

Auth (Increment 1) remains the gate for everything private. Nothing in Claude's
bundle bypasses it, and the bundle deploys safely before auth work lands
(all its features are public-surface or additive).

## Evidence ledger (today)

- machine.test.js: PASS 7/7 (node, deterministic clock)
- jarvis_test.html: PASS 10/10 (headless Chromium, real bus → real DOM)
- Syntax gate: 6/6 core JS files clean
- Hero loop: rendered at 2 timeline points, seam-safe by construction
- Live site (July 12 check): /account 302 ✓, dropdown link shipped ✓,
  bundle features still 404 (awaiting the one-paste deploy)
