<div align="center">

# 🦍 SturdyBuddy

### *Interrupt the impulse before it becomes regret.*

**Timmy** is an accountability companion who remembers what you committed to,
notices when you drift, creates a deliberate pause, and helps you recover
before one impulse steals the next hour.

Not a blocker. Not another timer. **A recovery layer.**

`Discipline. System. Freedom.`

</div>

---

## ⚡ Run it in 10 seconds

**Windows** → double-click **`START_STURDY.bat`**

**Anything else:**
```bash
node dev-server.js
```

Open **http://localhost:3000** — that's it.

> No `npm install`. No database. No API keys. The dev server uses **only Node built-ins**
> and saves state to `.sturdy-local/data.json`, so your test data survives restarts.

| Route | What you'll see |
|:--|:--|
| **`/`** | Timmy Lite — the focus app, with the whole living world running |
| **`/jarvis`** | **Talk to Timmy.** Voice + text, four skill lanes, the gorilla lights up |
| **`/hero`** | *Timmy's Sunset Study Drift* — the 12-second cinematic hero loop |
| **`/download`** | Download page + the Timmy Buddy Chrome extension |
| **`/account`** | Profile, country, socials, Timmy SMS opt-in |
| **`/demo`** | The 15-second product demo |
| **`/health`** | `{"status":"healthy"}` |

---

## 🗣 Jarvis — talk to Timmy

Open **`/jarvis`**. Hold the mic (or the spacebar) and speak. Timmy listens, thinks,
answers out loud, and the gorilla lights up the whole time.

**Four state, four looks — and each one is driven by real signal:**

| State | The light | What drives it |
|:--|:--|:--|
| `idle` | Slow violet breath | — |
| `listening` | Cyan ring + live amplitude arc | **Your actual mic RMS** via a WebAudio AnalyserNode |
| `thinking` | Rotating scan arc | Waiting on the model — honestly labelled, not fake audio |
| `speaking` | White-hot eyes, blooming ring | **Real word-boundary events** from the speech engine |

Nothing on that avatar is a decorative sine wave. If there's no signal, the ring stays flat.

**Timmy has tools, so he can act — not just describe acting:**

| Lane | He can actually |
|:--|:--|
| 🎯 **Discipline** | Read your streak and today's goal, set a goal, **start the timer on screen** |
| 📊 **Analytics** | Count real events by type over a window, report users / waitlist / who's live now |
| 📚 **Tutoring** | Explain, then save the note so it survives a restart, and recall it later |
| 🎬 **Marketing** | Draft hooks and scripts, file them by lane, pull them back up |
| 🧠 **Memory** | Remember durable facts about you so he stops asking the same question twice |

Every tool reads or writes the real store. If the data isn't there, Timmy says so —
he is explicitly instructed never to invent a number.

```bash
node services/jarvis-skills.test.js     # 23 assertions proving exactly that
```

### The conversation stack — four replaceable layers

A voice agent is four jobs, not one. Fusing them locks you to a single vendor.

| Layer | Today | Next | Why this way |
|:--|:--|:--|:--|
| **Brain** | Claude Haiku 4.5 · Sonnet 5 for depth | — | Tool-calling depth is the product. Timmy's voice already lives here. |
| **Ears** | Browser `SpeechRecognition` | Dedicated STT | No key, no cost, full Chrome/Edge support |
| **Mouth** | Browser `SpeechSynthesis` | Real voice model | Swap when *sounding* like Timmy beats the bill |
| **Transport** | HTTP + SSE token streaming | WebRTC realtime | Only when measured latency proves it — not before |

Speech-to-speech models optimize for **latency**. Giving Timmy a task is a **reasoning
and tool-use** problem first. Keeping the brain separate from the voice costs nothing
now and means either can be replaced without the agent losing its mind.

Known browser limits, handled rather than ignored: Chrome cuts utterances at ~15 s
(speech is chunked and queued), recognition needs a network round trip, Firefox has it
off by default (feature-detected, falls back to text), and voices differ per OS (best
available English voice is picked at runtime).

---

## 🌍 The Living World

One script tag — `/js/sturdy-connect.js` — loads and wires everything below through the
`SturdyWorld` event bus. **Every event derives from the real session timer.** Nothing fires
unless the user actually did it.

| Module | What it does |
|:--|:--|
| 🐒 **Monkey Room**<br>`public/js/monkey-room.js` | A live presence strip along the bottom — **one mini-Timmy per real active user**, each looping its own idle life. Real heartbeats only; if the room's empty, it says so. |
| ⚔️ **Boss Battles**<br>`public/js/boss-battle.js` | Every focus session becomes a fight with a distraction demon whose **HP bar *is* your timer** — it literally cannot fake progress. Five-boss rotating roster. |
| 📻 **Jungle FM**<br>`public/js/jungle-fm.js` | Generative lo-fi focus radio **synthesized live in WebAudio** — rain, vinyl crackle, jazz pads, swung keys, 72 BPM boom-bap. No audio files. Works offline. |
| 🧠 **Timmy 2.0**<br>`public/js/timmy2/` | The reactive state machine: `idle · working · distracted · celebrating`, driven by telemetry. Framework-agnostic core + React hook + vanilla adapter. **Unit-tested.** |
| 🌅 **Hero loop**<br>`public/hero/timmy-drift.html` | A 12-second seamless ambient scene — pure SVG + CSS, ~34 KB, honors `prefers-reduced-motion`. |
| 🧩 **Timmy Buddy**<br>`public/extension/timmy-buddy/` | MV3 Chrome extension: Timmy lives on **every** page, tracks drift, pays 🍌 for real focus. All data stays in `chrome.storage.local`. |

