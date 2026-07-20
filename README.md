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
| **`/jungle`** | **The Canopy** — the homepage: parallax jungle, lore, gear vitrine, the family, paths |
| **`/comic`** | **The Origin flipbook** — 4 comic pages, turn with ← → arrow keys |
| **`/setup`** | **Give Timmy a brain** — dead-simple key setup, any provider auto-detected |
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

### Two brains, one set of tools

Timmy runs in either mode. **The tools are the asset — the model is a swappable service.**
Both paths call the same nine skills against the same real data store.

| | **Standard** *(default)* | **Live** *(toggle in the UI)* |
|:--|:--|:--|
| Brain | Claude Haiku 4.5 · Sonnet 5 | Gemini 2.5 Flash native audio |
| Ears | Browser `SpeechRecognition` | Raw PCM streamed to the model |
| Mouth | Browser `SpeechSynthesis` | Native model audio, real voice |
| Transport | HTTP + SSE tokens | WebSocket, full duplex, barge-in |
| Turn-taking | Push to talk | Continuous — just talk |
| Needs | `ANTHROPIC_API_KEY` | `GEMINI_API_KEY` + Node 22+ |

Neither is a rewrite of the other. `services/jarvis-skills.js` is shared verbatim;
`gemini-live.js` converts the tool schemas on the way out. Turn either off and the
other still works.

**In Live mode the avatar's glow is driven by Timmy's real output waveform** through an
`AnalyserNode` — not by word-boundary estimates. That's the honest version of the light.

### Live audio: the three numbers that break silently

```
input   raw 16-bit PCM · 16 kHz · little-endian
output  raw 16-bit PCM · 24 kHz · little-endian     ← 16-BIT at 24 kHz, not "24-bit"
model   gemini-2.5-flash-native-audio-preview-12-2025   ← not plain "gemini-2.5-flash"
```

Get any of these wrong and you get noise or silence — **no exception, no error log**.
`services/jarvis-live.test.js` asserts all three, plus clamping, endianness, the
resampling ratio, and the schema conversion.

**`MediaRecorder` cannot capture this.** It emits compressed WebM/Opus, not raw PCM.
Capture goes through an `AudioWorklet`, downsampled and converted to `Int16` by hand.

**No SDK, no `ws`.** Node 22+ ships a WebSocket *client*; the server side is ~120 lines
of RFC 6455 in `services/ws-server.js`. That is deliberate: an unlisted dependency
(`@anthropic-ai/sdk`) is what crashed this server at boot and pinned production to a
three-week-old build. `dev-server.js` stays dependency-free.

Browser limits in Standard mode, handled rather than ignored: Chrome cuts utterances at
~15 s (speech is chunked and queued), recognition needs a network round trip, Firefox has
it off by default (feature-detected, falls back to text), and voices differ per OS.

---

## 🌿 The Canopy — lore, gear, and honest scarcity

`/jungle` replaces the SaaS-template homepage with a place. The colour story carries the
story: **amber pulls you down, green is home.**

**The lore** (`services/lore.js`) — six chapters with panel scripts an illustrator can
work from. The thesis the whole product rests on:

> The Canopy was never lost to an enemy. It was lost one glance at a time.
> And it is not retaken by a hero who never looked down. It is retaken by whoever climbs back.

**The gear** (`services/gear.js`) — eight items across five rarities. Two rules:

1. **Gear is earned, never bought.** Money buys compute and features. It has never bought
   a collectible here. That's the only thing keeping a hundred-day mantle worth wearing.
2. **A claim count is a fact.** `claimed` is the length of the real ledger. Zero renders
   as zero. Editions genuinely close — the 501st claim is refused, with a reason.

| Tier | Price | Gear ceiling | Jarvis |
|:--|:--|:--|:--|
| **Wanderer** | Free | Uncommon | Text |
| **Keeper** | $9/mo | Legendary | Live voice · 300 min/mo |
| **First Generation** | $9/mo + $40 once | First Gen | Live voice · 500 min/mo · capped at 500 |

The **credit meter** is the business model made visible: a subscription funds Jarvis
compute, and the user watches the minutes they actually own. `credits()` never returns a
negative balance or a flattering percentage.

```bash
node services/gear.test.js     # 40 assertions on scarcity, gates and honest counts
```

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

## 🤖 Give Timmy a brain and a voice

**Easiest way — open `/setup`.** Paste any key; Timmy recognizes the provider on his own
(Anthropic `sk-ant-…` or Gemini `AIzaSy…`), tells you what it unlocks, and writes it to a
gitignored `.env` for you. There's a "get your key for dummies" walkthrough with the exact
clicks for each provider. A dropdown lets you force the provider if you'd rather.

By hand instead:

```bash
copy .env.example .env                  # then paste your key(s) in
# ANTHROPIC_API_KEY=sk-ant-...          # reasoning + tools (text)
# GEMINI_API_KEY=AIzaSy...              # full-duplex native voice (Live)
node dev-server.js
```

Both are optional and independent. Without them Timmy still answers — and says plainly
that his brain isn't plugged in, with a link to `/setup`. **He never fakes AI, and never
fakes a number.** The key-shape guard catches a temporary Google token (`AQ.` / `ya29.`)
*before* it wastes an hour by silently expiring.

> **Security:** the `/setup` save endpoint is **localhost-only** — a deployed server
> refuses it, so a random visitor can never make your server write a secret. Keys are
> masked in logs (`sk-a…CRET`), never echoed.

---

## 🧩 Install the Chrome extension

1. Unzip `public/downloads/timmy-buddy.zip`
2. Go to `chrome://extensions` → enable **Developer mode**
3. **Load unpacked** → pick the unzipped folder

---

## 🚀 Two servers, one repo — same site on both

| File | Purpose | Requires |
|:--|:--|:--|
| **`dev-server.js`** | Local testing & demos | Nothing. Just Node 18+ (22+ for Live voice). |
| **`server.js`** | Production deployment | `npm install`, `DATABASE_URL`, `SESSION_SECRET` |

**Both serve the identical site** — jungle, comic, setup, Jarvis, gear. The production
server reuses the same tested services (`services/*.js`) through thin Express routers
(`routes/gear.js`, `routes/lore.js`, `routes/jarvis_web.js`) and persists via
`services/store.js` — Postgres when `DATABASE_URL` is set, in-memory otherwise, so it
boots and serves even before a database is attached.

Optional production env: `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `SMS_BACKEND_URL`,
`SMS_BACKEND_SECRET`, `TIMMY_DRIFT_HOURS`.

## 🌍 Deploy it yourself — off any third-party platform

The repo is one-click deployable to hosting **you** control. See **[DEPLOY.md](DEPLOY.md)**.

- **`render.yaml`** — Render Blueprint: provisions the web service + Postgres and links them
- **`Dockerfile`** — universal (Railway, Fly, Cloud Run, your own box)
- **`migrate.js`** — the build step; runs migrations and ensures the `sturdy_kv` table
- Keys are set as env vars in your host dashboard; `/setup` shows the manual path in production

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
| ✅ **Shipped** | Gemini Live full-duplex voice, sharing the same tools | `services/gemini-live.js` |
| 🟡 **Local only** | Everything above runs on `dev-server.js`; production deploy pending | — |
| 🟡 **Untested live** | Live voice needs a `GEMINI_API_KEY` to prove end-to-end | — |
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
