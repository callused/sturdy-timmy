# STURDYBUDDY — MASTER ARCHITECTURE
*Canonical engineering map · July 19, 2026 · STATUS: PROPOSED (founder locks)*
*Consolidates: Manifesto 2026-07-19, Pitch p6/p9, STACK_SYNC_LOCK, all shipped bundles.*

## 1. SURFACES (one system, five bodies)

    ┌────────────────────────────────────────────────────────────────┐
    │ PUBLIC WEB (sturdybuddy.com — Polsia hosts, Express serves)    │
    │   /            Timmy Lite + Sturdy Connect world               │
    │   /hero/…      cinematic hero loop (built)                     │
    │   /download    extension download (real) + desktop (soon)      │
    │   /blog, /demo, /share, /welcome   (live)                      │
    ├────────────────────────────────────────────────────────────────┤
    │ AUTH WALL (Polsia owns — Increment 1 gate for anything private)│
    │   /timmy       primary authenticated shell (IN BUILD @Polsia)  │
    │   /account     profile + SMS opt-in (shipped server-side)      │
    ├────────────────────────────────────────────────────────────────┤
    │ COMPANION LAYER (Claude-built, tested)                         │
    │   Timmy 2.0 brain: /js/timmy2/machine.js  (7/7 unit tests)     │
    │   World: monkey-room · boss-battle · jungle-fm                 │
    │   Connector: /js/sturdy-connect.js (bus + loader + ext bridge) │
    ├────────────────────────────────────────────────────────────────┤
    │ EXTENSION (Timmy Buddy MV3 — shipped in bundle)                │
    │   on-screen mascot everywhere · banana economy · web bridge    │
    ├────────────────────────────────────────────────────────────────┤
    │ SERVER SIDE-CHANNELS                                           │
    │   Timmy SMS drift engine (services/timmy_engine.js + Vercel)   │
    │   Anthropic via services/claude.js (fetch, no SDK dependency)  │
    └────────────────────────────────────────────────────────────────┘

## 2. EVENT CONTRACTS (the nervous system — all shipped)

**SturdyWorld bus** (page-level, sturdy-connect.js):
`focus_start {plannedSec}` · `focus_victory {minutes}` · `focus_abort` · `loaded {module}`
Derived read-only from the real timer DOM. Truth over theater: no synthetic wins.

**Timmy 2.0 telemetry** (machine.js — canonical event names):
`focus.started` · `focus.completed` · `focus.aborted` · `distraction.detected` ·
`user.returned` · `user.active` → states `idle | working | distracted | celebrating`.
Adapter maps SturdyWorld + visibility + `sturdy:recovery` into these 1:1.

