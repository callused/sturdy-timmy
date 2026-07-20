# Taking SturdyBuddy fully out of Polsia's hands

Your fork — **`github.com/callused/sturdy-timmy`** — is now the source of truth. It
needs nothing from `Polsia-Inc/sturdy`. This is the checklist to make the live site
run entirely from your fork, on hosting you control.

Do the layers **in order.** Layer 2 is already done in code (this repo). Layer 3 is
account work only you can do.

---

## ✅ Layer 2 — production parity (done in this repo)

`server.js` (what deploys) now serves the whole new site, not just the old one:

- Pages: `/jungle`, `/comic`, `/setup`, `/jarvis` (plus `/canopy`, `/keys`)
- APIs: gear, lore/comic, Jarvis chat + status, key detection
- Jarvis Live voice over WebSocket
- Persistence via `services/store.js` — Postgres when `DATABASE_URL` is set, memory
  otherwise, so the server boots and serves even before a database is attached
- `migrate.js` now exists (it didn't — `npm run build` would have crashed) and
  creates the `sturdy_kv` table the new features use
- `npm test` runs all five suites (128 assertions)

Nothing here needs Polsia.

---

## Layer 3 — infrastructure (your accounts)

### 1. Database — your own Postgres
- Easiest: let Render create it (the included `render.yaml` does this automatically).
- Or bring your own [Neon](https://neon.tech) free database and copy its
  `DATABASE_URL`.
- ⚠️ A brand-new database is empty. The current live DB already has the base tables
  (users, streaks, etc.). If you start fresh, you'll also need those base migrations
  — ask me and I'll generate them from the `db/` query files. `sturdy_kv` and the SMS
  tables are handled by `npm run build`.

### 2. Hosting — a host you control
**Render (easiest, matches the included blueprint):**
1. Push this repo to your fork (already done).
2. Render → **New → Blueprint** → pick `callused/sturdy-timmy`.
3. It reads `render.yaml`, provisions the web service **and** a Postgres DB, links them.
4. Add your secrets (below) in the dashboard. Deploy.

**Railway / Fly / Cloud Run:** use the included `Dockerfile` — `docker build` and go.

### 3. Secrets — in your host's dashboard, never in the repo
| Var | What it does | Required? |
|:--|:--|:--|
| `DATABASE_URL` | Postgres connection | yes (auto if Render makes the DB) |
| `SESSION_SECRET` | login session signing | yes (Render auto-generates) |
| `ANTHROPIC_API_KEY` | Timmy's text brain | for Jarvis text |
| `GEMINI_API_KEY` | Jarvis Live voice | for live voice |
| `ADMIN_EMAIL` | admin gate | recommended |
| `GOOGLE_/SPOTIFY_*` | OAuth logins | only if you use them |
| `SMS_BACKEND_URL` / `_SECRET` | drift SMS | only if you use it |

Get the AI keys the easy way: run the site and open **`/setup`**.

### 4. Domain — point sturdybuddy.com at your host
1. In your host, add the custom domain `sturdybuddy.com` (it gives you a DNS target).
2. At your **registrar**, update the DNS record to that target.
3. ⚠️ **Find your registrar first.** If Polsia registered the domain for you during
   onboarding, the registration confirmation email came from them — search your inbox.
   If the domain is *held inside* Polsia's registrar account (not just DNS-hosted
   there), you'll need to **transfer the domain out** to your own registrar account
   before you can repoint it. Check this before you start, not after — a transfer can
   take a few days.

---

## The cutover (once Layer 3 is green)

1. Deploy from your fork; confirm the new site at your host's URL.
2. Repoint `sturdybuddy.com` DNS.
3. Verify `https://sturdybuddy.com/jungle`, `/comic`, `/setup`, `/jarvis` all load.
4. Tell Polsia to stand down — stop it queueing work against `Polsia-Inc/sturdy`.
   Anything it builds there can no longer reach your site.
5. Keep `Polsia-Inc/sturdy` as read-only history if you like. You don't need it.

That's the exit. Clean.
