// ─────────────────────────────────────────────────────────────
// STURDY CONNECT — the one-tag connector for sturdybuddy.com.
//
//   <script src="/js/sturdy-connect.js" defer></script>
//
// That single line gives any page the whole living world:
//   • loads Monkey Room, Boss Battles, and Jungle FM
//   • wires them together with a tiny event bus (SturdyWorld)
//   • on a real focus victory: the monkey troop parties, the
//     radio plays a victory sting, and the Timmy Buddy Chrome
//     extension is told to pay the user bananas
//   • exposes SturdyWorld.on(...) so future features can plug in
//
// Truth over theater: every event here is derived from the real
// session timer. Nothing fires unless the user actually did it.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.__sturdyConnectLoaded) return;
  window.__sturdyConnectLoaded = true;

  var BASE = window.STURDY_CONNECT_BASE || '';   // override for previews/CDN; '' = same-origin /js/*

  // ── tiny event bus ─────────────────────────────────────────
  var listeners = {};
  var World = {
    on: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return World; },
    emit: function (ev, data) {
      (listeners[ev] || []).forEach(function (fn) {
        try { fn(data); } catch (e) { console.error('[sturdy-connect]', ev, e); }
      });
      try { document.dispatchEvent(new CustomEvent('sturdy:' + ev, { detail: data })); } catch (e) {}
    },
    loaded: {}
  };
  window.SturdyWorld = World;

  // ── load the world (skips anything already on the page) ────
  function load(name, src, globalFlag) {
    return new Promise(function (resolve) {
      if (window[globalFlag]) { World.loaded[name] = true; return resolve(true); }
      var s = document.createElement('script');
      s.src = BASE + src;
      s.defer = true;
      s.onload = function () { World.loaded[name] = true; World.emit('loaded', { module: name }); resolve(true); };
      s.onerror = function () { World.loaded[name] = false; resolve(false); }; // missing file ≠ broken page
      document.head.appendChild(s);
    });
  }

  function boot() {
    load('monkeyRoom', '/js/monkey-room.js', '__monkeyRoomLoaded');
    load('bossBattle', '/js/boss-battle.js', '__bossBattleLoaded');
    load('jungleFM', '/js/jungle-fm.js', '__jungleFMLoaded');
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);

  // ── observe the real session timer → world events ──────────
  // (same read-only DOM observation boss-battle uses; zero session logic touched)
  var timerEl = null, phaseEl = null, timerRegex = /^(\d{2}):(\d{2})$/;
  function cacheElements() {
    if (!timerEl) timerEl = document.getElementById('timer-display');
    if (!phaseEl) phaseEl = document.getElementById('timer-phase-label');
  }
  function parseTimer() {
    cacheElements();
    if (!timerEl) return null;
    var m = timerRegex.exec(timerEl.textContent.trim());
    return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
  }
  function phase() {
    cacheElements();
    return phaseEl ? phaseEl.textContent.trim().toLowerCase() : '';
  }

  var inFocus = false, focusStartedAt = 0, focusPeakSec = 0;
  setInterval(function () {
    var remain = parseTimer(), ph = phase();
    var focusNow = remain !== null && remain > 0 && ph !== 'break' && ph !== 'idle';

    if (focusNow && !inFocus) {
      inFocus = true;
      focusStartedAt = Date.now();
      focusPeakSec = remain;
      World.emit('focus_start', { plannedSec: remain });
    } else if (inFocus) {
      if (remain !== null && remain > focusPeakSec) focusPeakSec = remain;
      if (ph === 'break') {
        inFocus = false;
        var minutes = Math.max(1, Math.round(focusPeakSec / 60));
        World.emit('focus_victory', { minutes: minutes, actualMs: Date.now() - focusStartedAt });
      } else if (ph === 'idle' || remain === null) {
        inFocus = false;
        World.emit('focus_abort', {});
      }
    }
  }, 500);

  // ── the connections (this is the whole point) ──────────────
  World.on('focus_victory', function (d) {
    // 1. the troop celebrates
    if (window.MonkeyRoom && window.MonkeyRoom.party) window.MonkeyRoom.party(4500);
    // 2. the radio salutes (only if the user had it playing)
    if (window.JungleFM && window.JungleFM.sting) window.JungleFM.sting();
    // 3. the Timmy Buddy extension pays bananas for REAL web sessions
    try {
      window.postMessage({ type: 'STURDY_FOCUS_COMPLETE', minutes: d.minutes, source: 'sturdy-connect' }, window.location.origin);
    } catch (e) {}
  });

  World.on('focus_start', function () {
    // nudge the radio pill so people discover it (gentle, once per session)
    var pill = document.getElementById('jfm-pill');
    if (pill && !window.__jfmNudged) {
      window.__jfmNudged = true;
      pill.style.transition = 'box-shadow .4s';
      var glow = setInterval(function () {
        pill.style.boxShadow = pill.style.boxShadow ? '' : '0 0 22px rgba(124,58,237,0.8)';
      }, 500);
      setTimeout(function () { clearInterval(glow); pill.style.boxShadow = ''; }, 4000);
    }
  });
})();
