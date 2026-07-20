// ─────────────────────────────────────────────────────────────
// Monkey Room — live presence strip for sturdybuddy.com
// Every ACTIVE person in the room = one mini-Timmy at the bottom
// of the screen, on a loop doing monkey stuff (walk, scratch,
// snack, nap, hop). Count comes from /api/study-hall/presence —
// real heartbeats only. If nobody's here, the strip says so.
// Truth over theater: no fake numbers, ever.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.__monkeyRoomLoaded) return;
  window.__monkeyRoomLoaded = true;

  var MAX_VISIBLE = 14;         // more than this → "+N more"
  var POLL_MS = 15000;
  var MOCK = null;              // preview/testing only: ?monkeys=9
  try {
    var m = new URLSearchParams(location.search).get('monkeys');
    if (m !== null) MOCK = Math.max(0, parseInt(m, 10) || 0);
  } catch (e) {}

  // ── DOM ────────────────────────────────────────────────────
  var strip = document.createElement('div');
  strip.id = 'monkey-room';
  strip.innerHTML =
    '<style>' +
    '#monkey-room{position:fixed;left:0;right:0;bottom:0;height:62px;z-index:9990;pointer-events:none;' +
      'background:linear-gradient(to top,rgba(8,8,14,0.85),rgba(8,8,14,0));font-family:-apple-system,"Segoe UI",Roboto,sans-serif;}' +
    '#mr-floor{position:absolute;left:0;right:0;bottom:0;height:62px;overflow:hidden;}' +
    '.mr-monkey{position:absolute;bottom:2px;width:44px;height:44px;transition:left 3.5s linear;will-change:left;}' +
    '.mr-monkey svg{width:100%;height:100%;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.4));}' +
    '.mr-flip svg{transform:scaleX(-1);}' +
    '.mr-body{animation:mr-breathe 3s ease-in-out infinite;transform-origin:50% 95%;}' +
    '@keyframes mr-breathe{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.04)}}' +
    '.mr-walk .mr-body{animation:mr-waddle .45s ease-in-out infinite;}' +
    '@keyframes mr-waddle{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}' +
    '.mr-hop .mr-body{animation:mr-hopA .5s ease infinite;}' +
    '@keyframes mr-hopA{0%,100%{transform:translateY(0)}45%{transform:translateY(-13px)}}' +
    '.mr-scratch .mr-body{animation:mr-scr .3s ease-in-out infinite;}' +
    '@keyframes mr-scr{0%,100%{transform:rotate(0)}50%{transform:rotate(7deg)}}' +
    '.mr-sleep .mr-eyes{opacity:0;}.mr-sleep .mr-lids{opacity:1 !important;}' +
    '.mr-emote{position:absolute;top:-14px;left:50%;transform:translateX(-50%);font-size:13px;' +
      'animation:mr-em 2.2s ease-in-out infinite;pointer-events:none;}' +
    '@keyframes mr-em{0%{opacity:0;transform:translate(-50%,4px)}25%,75%{opacity:1;transform:translate(-50%,-2px)}100%{opacity:0;transform:translate(-50%,-10px)}}' +
    '#mr-pill{position:absolute;right:14px;bottom:12px;pointer-events:auto;cursor:pointer;' +
      'background:rgba(15,15,26,0.92);border:1px solid rgba(139,92,246,0.4);border-radius:999px;' +
      'padding:6px 13px;font-size:12px;font-weight:700;color:#e8e6f5;box-shadow:0 6px 20px rgba(0,0,0,0.4);' +
      'display:flex;align-items:center;gap:7px;user-select:none;}' +
    '#mr-pill:hover{background:rgba(30,25,50,0.95);}' +
    '#mr-pill .dot{width:7px;height:7px;border-radius:50%;background:#22c55e;box-shadow:0 0 8px #22c55e;animation:mr-pulse 2s ease-in-out infinite;}' +
    '@keyframes mr-pulse{0%,100%{opacity:1}50%{opacity:.45}}' +
    '@media (max-width:640px){#monkey-room{height:50px}.mr-monkey{width:34px;height:34px}}' +
    '</style>' +
    '<div id="mr-floor"></div>' +
    '<div id="mr-pill" title="Live count from real heartbeats — click to hide/show the troop">' +
      '<span class="dot"></span><span id="mr-label">…</span>' +
    '</div>';
  document.body.appendChild(strip);

  var floor = strip.querySelector('#mr-floor');
  var label = strip.querySelector('#mr-label');
  var pill = strip.querySelector('#mr-pill');

  var collapsed = false;
  try { collapsed = localStorage.getItem('mrCollapsed') === '1'; } catch (e) {}
  function applyCollapsed() { floor.style.display = collapsed ? 'none' : ''; }
  applyCollapsed();
  pill.addEventListener('click', function () {
    collapsed = !collapsed;
    try { localStorage.setItem('mrCollapsed', collapsed ? '1' : '0'); } catch (e) {}
    applyCollapsed();
  });

  // ── Mini-Timmy SVG ─────────────────────────────────────────
  function monkeySVG() {
    return '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><g class="mr-body">' +
      '<ellipse cx="24" cy="36" rx="13" ry="10" fill="#2a2442"/>' +
      '<ellipse cx="12" cy="38" rx="4.5" ry="7" fill="#241f3a"/>' +
      '<ellipse cx="36" cy="38" rx="4.5" ry="7" fill="#241f3a"/>' +
      '<ellipse cx="24" cy="19" rx="12" ry="11.5" fill="#2f2950"/>' +
      '<ellipse cx="11.5" cy="18" rx="3" ry="3.5" fill="#2f2950"/>' +
      '<ellipse cx="36.5" cy="18" rx="3" ry="3.5" fill="#2f2950"/>' +
      '<ellipse cx="24" cy="21" rx="8.5" ry="8" fill="#4a4368"/>' +
      '<g class="mr-eyes">' +
      '<circle cx="20" cy="19" r="2.5" fill="#a78bfa"/><circle cx="28" cy="19" r="2.5" fill="#a78bfa"/>' +
      '<circle cx="19.3" cy="18.2" r="0.8" fill="#fff" opacity="0.9"/><circle cx="27.3" cy="18.2" r="0.8" fill="#fff" opacity="0.9"/>' +
      '</g>' +
      '<g class="mr-lids" opacity="0">' +
      '<rect x="17" y="18.2" width="6" height="1.8" rx="0.9" fill="#161225"/>' +
      '<rect x="25" y="18.2" width="6" height="1.8" rx="0.9" fill="#161225"/>' +
      '</g>' +
      '<ellipse cx="22.2" cy="24.5" rx="1" ry="0.7" fill="#161225"/>' +
      '<ellipse cx="25.8" cy="24.5" rx="1" ry="0.7" fill="#161225"/>' +
      '<path d="M20.5 27.5 Q24 29 27.5 27.5" stroke="#161225" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
      '</g></svg>';
  }

  // ── Monkey actor (little state machine on a loop) ──────────
  var ACTIONS = ['walk', 'walk', 'idle', 'scratch', 'eat', 'hop', 'sleep'];
  var EMOTES = { eat: '🍌', sleep: '💤', hop: '✨', scratch: '🐾' };

  function Monkey(idx) {
    var el = document.createElement('div');
    el.className = 'mr-monkey';
    el.innerHTML = monkeySVG();
    el.style.left = (4 + Math.random() * 78) + '%';
    el.style.opacity = '0';
    el.style.transition = 'left 3.5s linear, opacity .6s ease';
    floor.appendChild(el);
    requestAnimationFrame(function () { el.style.opacity = '1'; });

    var alive = true, timer = null, emoteEl = null;

    function setEmote(ch) {
      if (emoteEl) { emoteEl.remove(); emoteEl = null; }
      if (ch) {
        emoteEl = document.createElement('div');
        emoteEl.className = 'mr-emote';
        emoteEl.textContent = ch;
        el.appendChild(emoteEl);
      }
    }

    function act() {
      if (!alive) return;
      var a = ACTIONS[Math.floor(Math.random() * ACTIONS.length)];
      el.classList.remove('mr-walk', 'mr-hop', 'mr-scratch', 'mr-sleep');
      setEmote(EMOTES[a] && Math.random() < 0.8 ? EMOTES[a] : null);

      var dur = 1800 + Math.random() * 3500;
      if (a === 'walk') {
        var cur = parseFloat(el.style.left) || 50;
        var target = Math.max(2, Math.min(82, cur + (Math.random() * 36 - 18)));
        el.classList.toggle('mr-flip', target < cur);
        el.classList.add('mr-walk');
        el.style.left = target + '%';
        dur = 3600;
      } else if (a === 'hop') { el.classList.add('mr-hop'); dur = 1400 + Math.random() * 900; }
      else if (a === 'scratch') { el.classList.add('mr-scratch'); dur = 1200 + Math.random() * 800; }
      else if (a === 'sleep') { el.classList.add('mr-sleep'); dur = 3500 + Math.random() * 4000; }
      // idle/eat: just breathe (eat shows 🍌)

      timer = setTimeout(act, dur);
    }
    timer = setTimeout(act, Math.random() * 1500);

    this.remove = function () {
      alive = false;
      clearTimeout(timer);
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 700);
    };
  }

  var troop = [];
  function setCount(count) {
    var visible = Math.min(count, MAX_VISIBLE);
    while (troop.length < visible) troop.push(new Monkey(troop.length));
    while (troop.length > visible) troop.pop().remove();

    if (count <= 0) {
      label.textContent = 'the room is empty. be the monkey.';
    } else {
      var extra = count > MAX_VISIBLE ? ' (+' + (count - MAX_VISIBLE) + ' more)' : '';
      label.textContent = '🐒 ' + count + (count === 1 ? ' monkey' : ' monkeys') + ' in the room' + extra;
    }
  }

  // ── Public API: the troop celebrates real wins ─────────────
  window.MonkeyRoom = {
    party: function (ms) {
      var monkeys = floor.querySelectorAll('.mr-monkey');
      monkeys.forEach(function (m, i) {
        setTimeout(function () {
          m.classList.add('mr-hop');
          var em = document.createElement('div');
          em.className = 'mr-emote';
          em.textContent = ['🍌', '🎉', '✨'][i % 3];
          m.appendChild(em);
          setTimeout(function () { m.classList.remove('mr-hop'); em.remove(); }, ms || 4000);
        }, i * 120);
      });
      var prev = label.textContent;
      label.textContent = '🎉 the troop goes WILD';
      setTimeout(function () { label.textContent = prev; }, (ms || 4000) + 500);
    },
    setCount: setCount
  };

  // ── Live count ─────────────────────────────────────────────
  function poll() {
    if (MOCK !== null) { setCount(MOCK); return; }
    fetch('/api/study-hall/presence')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var n = (d && typeof d.count === 'number') ? d.count : 0;
        strip.style.display = '';
        setCount(n);
      })
      .catch(function () { strip.style.display = 'none'; }); // no data → no theater
  }
  poll();
  setInterval(poll, POLL_MS);
})();
