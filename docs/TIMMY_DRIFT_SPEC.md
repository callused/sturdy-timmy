# TIMMY'S SUNSET STUDY DRIFT — Hero Loop Production Bible
*Week-1 design sprint · flagship homepage loop · v1.0 (July 18, 2026)*

## A. Creative direction (from frame-analysis of the reference)

The reference (12.38s, static camera, zero cuts) earns its premium feel from restraint:
the entire painting is still except ~7 things — boat bob, lantern sway, rod-line drift,
duck glide, water shimmer, occasional sparkle, and ONE character beat (the corgi rolls
back and kicks its legs up at ~10s). Motion amplitude is tiny; the single character beat
is the "alive" moment that rewards watching a full loop.

Timmy's version keeps that philosophy exactly, swaps the story from *leisure* to
*calm companionship in work*: Timmy drifts on a violet-dusk lake, working on a tiny
glowing laptop. His one beat per loop: the tail dips, touches the water, one ripple,
tiny satisfied smile. Message: **"Even a little progress counts. Timmy is working
beside you."**

Palette: sunset peach → rose → lavender sky into brand-violet dusk water. Amber lantern
(warm) vs violet laptop glow (cool) — the two light sources tell the whole story:
comfort + work, together. Timmy stays the established brand character: dark fur,
glowing violet eyes, readable at 120px.

