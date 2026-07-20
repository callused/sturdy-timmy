'use client';
// ─────────────────────────────────────────────────────────────
// useTimmyMachine — React/Next.js hook around the tested core.
// The hook owns ONE machine instance, subscribes to your telemetry
// bus, and re-renders only on state changes. Animations are driven
// declaratively via data-timmy-state (CSS) and imperatively via
// onStateChange (Lottie/Rive), with zero page refreshes.
//
// Bus contract (anything with .on/.off works — SturdyWorld,
// mitt, EventEmitter, a WebSocket wrapper):
//   bus.on('focus.started' | 'focus.completed' | 'focus.aborted' |
//          'distraction.detected' | 'user.returned' | 'user.active', handler)
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState, useCallback } from 'react';
import { createTimmyMachine, STATES } from './machine.js';

const TELEMETRY_EVENTS = [
  'focus.started', 'focus.completed', 'focus.aborted',
  'distraction.detected', 'user.returned', 'user.active'
];

export function useTimmyMachine({ bus, onStateChange, idleTimeoutMs } = {}) {
  const machineRef = useRef(null);
  if (!machineRef.current) {
    machineRef.current = createTimmyMachine({ idleTimeoutMs });
  }
  const machine = machineRef.current;

  const [state, setState] = useState(machine.getState());
  const [meta, setMeta] = useState({});

  // keep the latest callback without resubscribing
  const cbRef = useRef(onStateChange);
  cbRef.current = onStateChange;

  useEffect(() => {
    const off = machine.onChange((next, prev, m) => {
      setState(next);
      setMeta(m);
      if (cbRef.current) cbRef.current(next, prev, m); // ← play Lottie/Rive comps here
    });
    return off;
  }, [machine]);

  // telemetry subscription — every bus event maps 1:1 to a machine event
  useEffect(() => {
    if (!bus || !bus.on) return undefined;
    const handlers = TELEMETRY_EVENTS.map((ev) => {
      const h = (payload) => machine.send(ev, payload || {});
      bus.on(ev, h);
      return [ev, h];
    });
    return () => { if (bus.off) handlers.forEach(([ev, h]) => bus.off(ev, h)); };
  }, [bus, machine]);

  const send = useCallback((ev, payload) => machine.send(ev, payload), [machine]);

  return { state, meta, send, STATES, focusActive: machine.isFocusActive() };
}