---

## 🧪 Tests

```bash
npm test        # or: node public/js/timmy2/machine.test.js
```

Seven groups covering the canonical 15-second demo path, instant distraction priority,
celebration timer cleanup, no out-of-session nagging, honest aborts, idle detection,
and event guards.

---

## 🗂 Project structure

```
sturdybuddy/
├─ START_STURDY.bat        ← double-click this
├─ dev-server.js           ← local server: zero dependencies, no database
├─ server.js               ← production server: Express + PostgreSQL
│
├─ public/                 ← everything the browser sees
│  ├─ app.html                Timmy Lite (the focus app)
│  ├─ account.html            profile + SMS opt-in
│  ├─ download.html           downloads + extension
│  ├─ hero/                   cinematic hero loop
│  ├─ js/
│  │  ├─ sturdy-connect.js    ← THE CONNECTOR: one tag loads the whole world
│  │  ├─ monkey-room.js       live presence strip
│  │  ├─ boss-battle.js       focus-session boss fights
│  │  ├─ jungle-fm.js         generative lo-fi radio
│  │  └─ timmy2/              Timmy 2.0 state machine (+ tests, React hook, adapter)
│  ├─ extension/              Chrome extension (installable)
│  ├─ blog/                   SEO articles
│  └─ downloads/              packaged extension .zip
│
├─ routes/                 ← Express API routes (production)
├─ db/                     ← PostgreSQL query layer (production)
├─ services/
│  ├─ claude.js               Anthropic client, zero dependencies
│  └─ timmy_engine.js         SMS drift check-in engine
├─ migrations/             ← additive schema migrations
└─ extension-src/          ← earlier awareness-extension source
```

---

## 🤖 Give Timmy a real brain (optional)

```bash
set ANTHROPIC_API_KEY=sk-ant-...        # Windows
export ANTHROPIC_API_KEY=sk-ant-...     # macOS/Linux
```

Without a key, `/api/timmy/checkin` returns honest fallback lines and reports `ai: false`.
**It never fakes AI.**

---

## 🧩 Install the Chrome extension

1. Unzip `public/downloads/timmy-buddy.zip`
2. Go to `chrome://extensions` → enable **Developer mode**
3. **Load unpacked** → pick the unzipped folder

---

## 🚀 Two servers, one repo

| File | Purpose | Requires |
|:--|:--|:--|
| **`dev-server.js`** | Local testing & demos | Nothing. Just Node 18+. |
| **`server.js`** | Production deployment | `npm install`, `DATABASE_URL`, `SESSION_SECRET` |

Optional production env: `ANTHROPIC_API_KEY`, `SMS_BACKEND_URL`, `SMS_BACKEND_SECRET`,
`TIMMY_DRIFT_HOURS`.

---

## 🧭 Status — what is real

No phantom success. This table is the honest state of the build.

| | Feature | Where |
|:--|:--|:--|
| ✅ **Shipped** | Jarvis voice + text agent, 9 tools, 4 lanes | `/jarvis` |
| ✅ **Shipped** | Reactive Timmy avatar, 4 states, real-signal glow | `public/js/timmy-avatar.js` |
| ✅ **Shipped** | Timmy 2.0 state machine (7 test groups) | `public/js/timmy2/` |
| ✅ **Shipped** | Monkey Room · Boss Battles · Jungle FM · hero loop | `public/js/`, `public/hero/` |
| ✅ **Shipped** | Timmy Buddy Chrome extension (MV3) | `public/extension/timmy-buddy/` |
| ✅ **Shipped** | SMS drift check-in engine | `services/timmy_engine.js` |
| 🟡 **Local only** | Everything above runs on `dev-server.js`; production deploy pending | — |
| ⬜ **Next** | Real voice model, so Timmy sounds like Timmy | Phase 2 |
| ⬜ **Next** | Desktop shell — tray, global hotkey, always-on-top | Phase 3 |
| ⬜ **Next** | Proactive: Timmy speaks first when a promise breaks | Phase 4 |

---

## 📐 Principles (non-negotiable)

1. **Truth over theater.** No fake counts, no fake AI, no phantom "shipped."
2. **Protection, not punishment.** Overrides are logged, never shamed.
3. **Recovery is the product.** Coming back counts more than never leaving.
4. **Local before cloud.** Behavioral data stays on the device by default.
5. **Done means a real user completed the real flow** — not that a file was saved.

---

<div align="center">

**Built by Philippe Tapsoba**

*Timmy remembers who showed up.*

</div>