**Web ↔ Extension bridge**: page posts `STURDY_FOCUS_COMPLETE {minutes}` (same-origin,
sturdybuddy.com only) → extension credits bananas (rate-limited server-of-record:
extension's own worker). One economy across surfaces.

**DOM contract for animators**: any element `[data-timmy-rig]` receives
`data-timmy-state` + `data-timmy-kind`. CSS or Lottie keys off attributes only.

## 3. MODULE REGISTRY (built · tested · waiting on deploy)

| Module | Path | Evidence |
|---|---|---|
| Deploy fix (SDK crash) | routes/timmy.js + services/claude.js | root-caused; fetch client |
| SMS drift engine | services/timmy_engine.js + migration | syntax ✓; test route /api/timmy/sms-test |
| Account phone/SMS | routes+db/account.js, account.html | diff hunks in changes.diff |
| Sturdy Connect | public/js/sturdy-connect.js | 10/10 chain checks |
| Monkey Room | public/js/monkey-room.js | headless render ✓ |
| Boss Battles | public/js/boss-battle.js | headless render ✓ |
| Jungle FM | public/js/jungle-fm.js | audio engine, syntax ✓ |
| Hero loop | public/hero/timmy-drift.html | 2-timepoint render ✓ |
| Timmy 2.0 brain | public/js/timmy2/* | 7/7 unit + 10/10 integration |
| Extension | public/extension/timmy-buddy/* (+zip) | manifest ✓, chromium render ✓ |

Everything above is in `sturdy_deploy_bundle.zip` (32 files + this doc).

## 4. DEPLOYMENT PLAN — THREE INCREMENTS (the Polsia-proofing)

Ship in order. Each increment is independently deployable, independently
verifiable, independently rollback-able. Polsia may NOT merge them into one.

**INCREMENT A — static world (zero server risk).**
Files: public/js/* (connect, monkey, boss, fm, timmy2/), public/hero/*,
public/extension/timmy-buddy/*, public/downloads/timmy-buddy.zip,
one script tag in app.html, download.html card swap.
Gate A: `/js/sturdy-connect.js` 200 · `/downloads/timmy-buddy.zip` 200 ·
homepage contains "sturdy-connect.js" · `/health` unchanged.
Rollback: delete files + revert 2 HTML edits. Cannot break the server (no server code).

**INCREMENT B — server brain (SMS engine).**
Files: server.js (+1 line), routes/timmy.js, routes/account.js, db/account.js,
services/*, migrations/1783450000000_*.js, account.html hunks.
Gate B: deploy log shows `drift scheduler started` · `/health` 200 ·
`/account` still 302 · POST /api/timmy/sms-test returns structured JSON (even
unconfigured: honest 503/error, never a crash).
Rollback: revert commit; migration is additive, safe to leave.

**INCREMENT C — face of the product.**
Mount hero loop into homepage hero section; mount `[data-timmy-rig]` element in
/timmy shell when auth lands; Lottie/Rive skin per TIMMY2_STATE_SPEC.
Gate C: hero visible on `/` · reduced-motion honored · timmy2:state flips in
DevTools during a session.
Rollback: unmount; modules keep working headless.

## 5. FAILURE PLAYBOOK — "if Polsia is tweaking or breaking"

The compromise architecture, in order of escalation:

1. **Gates catch it.** Every increment ends in curl-verifiable gates. A failed
   gate = increment rolled back same hour. No debate, evidence only (§0.2).
2. **Shrink the blast radius.** If Polsia fails Increment B twice → B is
   re-cut by Claude into single-file diffs applied one per deploy. If it fails
   Increment A (static files!) → escalate to (3).
3. **Demote, don't fight.** Polsia's irreducible job is: apply files, deploy,
   run curl. If complex edits keep mangling, Claude pre-bakes FINAL files
   (no hunks, no judgment calls — byte-exact replacements listed in a manifest)
   so Polsia's role collapses to file copying. It cannot "tweak" what it is
   forbidden to interpret.
4. **Fallback host.** If Polsia's platform itself blocks shipping, the static
   world (Increment A) runs from ANY static host (Render static site, Vercel,
   GitHub Pages) under a subdomain (world.sturdybuddy.com) while the Express
   app stays where it is — sturdy-connect.js accepts STURDY_CONNECT_BASE for
   exactly this reason. Founder flips DNS; nothing is rewritten.
5. **Claude never silently rewrites server auth/routing.** Even in fallback,
   auth and /timmy stay Polsia's (or their replacement's) — one owner per gate.

## 6. DIVISION OF LABOR (locked wording from STACK_SYNC_LOCK)

Claude = Jarvis brain + art direction + ALL pre-handoff testing.
Polsia = auth, /timmy route, server application, deploys, post-deploy gates.
ChatGPT = lore, voice lines, campaign copy (words in, machinery out).
Gemini = courier only: ferry messages verbatim, report replies, change nothing.
Founder = the only authority that locks, unlocks, or overrides.

## 7. WHAT'S INTENTIONALLY NOT BUILT YET

Billing · Founding Keeper checkout · desktop enforcement loop v2 · comics
routes (Manifesto locks scope) · painterly art skins (awaiting palette lock).
Anything an AI "finds" beyond this doc is PROPOSED until the founder says LOCKED.
