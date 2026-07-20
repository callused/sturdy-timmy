# TIMMY 2.0 — Reactive State Spec (Fable-Max format) · STATUS: PROPOSED
*Matches Manifesto 2026-07-19 §3 (15-second demo) and Pitch p6 state contract / p9 design rule.*
*Same rig grammar as TIMMY_DRIFT_SPEC.md — an illustrator can skin all of this without touching timing.*

## 0. The rig (shared across every state)

One Timmy rig, one desk scene, states are DELTAS on it — never separate artworks:

    timmy_root
      ├ chair, desk, laptop (screen = glow layer), mug
      ├ timmy_body        (breathe: scaleY 1.5% @3s, always on)
      ├ timmy_tail        (sway 6s, always on)
      ├ timmy_head        (tilt/turn per state)
      │   ├ ears ×2, brows ×2 (the emotion carriers — rotate/translate only)
      │   ├ eyes (iris + glow) + lids (blink track 12s: 2 blinks)
      │   └ mouth_flat / mouth_smile / mouth_small_o (opacity swaps)
      ├ arm_L / arm_R     (typing cycle / rest / raised per state)
      └ fx layer          (zzz, ?, ✓, confetti-lite, headphones prop)

Anchor rules: head pivots at neck (not center), brows pivot at inner edge,
arms at shoulder, tail at base. All motion transform/opacity only (GPU-safe).

Global rule (Pitch p9): **state ENTRY is instant** — the transition bridge plays
immediately on the event, never queued behind the current loop finishing.

## 1. WORKING (canon: "Productive Timmy works, smiles, builds momentum")

- **Loop:** 4.000s seamless (divisors: typing 0.6s ×, nod cycle 4s).
- **Action:** typing micro-cycle (alternating 6° arm rotations, 0.6s); every loop
  a small satisfied nod (head −3° dip at 2.0s, back by 2.6s, easeInOut);
  laptop glow pulse 2s; mouth_flat with smile flicker every 3rd loop (12s track).
- **Easing:** typing linear; nod cubic-bezier(.4,0,.2,1); breathe easeInOut.
- **Enter bridge (from any):** 400ms — head turns to screen, arms drop to keys,
  cubic-bezier(.34,1.2,.64,1) (tiny overshoot = eagerness).
- **Feel check:** momentum, not frenzy. If it reads "busy," halve arm amplitude.

## 2. DISTRACTED / CONCERNED (canon: "pauses, looks concerned, asks if it belongs")

Manifesto §3 beats exactly: stop typing → look at USER → mild concern → hold.

- **Structure:** 900ms one-shot settle → 3.000s holdable loop (loops until resolved).
- **Settle (0–0.9s):** arms freeze mid-key (0–150ms) → head turns from screen
  toward camera 22° (150–500ms, cubic-bezier(.4,0,.2,1)) → brows: inner ends
  rise 3px + 8° (500–700ms) → ears drop 4° → mouth_small_o (700ms).
- **Hold loop (3s):** breathe continues; brows micro-tremble ±0.5px @1.5s;
  one slow blink per loop; head micro-tilt 2° at 1.8s ("...well?").
- **NO shame cues:** no head-shake, no finger-wag, no red. Concern ≠ judgment
  (Manifesto §1.3: challenged without being shamed).
- **fx:** soft "?" fades in above head at 1.2s, opacity .6, floats 4px.
- **Enter bridge:** the settle IS the bridge — fires ≤150ms after
  `distraction.detected` (p9: instant reaction). Interrupts anything, even celebration.

## 3. CELEBRATION (canon: "relaxes, celebrates the comeback, then disappears→returns")

Premium = restrained. Chosen move: **headphones ON** (his "back to deep work"
ritual — beats a fist pump because it points forward to more work, not applause).

- **Structure:** 2.800s ONE-SHOT, then auto-return (never loops — scarcity of joy).
- **Timeline:** 0–400ms exhale (shoulders drop 3px, brows reset, easeOut) →
  400–900ms small nod + full smile → 900–1900ms reaches to desk, lifts
  headphones prop, places on head (arc path, cubic-bezier(.34,1.56,.64,1)
  single gentle overshoot) → 1900–2400ms two tiny head-bob beats (music) →
  2400–2800ms turns back to screen, arms to keys — LANDS EXACTLY on WORKING
  loop frame 0 (headphones stay on for the rest of the session = visible
  earned reward, removed on session end).
- **fx:** 3 sparkle glints (never confetti storms), +1 ✓ chip rises and fades.
- **Variant (session complete, not mid-session recovery):** same skeleton but
  ends in relaxed lean-back instead of return-to-keys, then hands off to IDLE.

## 4. Transition matrix (engineering contract)

    from\to      WORKING        DISTRACTED       CELEBRATING      IDLE
    WORKING      —              settle 0.9s ⚡    (via events)     sleepy 1.2s
    DISTRACTED   bridge 0.4s    —                exhale-first ✓   sleepy 1.2s
    CELEBRATING  auto @2.8s     ⚡ interrupt ok   —                auto (variant)
    IDLE         wake 0.5s      settle 0.9s ⚡    —                —

⚡ = instant-priority (≤150ms to first visible change). Min dwell 1200ms on
WORKING/IDLE exits to prevent flapping — EXCEPT entering DISTRACTED (always instant).
Reduced motion: states swap as 200ms cross-fades between static poses; fx off.

## 5. Asset/production notes

Web v1 ships as CSS-state classes on the existing SVG rig (`data-timmy-state`
attribute drives everything — see machine + adapter). Lottie/Rive upgrade path:
export each state loop + each bridge as separate compositions named
`timmy2_{state}` / `timmy2_{from}__{to}`; the machine's onStateChange hook
plays them 1:1 — no machine changes needed. Palette: current shipped Timmy is
night-violet; Manifesto side-materials mention warm brown/cream + hoodie —
OPEN FOUNDER DECISION, flagged, rig is palette-agnostic either way.
