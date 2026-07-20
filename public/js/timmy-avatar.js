/* timmy-avatar.js — the gorilla that lights up when Timmy is alive.
 *
 * States: idle · listening · thinking · speaking
 *
 * TRUTH RULE (see CONTRIBUTING.md): the glow is driven by REAL signal, never a
 * decorative sine wave.
 *   listening  → live mic RMS from a WebAudio AnalyserNode
 *   speaking   → real word-boundary events from SpeechSynthesis
 *   thinking   → a scan arc, which is honestly labelled as "waiting", not fake audio
 *
 * Usage:
 *   const timmy = TimmyAvatar.mount(document.querySelector('#timmy'));
 *   timmy.setState('listening');
 *   timmy.attachMicStream(stream);   // real amplitude
 *   timmy.pulse(0.8);                // one syllable of speech
 */
(function () {
  if (window.TimmyAvatar) return;

  let uid = 0;
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PALETTE = {
    idle:      { ring: '#7C4DFF', ring2: '#2979FF', eye: '#B388FF', glow: 10, eyeAlpha: 0.55 },
    listening: { ring: '#00E5FF', ring2: '#2979FF', eye: '#84FFFF', glow: 16, eyeAlpha: 0.85 },
    thinking:  { ring: '#B388FF', ring2: '#7C4DFF', eye: '#7C4DFF', glow: 13, eyeAlpha: 0.70 },
    speaking:  { ring: '#7C4DFF', ring2: '#40C4FF', eye: '#E1D4FF', glow: 26, eyeAlpha: 1.00 }
  };

  function svg(id) {
    return `
<svg viewBox="0 0 200 200" class="ta-svg" aria-hidden="true">
  <defs>
    <linearGradient id="ring${id}" x1="0" y1="0" x2="1" y2="1">
      <stop class="ta-g1" offset="0%"  stop-color="#7C4DFF"/>
      <stop class="ta-g2" offset="100%" stop-color="#2979FF"/>
    </linearGradient>
    <radialGradient id="fur${id}" cx="50%" cy="35%" r="75%">
      <stop offset="0%"   stop-color="#4A4560"/>
      <stop offset="55%"  stop-color="#2E2B40"/>
      <stop offset="100%" stop-color="#16142A"/>
    </radialGradient>
    <filter id="bloom${id}" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur class="ta-bloom" stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <circle cx="100" cy="100" r="97" fill="#0A0A1A"/>

  <!-- circuit accents -->
  <g stroke="url(#ring${id})" stroke-width="1" fill="none" opacity=".28">
    <path d="M28 78 L28 60 L44 44"/><path d="M172 78 L172 60 L156 44"/>
    <path d="M30 128 L30 148 L48 166"/><path d="M170 128 L170 148 L152 166"/>
  </g>

  <!-- outer ring: the light -->
  <circle class="ta-ring" cx="100" cy="100" r="92" fill="none"
          stroke="url(#ring${id})" stroke-width="5" filter="url(#bloom${id})"/>

  <!-- amplitude ring: length == real signal level -->
  <circle class="ta-amp" cx="100" cy="100" r="85" fill="none"
          stroke="url(#ring${id})" stroke-width="2.5" stroke-linecap="round"
          opacity="0" transform="rotate(-90 100 100)"
          stroke-dasharray="0 534"/>

  <g class="ta-body">
    <!-- shoulders / armour -->
    <path d="M30 198 Q36 154 72 145 L128 145 Q164 154 170 198 Z" fill="#151228"/>
    <path d="M30 198 Q36 154 72 145" fill="none" stroke="url(#ring${id})" stroke-width="2" opacity=".75"/>
    <path d="M170 198 Q164 154 128 145" fill="none" stroke="url(#ring${id})" stroke-width="2" opacity=".75"/>
    <path d="M72 150 L100 158 L128 150" fill="none" stroke="url(#ring${id})" stroke-width="1.2" opacity=".4"/>

    <!-- ears -->
    <ellipse cx="46" cy="100" rx="8.5" ry="11" fill="#211E36"/>
    <ellipse cx="154" cy="100" rx="8.5" ry="11" fill="#211E36"/>

    <!-- ragged fur silhouette behind the head -->
    <path d="M100 16 L107 40 L100 34 L93 40 Z
             M82 20 L90 44 L78 36 Z   M118 20 L110 44 L122 36 Z
             M64 32 L78 50 L60 46 Z   M136 32 L122 50 L140 46 Z
             M52 52 L70 62 L50 68 Z   M148 52 L130 62 L150 68 Z" fill="#453E6E"/>

    <!-- head mass -->
    <path d="M100 27
             C121 27 137 37 145 56
             C152 74 153 92 149 109
             C145 127 135 140 121 150
             C113 156 107 159 100 159
             C93 159 87 156 79 150
             C65 140 55 127 51 109
             C47 92 48 74 55 56
             C63 37 79 27 100 27 Z" fill="url(#fur${id})"/>

    <!-- rim light — what makes him read as carved instead of flat -->
    <path d="M55 56 C48 74 47 92 51 109 C55 127 65 140 79 150"
          fill="none" stroke="url(#ring${id})" stroke-width="3" filter="url(#bloom${id})"/>
    <path d="M145 56 C152 74 153 92 149 109 C145 127 135 140 121 150"
          fill="none" stroke="url(#ring${id})" stroke-width="3" filter="url(#bloom${id})"/>
    <!-- temple shading -->
    <path d="M55 60 Q52 92 60 118 Q54 96 58 62 Z" fill="#0F0D22" opacity=".7"/>
    <path d="M145 60 Q148 92 140 118 Q146 96 142 62 Z" fill="#0F0D22" opacity=".7"/>

    <!-- brow shelf: a crescent, and its inner ends dive toward the nose -->
    <path d="M52 80 Q100 64 148 80 Q150 92 140 96
             Q124 88 108 100 L92 100 Q76 88 60 96 Q50 92 52 80 Z" fill="#0A0817"/>
    <path d="M52 80 Q100 64 148 80" fill="none" stroke="#7A71B8" stroke-width="1.8" opacity=".95"/>

    <!-- eye sockets -->
    <path d="M60 98 Q80 94 100 112 Q80 122 62 112 Z" fill="#050410"/>
    <path d="M140 98 Q120 94 100 112 Q120 122 138 112 Z" fill="#050410"/>

    <!-- the eyes: this is the light -->
    <g class="ta-eyes" filter="url(#bloom${id})">
      <path class="ta-eye" d="M63 100 Q82 97 97 112 Q80 119 66 111 Z" fill="#B388FF"/>
      <path class="ta-eye" d="M137 100 Q118 97 103 112 Q120 119 134 111 Z" fill="#B388FF"/>
    </g>
    <!-- hot cores -->
    <g class="ta-cores" filter="url(#bloom${id})">
      <ellipse class="ta-core" cx="79" cy="107" rx="7" ry="3.6" fill="#FFFFFF" opacity=".9"/>
      <ellipse class="ta-core" cx="121" cy="107" rx="7" ry="3.6" fill="#FFFFFF" opacity=".9"/>
    </g>

    <!-- muzzle -->
    <path d="M74 128 Q100 120 126 128 Q132 146 116 156 Q100 161 84 156 Q68 146 74 128 Z" fill="#443D66"/>
    <path d="M74 128 Q100 120 126 128 Q127 134 124 138 Q100 130 76 138 Q73 134 74 128 Z" fill="#544A80"/>
    <!-- nose -->
    <path d="M86 140 Q100 133 114 140 Q107 148 100 148 Q93 148 86 140 Z" fill="#151129"/>
    <ellipse cx="93" cy="140" rx="2.8" ry="2" fill="#04030C"/>
    <ellipse cx="107" cy="140" rx="2.8" ry="2" fill="#04030C"/>
    <!-- mouth -->
    <path class="ta-mouth" d="M86 153 Q100 157 114 153" fill="none"
          stroke="#0D0A1F" stroke-width="3.2" stroke-linecap="round"/>
  </g>
</svg>`;
  }

  const CSS = `
.ta-root{position:relative;display:inline-block;line-height:0;--ta-scale:1}
.ta-svg{width:100%;height:100%;display:block;transform:scale(var(--ta-scale));
        transition:transform .45s cubic-bezier(.2,.9,.3,1)}
.ta-ring{transition:stroke-width .3s ease}
.ta-eye{transition:fill .35s ease}
.ta-eyes{transition:opacity .25s ease}
.ta-root[data-state="thinking"] .ta-ring{
  stroke-dasharray:70 110;animation:ta-scan 2.4s linear infinite}
.ta-root[data-state="idle"]{animation:ta-breathe 5.2s ease-in-out infinite}
.ta-root[data-state="speaking"] .ta-mouth{animation:ta-talk .28s ease-in-out infinite alternate}
@keyframes ta-scan{to{stroke-dashoffset:-180}}
@keyframes ta-breathe{0%,100%{--ta-scale:1}50%{--ta-scale:1.018}}
@keyframes ta-talk{from{d:path("M84 147 Q100 152 116 147")}
                   to{d:path("M84 146 Q100 158 116 146")}}
@media (prefers-reduced-motion: reduce){
  .ta-root,.ta-root *{animation:none!important;transition:opacity .2s linear!important}
}`;

  function injectCSS() {
    if (document.getElementById('ta-style')) return;
    const s = document.createElement('style');
    s.id = 'ta-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function mount(el, opts) {
    if (!el) throw new Error('TimmyAvatar.mount: no element');
    injectCSS();
    const id = ++uid;
    el.classList.add('ta-root');
    el.innerHTML = svg(id);
    el.setAttribute('data-state', 'idle');
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Timmy, idle');

    const $ = (s) => el.querySelector(s);
    const ring = $('.ta-ring'), amp = $('.ta-amp'), cores = $('.ta-cores'),
          eyes = el.querySelectorAll('.ta-eye'), eyeGroup = $('.ta-eyes'),
          g1 = $('.ta-g1'), g2 = $('.ta-g2'), bloom = $('.ta-bloom');

    const CIRC = 2 * Math.PI * 85;   // amplitude ring circumference
    let state = 'idle', raf = 0, analyser = null, buf = null,
        level = 0, decay = 0, blinkTimer = 0;

    function paint(p) {
      g1.setAttribute('stop-color', p.ring);
      g2.setAttribute('stop-color', p.ring2);
      eyes.forEach((e) => e.setAttribute('fill', p.eye));
      eyeGroup.style.opacity = p.eyeAlpha;
      cores.style.opacity = Math.max(0, p.eyeAlpha - 0.35);
      bloom.setAttribute('stdDeviation', p.glow / 4);
      ring.setAttribute('stroke-width', state === 'speaking' ? 6.5 : 5);
    }

    function setState(next) {
      if (!PALETTE[next] || next === state) return api;
      state = next;
      el.setAttribute('data-state', next);
      el.setAttribute('aria-label', 'Timmy, ' + next);
      paint(PALETTE[next]);
      amp.style.opacity = (next === 'listening' || next === 'speaking') ? 1 : 0;
      if (next !== 'listening') detachMic();
      return api;
    }

    // ---- real mic amplitude -------------------------------------------------
    function attachMicStream(stream) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        const src = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        buf = new Uint8Array(analyser.frequencyBinCount);
        src.connect(analyser);
        api._ctx = ctx;
      } catch (e) { analyser = null; }   // no fake fallback — ring simply stays flat
      return api;
    }
    function detachMic() {
      if (api._ctx) { try { api._ctx.close(); } catch (e) {} api._ctx = null; }
      analyser = null; buf = null;
    }

    // ---- real speech pulse (one word boundary = one pulse) ------------------
    function pulse(intensity) {
      decay = Math.max(decay, Math.min(1, Math.max(0, intensity == null ? 0.7 : intensity)));
      return api;
    }

    function frame(t) {
      if (analyser && buf) {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        level = Math.min(1, Math.sqrt(sum / buf.length) * 4);   // RMS → 0..1
      } else {
        decay *= 0.90;                                          // speech pulse falloff
        level = decay;
      }
      amp.setAttribute('stroke-dasharray', (CIRC * level).toFixed(1) + ' ' + CIRC.toFixed(1));
      if (state === 'speaking') el.style.setProperty('--ta-scale', (1 + level * 0.03).toFixed(4));

      // Blink by squashing the eyes shut — no overlay rects, nothing that can
      // get stuck on top of the light.
      if (!REDUCED && t > blinkTimer && (state === 'idle' || state === 'listening')) {
        blinkTimer = t + 3200 + Math.random() * 4600;
        el.querySelectorAll('.ta-eyes,.ta-cores').forEach((g) => {
          g.style.transition = 'transform .07s ease-in';
          g.style.transformBox = 'view-box';
          g.style.transformOrigin = '100px 107px';
          g.style.transform = 'scaleY(.05)';
          setTimeout(() => { g.style.transition = 'transform .1s ease-out'; g.style.transform = ''; }, 90);
        });
      }
      raf = requestAnimationFrame(frame);
    }

    const api = {
      el, setState, attachMicStream, detachMic, pulse,
      get state() { return state; },
      destroy() { cancelAnimationFrame(raf); detachMic(); el.innerHTML = ''; }
    };

    paint(PALETTE.idle);
    if (opts && opts.portrait) {   // optional: drop in the rendered PNG instead of the SVG face
      const img = new Image();
      img.src = opts.portrait;
      img.className = 'ta-portrait';
      img.style.cssText = 'position:absolute;inset:8%;width:84%;height:84%;border-radius:50%;object-fit:cover';
      el.appendChild(img);
      const body = $('.ta-body'); if (body) body.style.display = 'none';
    }
    raf = requestAnimationFrame(frame);
    return api;
  }

  window.TimmyAvatar = { mount, REDUCED };
})();
