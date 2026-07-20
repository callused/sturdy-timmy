// ─────────────────────────────────────────────────────────────
// Timmy 2.0 adapter for TODAY'S live stack (static app.html).
// Binds the SturdyWorld bus (sturdy-connect.js) + DOM activity to
// the tested machine, and drives any element carrying
// [data-timmy-rig] by flipping data-timmy-state.
// One tag after sturdy-connect.js:
//   <script src="/js/timmy2/machine.js" defer></script>
//   <script src="/js/timmy2/timmy2-adapter.js" defer></script>
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.__timmy2AdapterLoaded) return;
  window.__timmy2AdapterLoaded = true;

  function boot() {
    if (!window.TimmyMachine) return console.warn('[timmy2] machine.js missing');

    var machine = window.TimmyMachine.createTimmyMachine({
      onStateChange: function (next, prev, meta) {
        document.querySelectorAll('[data-timmy-rig]').forEach(function (el) {
          el.setAttribute('data-timmy-state', next);
          el.setAttribute('data-timmy-kind', meta.kind || '');
        });
        try { document.dispatchEvent(new CustomEvent('timmy2:state', { detail: { next: next, prev: prev, meta: meta } })); } catch (e) {}
      }
    });
    window.Timmy2 = machine; // debug + manual triggers: Timmy2.send('focus.started')

    // ── SturdyWorld bus → machine (bus exists once sturdy-connect loads) ──
    function wireBus() {
      var W = window.SturdyWorld;
      if (!W || !W.on) return setTimeout(wireBus, 500);
      W.on('focus_start',   function ()  { machine.send('focus.started'); });
      W.on('focus_victory', function (d) { machine.send('focus.completed', d); });
      W.on('focus_abort',   function ()  { machine.send('focus.aborted'); });
    }
    wireBus();

    // ── distraction + return telemetry from the page itself ──
    // Tab hidden mid-session = drift; tab visible again = comeback.
    document.addEventListener('visibilitychange', function () {
      if (!machine.isFocusActive()) return;
      if (document.hidden) machine.send('distraction.detected', { reason: 'tab_hidden' });
      else machine.send('user.returned');
    });

    // Existing recovery/override buttons (boss battle + app) count too.
    document.addEventListener('sturdy:recovery', function () { machine.send('user.returned'); });

    // user activity heartbeat (throttled) keeps idle detection honest
    var lastBeat = 0;
    ['pointerdown', 'keydown', 'scroll'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        var t = Date.now();
        if (t - lastBeat > 5000) { lastBeat = t; machine.send('user.active'); }
      }, { passive: true });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
