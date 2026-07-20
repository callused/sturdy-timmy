// ─────────────────────────────────────────────────────────────
// TIMMY 2.0 STATE MACHINE — framework-agnostic core.
// Canon: Pitch p6 (Productive/Inactive/Distraction/Recovery),
// p9 design rule ("animation reacts instantly to local state"),
// Manifesto §3 beats. Zero dependencies. Runs in browser + node.
// React, vanilla, and the desktop app all wrap THIS.
// ─────────────────────────────────────────────────────────────
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TimmyMachine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STATES = { IDLE: 'idle', WORKING: 'working', DISTRACTED: 'distracted', CELEBRATING: 'celebrating' };

  // durations (ms) — mirror TIMMY2_STATE_SPEC exactly
  var CELEBRATION_MS = 2800;
  var MIN_DWELL_MS = 1200;      // anti-flap on calm exits
  var IDLE_TIMEOUT_MS = 90000;  // no user activity → sleepy

  /**
   * createTimmyMachine(opts)
   *   opts.onStateChange(next, prev, meta)  — fire animations here
   *   opts.now / opts.setTimeout / opts.clearTimeout — injectable clock (tests)
   *   opts.idleTimeoutMs — override idle detection window
   */
  function createTimmyMachine(opts) {
    opts = opts || {};
    var now = opts.now || function () { return Date.now(); };
    var setT = opts.setTimeout || setTimeout;
    var clearT = opts.clearTimeout || clearTimeout;
    var idleMs = opts.idleTimeoutMs != null ? opts.idleTimeoutMs : IDLE_TIMEOUT_MS;

    var state = STATES.IDLE;
    var enteredAt = now();
    var focusActive = false;
    var celebrationTimer = null;
    var idleTimer = null;
    var listeners = [];

    function emit(next, meta) {
      if (next === state) return;
      var prev = state;
      state = next;
      enteredAt = now();
      if (opts.onStateChange) { try { opts.onStateChange(next, prev, meta || {}); } catch (e) {} }
      listeners.forEach(function (fn) { try { fn(next, prev, meta || {}); } catch (e) {} });
    }

    function dwell() { return now() - enteredAt; }

    function cancelCelebration() {
      if (celebrationTimer) { clearT(celebrationTimer); celebrationTimer = null; }
    }

    function armIdleTimer() {
      if (idleTimer) clearT(idleTimer);
      if (idleMs <= 0) return;
      idleTimer = setT(function () { send('idle.detected'); }, idleMs);
    }

    // ── the transition table ────────────────────────────────
    function send(event, payload) {
      payload = payload || {};
      switch (event) {

        case 'focus.started':
          focusActive = true;
          cancelCelebration();
          emit(STATES.WORKING, { via: event });
          armIdleTimer();
          break;

        case 'distraction.detected':
          // p9: INSTANT priority — interrupts everything, ignores dwell,
          // even cuts celebration short (concern outranks joy).
          if (!focusActive) break; // no nagging outside a session (§1.3)
          cancelCelebration();
          emit(STATES.DISTRACTED, { via: event, reason: payload.reason || null });
          break;

        case 'user.returned':
          // recovery: celebrate the comeback (canon), then auto-return to work
          if (state !== STATES.DISTRACTED) break;
          emit(STATES.CELEBRATING, { via: event, kind: 'recovery' });
          cancelCelebration();
          celebrationTimer = setT(function () {
            celebrationTimer = null;
            emit(focusActive ? STATES.WORKING : STATES.IDLE, { via: 'celebration.finished' });
            armIdleTimer();
          }, CELEBRATION_MS);
          break;

        case 'focus.completed':
          focusActive = false;
          cancelCelebration();
          emit(STATES.CELEBRATING, { via: event, kind: 'session_complete' });
          celebrationTimer = setT(function () {
            celebrationTimer = null;
            emit(STATES.IDLE, { via: 'celebration.finished' });
          }, CELEBRATION_MS);
          break;

        case 'focus.aborted':
          focusActive = false;
          cancelCelebration();
          // no celebration, no scolding — honest neutral return (§1.3)
          emit(STATES.IDLE, { via: event });
          break;

        case 'user.active':
          // heartbeat: typing/mouse — wakes from idle, re-arms sleep timer
          if (state === STATES.IDLE && focusActive) emit(STATES.WORKING, { via: event });
          armIdleTimer();
          break;

        case 'idle.detected':
          // calm exit — respect min dwell so Timmy doesn't flicker to sleep
          if (state === STATES.WORKING && dwell() >= MIN_DWELL_MS) {
            emit(STATES.IDLE, { via: event, sleepy: true });
          }
          break;
      }
      return state;
    }

    return {
      send: send,
      getState: function () { return state; },
      isFocusActive: function () { return focusActive; },
      onChange: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
      STATES: STATES,
      CELEBRATION_MS: CELEBRATION_MS
    };
  }

  return { createTimmyMachine: createTimmyMachine, STATES: STATES };
});