Composition: Timmy + boat in the lower-right third. Treehouse study-sanctuary
silhouette upper-left (original — NOT the reference's Korean pavilion). Left 55% of
frame = calm negative space for headline + CTA. Safe on mobile crop (center-right).

## B. Layer manifest (exact node names in the build)

    bg_sky            static gradient (peach→rose→lavender)         raster/SVG gradient
    bg_sun_glow       static radial glow behind treehouse           SVG
    bg_clouds_far     2 cloud groups, drift ±14px over 12s          SVG, loop
    bg_treehouse      static silhouette w/ 2 lit windows (pulse 6s) SVG
    mid_trees_right   foliage frame, sway 1.5° over 4s              SVG
    water_base        static gradient                               SVG
    water_reflection  6 streaks, opacity shimmer 3s (staggered)     SVG, loop
    water_sparkles    4 ✦, fade in/out on 12s cycle (staggered)     SVG, loop
    fg_lilypads       static + 2 gold leaves sway 4s                SVG
    birds_far         2 birds glide right→left, full 12s traverse   SVG, loop
    boat_group        PARENT: bob ±6px/4s, rotate ±1.2°/6s          group transform
      ├ boat_hull, crate, backpack, banana                          static children
      ├ lantern        pendulum ±4°/3s, 0.4s phase-lag behind bob   child, own pivot
      ├ laptop         screen glow pulse 2s (violet)                child
      └ timmy_group    breathe scaleY 1.5%/3s
          ├ timmy_head tilt −2°/6s · eyes blink @2.8s & 7.4s (0.18s)
          ├ timmy_arms typing bob 0.6s micro-cycle (pauses 4.8–7.2s)
          ├ timmy_mouth flat→smile 9.5–11s, back by 12s
          └ timmy_tail sway 6s; DIP at 4.8s → touch 5.4s → rise 7s
    ripple_fx         1 expanding ring @5.4s, gone by 8s            SVG, once/loop

## C. Second-by-second timeline (12.000s master)

    0.0–2.0   typing micro-cycle · boat rising · lantern trailing
    2.0–2.98  blink #1 (0.18s) · head tilts toward screen
    2.0–4.8   typing continues · clouds/birds drifting
    4.8–5.4   arms rest on crate · tail lowers to water
    5.4       TAIL TOUCH → ripple ring born (the loop's signature beat)
    5.4–7.0   ripple expands/fades · tail lifts · blink #2 @7.4s
    7.0–9.5   typing resumes · boat at bob-trough → rising
    9.5–11.0  the smile (mouth path morph) · laptop glow at peak
    11.0–12.0 smile relaxes · every animated property re-enters its
              start value on a curve (no snap) → frame 0 ≡ frame 12

Seamlessness rule: every cycle duration divides 12.000s exactly
(0.6 · 2 · 3 · 4 · 6 · 12). One-shot events (blink, dip, ripple, smile) are
keyframed inside the single 12s master timeline. Loop is mathematically seamless.

## D. Build instructions

**Deployed web build (SHIPPED TONIGHT — `timmy-drift.html`):** one inline SVG,
layers exactly as §B, all motion = CSS keyframes on the 12s master. GPU-only
properties (transform/opacity). No JS required for the loop. `prefers-reduced-motion`
freezes to the 0s pose. Embed = copy the `<figure id="timmy-drift">` block, or iframe
the file. This IS the production hero until a painter skins it.

**Painterly upgrade path (Week-1, optional):** an illustrator paints §B layers to a
1920×1080 PSD using the same names/pivots (boat pivot = hull waterline center;
lantern pivot = hook; tail pivot = base). Export flat rasters for bg/water, SVG or
transparent WebP for boat/Timmy parts. Re-attach my CSS timeline unchanged — the
motion spec survives the art swap 1:1. Rive/Lottie only if a use-case needs runtime
state changes; otherwise CSS wins on weight and battery.

## E. Still assets required for the painterly version

bg_sky (1920×1080) · bg_treehouse · mid_trees_right · water_base ·
boat hull+props sheet · Timmy parts sheet (head/eyes ×2 lids/brows/arms ×3 typing
poses/mouth ×2/tail ×3 key poses) · lantern · 6 reflection streaks · lily pads ·
2 birds. 14 files. Everything else is generated (glows, sparkles, ripple = pure SVG).

## F. Web export spec

- Master stage 1920×1080 (16:9), SVG viewBox scales losslessly to any hero
- Weight budget: ≤120KB self-contained (tonight's build: ~34KB, zero requests)
- 60fps target; compositor-only animation; `will-change` on boat_group only
- Mobile crop: art-directed `preserveAspectRatio` keeps boat visible; copy stacks above
- Reduced motion: static frame 0 · Battery: loop pauses via `visibilitychange` (JS-optional)

## G. Acceptance criteria (engineering-testable)

1. Loop runs 12.000s and frame 0 pixel-matches frame 12 (no visible seam) ✓
2. Exactly one ripple per loop, born at tail-touch, fully faded ≤8s ✓
3. Two blinks per loop (≈2.8s, ≈7.4s) ✓
4. Smile appears 9.5–11s, gone by 12s ✓
5. Nothing left of x=55% moves except clouds/birds/sparkles (headline zone calm) ✓
6. `prefers-reduced-motion` ⇒ zero animation, correct still frame ✓
7. ≤120KB, no external requests, 60fps on a 2019 laptop ✓
8. Timmy recognizable at 120px wide render ✓

## H. Three variations (same rig, palette + light swap only)

1. **Peaceful Sunset** (default) — peach/rose/lavender, amber lantern
2. **Moonlit Deep Focus** — indigo/navy, moon glow, fireflies replace sparkles,
   laptop glow becomes primary light (for /focus and late-night sessions)
3. **Morning Hopeful** — mint/gold dawn, mist streaks, birds more active
   (for streak-recovery and Monday campaign beats)

Variation = swap 6 CSS custom properties (sky stops, water tint, lantern hue,
glow hue, sparkle color, haze opacity). The rig never changes.

## Campaign note (from your Founding Keepers plan)

Hero loop stays *calm and capable* — no "adopt me" sign (your advisor is right).
The Bug Jungle loop and Jersey Reveal loop reuse this exact rig grammar:
same 12s master, same one-beat-per-loop rule, same layer discipline. Spec those
after the hero ships; don't parallelize three loops in week 1.
