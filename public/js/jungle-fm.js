// ─────────────────────────────────────────────────────────────
// JUNGLE FM — generative lo-fi focus radio, 100% synthesized in
// WebAudio. Zero audio files, zero streams, zero royalties.
// Rain, vinyl crackle, warm chord pads, sparse keys, sub bass,
// and a lazy 72bpm swung beat. Infinite, never repeats exactly.
// One <script> tag. Starts only on user click (autoplay rules).
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.__jungleFMLoaded) return;
  window.__jungleFMLoaded = true;

  // ── UI pill (bottom-left, above the monkey strip) ──────────
  var ui = document.createElement('div');
  ui.id = 'jfm';
  ui.innerHTML =
    '<style>' +
    '#jfm{position:fixed;left:14px;bottom:74px;z-index:9991;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;user-select:none;}' +
    '#jfm-pill{display:flex;align-items:center;gap:9px;background:rgba(15,15,26,0.92);border:1px solid rgba(139,92,246,0.4);' +
      'border-radius:999px;padding:7px 12px;box-shadow:0 8px 24px rgba(0,0,0,0.45);cursor:pointer;transition:all .2s;}' +
    '#jfm-pill:hover{background:rgba(28,24,48,0.95);border-color:rgba(139,92,246,0.7);}' +
    '#jfm-btn{width:26px;height:26px;border-radius:50%;border:none;cursor:pointer;flex-shrink:0;' +
      'background:#7c3aed;color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center;}' +
    '#jfm-txt{font-size:11.5px;font-weight:700;color:#e8e6f5;letter-spacing:.02em;}' +
    '#jfm-sub{font-size:9.5px;color:#8b87a8;}' +
    '#jfm-bars{display:none;align-items:flex-end;gap:2px;height:14px;}' +
    '#jfm.playing #jfm-bars{display:flex;}' +
    '#jfm-bars i{width:3px;background:#a78bfa;border-radius:2px;animation:jfm-eq 1s ease-in-out infinite;}' +
    '#jfm-bars i:nth-child(1){height:6px;animation-delay:0s}#jfm-bars i:nth-child(2){height:12px;animation-delay:.25s}' +
    '#jfm-bars i:nth-child(3){height:8px;animation-delay:.5s}#jfm-bars i:nth-child(4){height:11px;animation-delay:.12s}' +
    '@keyframes jfm-eq{0%,100%{transform:scaleY(.5)}50%{transform:scaleY(1)}}' +
    '#jfm-vol{display:none;width:70px;accent-color:#7c3aed;}' +
    '#jfm.playing #jfm-vol{display:block;}' +
    '@media (max-width:640px){#jfm{bottom:60px}#jfm-sub{display:none}}' +
    '</style>' +
    '<div id="jfm-pill" title="Jungle FM — generative lo-fi, synthesized live in your browser. No files, no streams.">' +
      '<button id="jfm-btn" aria-label="Play Jungle FM">▶</button>' +
      '<div><div id="jfm-txt">JUNGLE FM</div><div id="jfm-sub">lo-fi for gorillas · 100% synthesized</div></div>' +
      '<div id="jfm-bars"><i></i><i></i><i></i><i></i></div>' +
      '<input id="jfm-vol" type="range" min="0" max="100" value="70" aria-label="Volume">' +
    '</div>';

  function mount() {
    if (!document.body) return setTimeout(mount, 300);
    document.body.appendChild(ui);
    wire();
  }

  // ── Audio engine ───────────────────────────────────────────
  var A = null; // audio graph

  function buildEngine() {
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var master = ctx.createGain(); master.gain.value = 0.7;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);

    // — Rain: looping filtered noise —
    var rainBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    var d = rainBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.4;
    var rain = ctx.createBufferSource(); rain.buffer = rainBuf; rain.loop = true;
    var rainLP = ctx.createBiquadFilter(); rainLP.type = 'lowpass'; rainLP.frequency.value = 2600; rainLP.Q.value = 0.4;
    var rainHP = ctx.createBiquadFilter(); rainHP.type = 'highpass'; rainHP.frequency.value = 400;
    var rainG = ctx.createGain(); rainG.gain.value = 0.055;
    rain.connect(rainHP); rainHP.connect(rainLP); rainLP.connect(rainG); rainG.connect(master);
    rain.start();
    // slow rain swell
    var rainLFO = ctx.createOscillator(); rainLFO.frequency.value = 0.05;
    var rainLFOg = ctx.createGain(); rainLFOg.gain.value = 0.02;
    rainLFO.connect(rainLFOg); rainLFOg.connect(rainG.gain); rainLFO.start();

    // — Vinyl crackle: random pops —
    var crackleG = ctx.createGain(); crackleG.gain.value = 0.5; crackleG.connect(master);
    var crackleTimer = setInterval(function () {
      if (ctx.state !== 'running') return;
      if (Math.random() < 0.65) {
        var len = 0.002 + Math.random() * 0.006;
        var b = ctx.createBuffer(1, Math.max(8, ctx.sampleRate * len), ctx.sampleRate);
        var cd = b.getChannelData(0);
        for (var j = 0; j < cd.length; j++) cd[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / cd.length, 2);
        var s = ctx.createBufferSource(); s.buffer = b;
        var g = ctx.createGain(); g.gain.value = 0.02 + Math.random() * 0.05;
        var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        s.connect(hp); hp.connect(g); g.connect(crackleG); s.start();
      }
    }, 90);

    // — Harmony: lo-fi chord cycle in C (borrowed-jazz flavored) —
    // Dm9  G13  Cmaj9  Am11  → Fmaj9  Em7  Dm9  G13 …
    var CHORDS = [
      [50, 57, 60, 64, 67], // Dm9   D3 A3 C4 E4 G4
      [43, 53, 59, 64, 69], // G13   G2 F3 B3 E4 A4
      [48, 55, 59, 62, 67], // Cmaj9 C3 G3 B3 D4 G4
      [45, 55, 60, 64, 67], // Am11  A2 G3 C4 E4 G4
      [41, 52, 57, 60, 69], // Fmaj9 F2 E3 A3 C4 A4
      [40, 50, 55, 59, 64], // Em7   E2 D3 G3 B3 E4
      [50, 57, 60, 64, 67], // Dm9
      [43, 53, 59, 64, 69]  // G13
    ];
    function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    var BPM = 72, BEAT = 60 / BPM, BAR = BEAT * 4;
    var padLP = ctx.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 900; padLP.Q.value = 0.5;
    var padG = ctx.createGain(); padG.gain.value = 0.055;
    padLP.connect(padG); padG.connect(master);
    // gentle wobble (tape warble)
    var wob = ctx.createOscillator(); wob.frequency.value = 0.4;
    var wobG = ctx.createGain(); wobG.gain.value = 2.2;
    wob.connect(wobG); wob.start();

    var keysG = ctx.createGain(); keysG.gain.value = 0.11; keysG.connect(master);
    var bassG = ctx.createGain(); bassG.gain.value = 0.16; bassG.connect(master);
    var drumG = ctx.createGain(); drumG.gain.value = 0.5; drumG.connect(master);

    function pad(chord, t, dur) {
      chord.forEach(function (m) {
        [0, 6].forEach(function (detune) {
          var o = ctx.createOscillator(); o.type = 'sawtooth';
          o.frequency.value = mtof(m); o.detune.value = detune - 3;
          wobG.connect(o.detune);
          var g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.5 / chord.length, t + 1.2);
          g.gain.setValueAtTime(0.5 / chord.length, t + dur - 1.4);
          g.gain.linearRampToValueAtTime(0, t + dur);
          o.connect(g); g.connect(padLP);
          o.start(t); o.stop(t + dur + 0.1);
        });
      });
    }
    function key(m, t, vel) {
      var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      o.connect(lp); lp.connect(g); g.connect(keysG);
      o.start(t); o.stop(t + 1.8);
    }
    function bass(m, t, dur) {
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m - 12);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.9, t + 0.06);
      g.gain.setValueAtTime(0.9, t + dur * 0.6);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(bassG);
      o.start(t); o.stop(t + dur + 0.1);
    }
    function kick(t) {
      var o = ctx.createOscillator(); o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g); g.connect(drumG); o.start(t); o.stop(t + 0.25);
    }
    function hat(t, open) {
      var b = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      var hd = b.getChannelData(0);
      for (var j = 0; j < hd.length; j++) hd[j] = Math.random() * 2 - 1;
      var s = ctx.createBufferSource(); s.buffer = b;
      var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7500;
      var g = ctx.createGain();
      g.gain.setValueAtTime(open ? 0.06 : 0.035, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.22 : 0.05));
      s.connect(hp); hp.connect(g); g.connect(drumG); s.start(t);
    }

    // — Scheduler: one bar per chord, look-ahead scheduling —
    var barIndex = 0, nextBarTime = ctx.currentTime + 0.2, schedTimer;
    function scheduleBar() {
      while (nextBarTime < ctx.currentTime + 2.5) {
        var t = nextBarTime;
        var chord = CHORDS[barIndex % CHORDS.length];
        pad(chord, t, BAR + 0.4);
        bass(chord[0], t, BEAT * 2.6);
        if (Math.random() < 0.7) bass(chord[0], t + BEAT * 3, BEAT * 0.9);
        // sparse keys: 1–3 chord tones with swing
        var hits = 1 + Math.floor(Math.random() * 3);
        for (var h = 0; h < hits; h++) {
          var when = t + [BEAT * 1.55, BEAT * 2, BEAT * 3.05, BEAT * 0.5][Math.floor(Math.random() * 4)];
          key(chord[1 + Math.floor(Math.random() * (chord.length - 1))] + (Math.random() < 0.25 ? 12 : 0), when, 0.16 + Math.random() * 0.1);
        }
        // drums: lazy boom-bap with swing
        kick(t); kick(t + BEAT * 2.55 + (Math.random() * 0.03));
        if (Math.random() < 0.35) kick(t + BEAT * 3.5);
        for (var b8 = 0; b8 < 8; b8++) {
          var swing = (b8 % 2) ? BEAT * 0.09 : 0;
          hat(t + b8 * BEAT / 2 + swing, b8 === 7 && Math.random() < 0.3);
        }
        nextBarTime += BAR;
        barIndex++;
      }
    }
    schedTimer = setInterval(scheduleBar, 500);
    scheduleBar();

    return {
      ctx: ctx, master: master,
      stop: function () {
        clearInterval(schedTimer);
        clearInterval(crackleTimer);
        try { ctx.close(); } catch (e) {}
      }
    };
  }

  // ── Controls ───────────────────────────────────────────────
  function wire() {
    var btn = document.getElementById('jfm-btn');
    var vol = document.getElementById('jfm-vol');
    var playing = false;

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!playing) {
        if (!A) A = buildEngine();
        A.ctx.resume();
        playing = true;
        btn.textContent = '❚❚';
        ui.classList.add('playing');
      } else {
        A.ctx.suspend();
        playing = false;
        btn.textContent = '▶';
        ui.classList.remove('playing');
      }
    });
    vol.addEventListener('input', function (e) {
      e.stopPropagation();
      if (A) A.master.gain.value = (vol.value / 100) * 1.0;
    });
    vol.addEventListener('click', function (e) { e.stopPropagation(); });
  }

  // ── Public API: victory sting (only audible if the radio is on) ──
  window.JungleFM = {
    sting: function () {
      if (!A || A.ctx.state !== 'running') return;
      var ctx = A.ctx, t = ctx.currentTime + 0.05;
      [60, 64, 67, 72].forEach(function (m, i) {          // C E G C — small, warm, earned
        var o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0, t + i * 0.09);
        g.gain.linearRampToValueAtTime(0.12, t + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.9);
        o.connect(g); g.connect(A.master);
        o.start(t + i * 0.09); o.stop(t + i * 0.09 + 1);
      });
    }
  };

  mount();
})();
