# Working on SturdyBuddy

## Get running

```bash
node dev-server.js     # http://localhost:3000 — no install, no database
npm test               # Timmy 2.0 state machine tests
```

## Where things live

| I want to change... | Go to |
|:--|:--|
| The focus app UI | `public/app.html` (single file, inline JS) |
| Timmy's on-screen behaviour / states | `public/js/timmy2/` |
| The monkey presence strip | `public/js/monkey-room.js` |
| Boss fights | `public/js/boss-battle.js` |
| The music engine | `public/js/jungle-fm.js` |
| The hero animation | `public/hero/timmy-drift.html` |
| The Chrome extension | `public/extension/timmy-buddy/` |
| Timmy's AI voice | `services/claude.js`, `services/timmy_engine.js` |
| Production API | `routes/`, `db/` |

## The one rule that matters

**A feature is not done because a file was saved or a screen renders.**

Done means: a real user can complete the whole flow, state survives a restart,
failure states are visible and understandable, and there's evidence — a test, a
curl result, or a screenshot.

If a number is displayed, it must be real. If AI isn't configured, say so rather
than faking a response. No phantom successes.

## Adding to the living world

Every world module is standalone and self-guarding:

```js
(function () {
  if (window.__myModuleLoaded) return;
  window.__myModuleLoaded = true;
  // ...
})();
```

Register it in `public/js/sturdy-connect.js` and react to bus events:

```js
SturdyWorld.on('focus_victory', (d) => { /* d.minutes */ });
SturdyWorld.on('focus_start',   (d) => { /* d.plannedSec */ });
SturdyWorld.on('focus_abort',   ()  => { /* no shame */ });
```

Never invent an event. Every one derives from the real session timer.

## Style

- Vanilla JS, no build step, no framework in `public/js/` — it must run from a plain file.
- Animate `transform` and `opacity` only (GPU-safe).
- Always honour `prefers-reduced-motion`.
- Keep modules under ~300 lines. If it grows past that, split it.

## Commits

Present tense, one concern per commit:

```
feat: add streak recovery animation
fix: monkey room hides when presence endpoint fails
chore: drop unused blog asset
```
