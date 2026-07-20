# 🦍 SturdyBuddy

**Interrupt the impulse before it becomes regret.**

SturdyBuddy is a local-first digital discipline system. **Timmy** is the accountable
companion who remembers what you committed to, notices when you drift, creates a
deliberate pause, and helps you recover before one impulse steals the next hour.

Not a blocker. Not a timer. A recovery layer.

---

## Run it in 10 seconds

**Windows:** double-click `START_STURDY.bat`

**Anything else:**
```bash
node dev-server.js
```

Then open **http://localhost:3000**

No `npm install`. No database. No API keys required. The dev server uses Node
built-ins only and persists to `.sturdy-local/data.json`, so your test data
survives restarts.

| URL | What it is |
|---|---|
| `/` | Timmy Lite — the focus app (the living world runs here) |
| `/hero` | "Timmy's Sunset Study Drift" — the 12-second cinematic hero loop |
| `/download` | Download page + the Timmy Buddy Chrome extension |
| `/account` | Profile, country, socials, Timmy SMS opt-in |
| `/demo` | The 15-second product demo |
| `/health` | `{"status":"healthy"}` |

### Optional: give Timmy a real brain
```bash
set ANTHROPIC_API_KEY=sk-ant-...      # Windows
export ANTHROPIC_API_KEY=sk-ant-...   # macOS/Linux
```
Without a key, `/api/timmy/checkin` returns honest fallback lines and flags
`ai: false` — it never fakes AI (Manifesto §0.2, no phantom success).

---

## What's inside

**The living world** — one script tag (`/js/sturdy-connect.js`) loads and wires
everything below through the `SturdyWorld` event bus. Every event derives from the
*real* session timer; nothing fires unless the user actually did it.

- **Monkey Room** (`public/js/monkey-room.js`) — a live presence strip: one mini-Timmy
  per real active user, each looping its own idle life. Real heartbeat counts only.
- **Boss Battles** (`public/js/boss-battle.js`) — every focus session becomes a fight
  with a distraction demon whose **HP bar *is* the timer**. Five-boss rotating roster.
- **Jungle FM** (`public/js/jungle-fm.js`) — generative lo-fi focus radio synthesized
  live in WebAudio. No audio files, no streams, works offline.
- **Timmy 2.0** (`public/js/timmy2/`) — the reactive state machine:
  `idle · working · distracted · celebrating`, driven by telemetry, with a React
  hook and a vanilla adapter. **Unit-tested** (see below).
- **Hero loop** (`public/hero/timmy-drift.html`) — 12-second seamless ambient scene,
  pure SVG + CSS, ~34 KB, honors `prefers-reduced-motion`.
- **Timmy Buddy extension** (`public/extension/timmy-buddy/`) — an MV3 Chrome
  extension where Timmy lives on every page, tracks drift, and pays bananas for real
  focus. All data stays in `chrome.storage.local`.

**Server side** — `services/timmy_engine.js` (SMS drift check-ins),
`services/claude.js` (dependency-free Anthropic client, `claude-3-5-haiku-20241022`).

**Docs** — `docs/ARCHITECTURE.md`, `docs/TIMMY2_STATE_SPEC.md`,
`docs/TIMMY_DRIFT_SPEC.md`, `docs/LIVING_MANIFESTO_2026-07-19.md`.

---

## Tests

```bash
node public/js/timmy2/machine.test.js
```
7 test groups covering the canonical 15-second demo path, instant distraction
priority, celebration timer cleanup, no out-of-session nagging, honest aborts,
idle detection, and event guards.

---

## Install the Chrome extension

1. Unzip `public/downloads/timmy-buddy.zip`
2. `chrome://extensions` → enable **Developer mode**
3. **Load unpacked** → select the unzipped folder

---

## Two servers, one repo

| File | Use |
|---|---|
| `dev-server.js` | **Local testing.** Zero dependencies, JSON storage, no database. |
| `server.js` | **Production.** Express + PostgreSQL + sessions + auth + email. |

Production needs `npm install` and these env vars: `DATABASE_URL`, `SESSION_SECRET`,
`ANTHROPIC_API_KEY`, and optionally `SMS_BACKEND_URL` / `SMS_BACKEND_SECRET`.

---

## Principles (non-negotiable)

1. **Truth over theater.** No fake counts, no fake AI, no phantom "shipped."
2. **Protection, not punishment.** Overrides are logged, never shamed.
3. **Recovery is the product.** Coming back counts more than never leaving.
4. **Local before cloud.** Behavioral data stays on the device by default.
5. **Done means a real user completed the real flow** — not that a file was saved.

---

*Built by Philippe Tapsoba. Timmy remembers who showed up.*
