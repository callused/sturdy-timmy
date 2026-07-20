// Timmy 2.0 machine — real unit tests (node machine.test.js)
var assert = require('assert');
var { createTimmyMachine, STATES } = require('./machine.js');

// fake clock so tests are instant + deterministic
function makeClock() {
  var t = 0, timers = [], nextId = 1;
  return {
    now: function () { return t; },
    setTimeout: function (fn, ms) { var id = nextId++; timers.push({ id: id, at: t + ms, fn: fn }); return id; },
    clearTimeout: function (id) { timers = timers.filter(function (x) { return x.id !== id; }); },
    tick: function (ms) {
      t += ms;
      timers.filter(function (x) { return x.at <= t; }).sort(function (a, b) { return a.at - b.at; })
        .forEach(function (x) { timers = timers.filter(function (y) { return y.id !== x.id; }); x.fn(); });
    }
  };
}

function boot(idleMs) {
  var clock = makeClock();
  var log = [];
  var m = createTimmyMachine({
    now: clock.now, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    idleTimeoutMs: idleMs != null ? idleMs : 0,
    onStateChange: function (next, prev, meta) { log.push(prev + '>' + next + (meta.kind ? ':' + meta.kind : '')); }
  });
  return { m: m, clock: clock, log: log };
}

// 1. the 15-second demo path (Manifesto §3): start → distract → return → celebrate → back to work
(function () {
  var s = boot();
  assert.strictEqual(s.m.getState(), 'idle');
  s.m.send('focus.started');
  assert.strictEqual(s.m.getState(), 'working');
  s.m.send('distraction.detected', { reason: 'youtube.com' });
  assert.strictEqual(s.m.getState(), 'distracted');
  s.m.send('user.returned');
  assert.strictEqual(s.m.getState(), 'celebrating');
  s.clock.tick(2800);
  assert.strictEqual(s.m.getState(), 'working', 'celebration auto-returns to WORKING mid-session');
  console.log('PASS 1: canonical 15s demo path');
})();

// 2. session complete → celebrate → idle (not working)
(function () {
  var s = boot();
  s.m.send('focus.started');
  s.m.send('focus.completed');
  assert.strictEqual(s.m.getState(), 'celebrating');
  s.clock.tick(2800);
  assert.strictEqual(s.m.getState(), 'idle', 'post-session celebration lands in IDLE');
  console.log('PASS 2: session-complete celebration → idle');
})();

// 3. distraction interrupts celebration instantly (concern outranks joy)
(function () {
  var s = boot();
  s.m.send('focus.started');
  s.m.send('distraction.detected');
  s.m.send('user.returned');
  assert.strictEqual(s.m.getState(), 'celebrating');
  s.clock.tick(1000); // mid-celebration
  s.m.send('distraction.detected');
  assert.strictEqual(s.m.getState(), 'distracted', 'distraction cuts celebration');
  s.clock.tick(5000);
  assert.strictEqual(s.m.getState(), 'distracted', 'stale celebration timer must NOT fire after interrupt');
  console.log('PASS 3: instant distraction priority + timer cleanup');
})();

// 4. no nagging outside a session
(function () {
  var s = boot();
  s.m.send('distraction.detected');
  assert.strictEqual(s.m.getState(), 'idle', 'no distraction state without active focus');
  console.log('PASS 4: no out-of-session nagging');
})();

// 5. abort = neutral idle, never celebration
(function () {
  var s = boot();
  s.m.send('focus.started');
  s.m.send('focus.aborted');
  assert.strictEqual(s.m.getState(), 'idle');
  assert.ok(s.log.every(function (l) { return l.indexOf('celebrating') === -1; }), 'no celebration on abort');
  console.log('PASS 5: honest abort');
})();

// 6. idle detection with min-dwell anti-flap + wake on activity
(function () {
  var s = boot(3000); // idle after 3s of no user.active
  s.m.send('focus.started');
  s.clock.tick(3000);
  assert.strictEqual(s.m.getState(), 'idle', 'sleepy after timeout');
  s.m.send('user.active');
  assert.strictEqual(s.m.getState(), 'working', 'wakes on activity during session');
  s.clock.tick(2000); s.m.send('user.active'); s.clock.tick(2000);
  assert.strictEqual(s.m.getState(), 'working', 'heartbeat re-arms idle timer');
  console.log('PASS 6: idle timeout + wake + re-arm');
})();

// 7. user.returned only valid from DISTRACTED
(function () {
  var s = boot();
  s.m.send('focus.started');
  s.m.send('user.returned');
  assert.strictEqual(s.m.getState(), 'working', 'spurious user.returned ignored');
  console.log('PASS 7: event guards');
})();

console.log('\nALL 7 TEST GROUPS PASSED — machine matches spec + canon.');
