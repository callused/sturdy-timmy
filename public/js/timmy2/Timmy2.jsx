'use client';
// ─────────────────────────────────────────────────────────────
// <Timmy2 /> — the companion component for the /timmy route.
// Renders the rig container; every visual state change is a
// data-attribute flip (CSS transitions per TIMMY2_STATE_SPEC)
// plus an optional imperative hook for Lottie/Rive players.
//
// Usage in Next.js:
//   const bus = useMemo(() => window.SturdyWorld ?? myTelemetryBus, []);
//   <Timmy2 bus={bus} renderState={(state) => <TimmyRig state={state}/>} />
//
// Lottie upgrade path (no machine changes):
//   <Timmy2 bus={bus} onStateChange={(next, prev) => {
//     lottieRefs[prev]?.stop(); lottieRefs[next]?.play();   // comps named timmy2_{state}
//   }} />
// ─────────────────────────────────────────────────────────────
import React from 'react';
import { useTimmyMachine } from './useTimmyMachine.js';

const DEFAULT_LABELS = {
  idle: 'Timmy is resting. Start a session and he starts too.',
  working: 'Timmy is working beside you.',
  distracted: 'Timmy paused — does this belong to your goal?',
  celebrating: 'Recovered. Timmy saw it.'
};

export default function Timmy2({ bus, onStateChange, renderState, idleTimeoutMs, className }) {
  const { state, meta, send } = useTimmyMachine({ bus, onStateChange, idleTimeoutMs });

  return (
    <div
      className={className || 'timmy2'}
      data-timmy-state={state}                 /* ← CSS keys every loop/bridge off this */
      data-timmy-kind={meta.kind || ''}        /* recovery vs session_complete celebration */
      role="img"
      aria-live="polite"
      aria-label={DEFAULT_LABELS[state]}
    >
      {renderState ? renderState(state, meta, send) : (
        /* Fallback dev rig — replace with the SVG/Lottie rig from the spec */
        <div className="timmy2-placeholder">
          <span className="timmy2-face">
            {state === 'working' && '🦍💻'}
            {state === 'distracted' && '🦍❓'}
            {state === 'celebrating' && '🦍🎧✨'}
            {state === 'idle' && '🦍💤'}
          </span>
          <span className="timmy2-caption">{DEFAULT_LABELS[state]}</span>
        </div>
      )}
    </div>
  );
}

/* Manifesto §3 demo wiring (public homepage, simulated telemetry):
   send('focus.started') → after 6s send('distraction.detected',{reason:'video'})
   → on "No, take me back" click send('user.returned') → machine handles the rest. */
