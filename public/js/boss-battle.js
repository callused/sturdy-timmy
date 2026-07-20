// ─────────────────────────────────────────────────────────────
// BOSS BATTLES — every focus session is a fight.
// A distraction demon appears when the timer starts. Its HP bar
// IS the timer (truth over theater: HP mirrors real remaining
// time exactly — no fake progress). Stay on task and it dies.
// Self-contained: observes the existing timer DOM + wraps a few
// global functions if present. One <script> tag to install.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.__bossBattleLoaded) return;
  window.__bossBattleLoaded = true;

  // ── Boss roster ────────────────────────────────────────────
  var BOSSES = [
    {
      id: 'doomscroll', name: 'LORD DOOMSCROLL', title: 'Devourer of Hours',
      color: '#ef4444',
      taunts: ["Just one more scroll…", "Your thumb misses me.", "The feed is infinite. You are not."],
      hurt: ["My content! My precious content!", "Impossible. Nobody focuses anymore!", "You haven't checked ANYTHING in minutes!"],
      death: "NOOO… my engagement metrics…",
      svg: '<g><path d="M60 108 Q20 100 24 62 Q26 28 60 22 Q94 28 96 62 Q100 100 60 108Z" fill="url(#bbg)"/><rect x="44" y="52" width="32" height="46" rx="6" fill="#0a0a12" stroke="#ef4444" stroke-width="2"/><path d="M50 62 h20 M50 72 h20 M50 82 h14" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/><circle cx="44" cy="38" r="7" fill="#ef4444" class="bb-eye"/><circle cx="76" cy="38" r="7" fill="#ef4444" class="bb-eye"/><path d="M36 20 L46 30 M84 20 L74 30" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/></g>'
    },
    {
      id: 'hydra', name: 'THE NOTIFICATION HYDRA', title: 'It Always Has One More Head',
      color: '#f59e0b',
      taunts: ["*ding*", "*ding ding*", "You have 47 unread heads."],
      hurt: ["A head! You silenced a head!", "*muffled dinging*", "WHO put you on Do Not Disturb?!"],
      death: "*one final, pathetic ding*",
      svg: '<g><ellipse cx="60" cy="86" rx="34" ry="24" fill="url(#bbg)"/><g class="bb-h1"><path d="M38 70 Q22 48 30 30" stroke="#2a2442" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="30" cy="26" r="11" fill="url(#bbg)"/><circle cx="27" cy="24" r="3" fill="#f59e0b" class="bb-eye"/></g><g class="bb-h2"><path d="M60 66 Q60 40 60 26" stroke="#2a2442" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="60" cy="20" r="13" fill="url(#bbg)"/><circle cx="56" cy="18" r="3.5" fill="#f59e0b" class="bb-eye"/><circle cx="65" cy="18" r="3.5" fill="#f59e0b" class="bb-eye"/></g><g class="bb-h3"><path d="M82 70 Q98 50 92 32" stroke="#2a2442" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="91" cy="28" r="11" fill="url(#bbg)"/><circle cx="94" cy="26" r="3" fill="#f59e0b" class="bb-eye"/></g><circle cx="60" cy="86" r="4" fill="#f59e0b" opacity="0.7"/></g>'
    },
    {
      id: 'procrastinatus', name: 'SIR PROCRASTINATUS', title: 'Knight of Later',
      color: '#38bdf8',
      taunts: ["Do it tomorrow. Tomorrow-you is stronger.", "This can wait. Everything can wait.", "Why start now when never works too?"],
      hurt: ["You… you're doing it NOW?!", "Cease this immediate action at once!", "My schedule! You're ruining my nothing!"],
      death: "I'll get my revenge… eventually… someday…",
      svg: '<g><path d="M60 110 Q30 104 30 70 L30 40 Q45 30 60 30 Q75 30 90 40 L90 70 Q90 104 60 110Z" fill="url(#bbg)"/><path d="M38 46 L82 46 L78 62 L42 62 Z" fill="#0a0a12" stroke="#38bdf8" stroke-width="2"/><rect x="44" y="50" width="10" height="6" rx="3" fill="#38bdf8" class="bb-eye"/><rect x="66" y="50" width="10" height="6" rx="3" fill="#38bdf8" class="bb-eye"/><path d="M60 18 L60 34 M50 24 L70 24" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/><path d="M40 78 Q60 88 80 78" stroke="#38bdf8" stroke-width="2" fill="none" opacity="0.5"/></g>'
    },
    {
      id: 'algorithm', name: 'THE ALGORITHM', title: 'It Knows What You Like',
      color: '#a78bfa',
      taunts: ["Recommended for you: quitting.", "Users like you also abandoned this task.", "I have a video you NEED to see."],
      hurt: ["Recalculating… recalculating…", "This behavior does not fit your profile!", "ERROR: user retention failing."],
      death: "Session… terminated… by user…",
      svg: '<g><circle cx="60" cy="64" r="40" fill="url(#bbg)"/><circle cx="60" cy="64" r="26" fill="none" stroke="#a78bfa" stroke-width="2" opacity="0.5" class="bb-ring"/><circle cx="60" cy="64" r="16" fill="#0a0a12"/><circle cx="60" cy="64" r="9" fill="#a78bfa" class="bb-eye"/><circle cx="57" cy="61" r="2.5" fill="#fff" opacity="0.9"/><path d="M24 40 L34 48 M96 40 L86 48 M24 88 L34 80 M96 88 L86 80" stroke="#a78bfa" stroke-width="3" stroke-linecap="round" opacity="0.6"/></g>'
    },
    {
      id: 'snooze', name: 'MARQUIS DE SNOOZE', title: 'Five More Minutes',
      color: '#34d399',
      taunts: ["Five more minutes. That's all. Five.", "The bed remembers you.", "Yaaawn… doesn't that sound nice…"],
      hurt: ["I'm awake! I'm— no I'm not.", "So much… energy… disgusting…", "You woke me up FOR THIS?!"],
      death: "Fine… I'll sleep… forever…",
      svg: '<g><ellipse cx="60" cy="78" rx="38" ry="32" fill="url(#bbg)"/><path d="M34 44 Q40 24 60 24 Q80 24 86 44 L80 50 Q60 40 40 50Z" fill="#0a0a12" stroke="#34d399" stroke-width="2"/><path d="M42 66 Q48 62 54 66 M66 66 Q72 62 78 66" stroke="#34d399" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M52 88 Q60 92 68 88" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" fill="none"/><text x="88" y="34" fill="#34d399" font-size="14" font-weight="bold" class="bb-zz">z</text><text x="96" y="24" fill="#34d399" font-size="18" font-weight="bold" class="bb-zz2">Z</text></g>'
    }
  ];

  // ── HUD ────────────────────────────────────────────────────
  var hud = document.createElement('div');
  hud.id = 'bb-hud';
  hud.innerHTML =
    '<style>' +
    '#bb-hud{position:fixed;left:50%;transform:translateX(-50%);bottom:70px;z-index:9991;width:min(430px,94vw);' +
      'display:none;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;pointer-events:none;}' +
    '#bb-hud.bb-show{display:block;animation:bb-enter .55s cubic-bezier(.34,1.56,.64,1);}' +
    '@keyframes bb-enter{0%{transform:translateX(-50%) translateY(40px) scale(.8);opacity:0}100%{transform:translateX(-50%) translateY(0) scale(1);opacity:1}}' +
    '#bb-card{background:rgba(10,9,18,0.94);border:1px solid rgba(139,92,246,0.35);border-radius:18px;' +
      'box-shadow:0 18px 60px rgba(0,0,0,0.6),0 0 40px rgba(124,58,237,0.12);padding:12px 14px;backdrop-filter:blur(10px);}' +
    '.bb-shake{animation:bb-shakeA .4s ease;}' +
    '@keyframes bb-shakeA{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}' +
    '#bb-top{display:flex;align-items:center;gap:12px;}' +
    '#bb-boss{width:74px;height:74px;flex-shrink:0;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.5));}' +
    '#bb-boss svg{width:100%;height:100%;}' +
    '.bb-eye{animation:bb-glow 2.2s ease-in-out infinite;}' +
    '@keyframes bb-glow{0%,100%{opacity:1}50%{opacity:.45}}' +
    '.bb-ring{animation:bb-spin 9s linear infinite;transform-origin:60px 64px;}' +
    '@keyframes bb-spin{to{transform:rotate(360deg)}}' +
    '.bb-h1{animation:bb-sway 3s ease-in-out infinite;transform-origin:38px 70px;}' +
    '.bb-h3{animation:bb-sway 3.4s ease-in-out infinite reverse;transform-origin:82px 70px;}' +
    '@keyframes bb-sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}' +
    '.bb-zz{animation:bb-glow 2.6s ease-in-out infinite}.bb-zz2{animation:bb-glow 2.6s ease-in-out infinite 1.3s}' +
    '#bb-info{flex:1;min-width:0;}' +
    '#bb-name{font-size:14px;font-weight:900;letter-spacing:.05em;color:#f5f7ff;}' +
    '#bb-title{font-size:10.5px;color:#8b87a8;font-style:italic;margin-bottom:6px;}' +
    '#bb-hpwrap{height:14px;background:rgba(255,255,255,0.07);border-radius:8px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);}' +
    '#bb-hp{height:100%;width:100%;border-radius:8px;transition:width 1s linear;' +
      'background:linear-gradient(90deg,#dc2626,#f87171);box-shadow:0 0 12px rgba(239,68,68,0.5);}' +
    '#bb-hptxt{font-size:10px;color:#8b87a8;margin-top:4px;display:flex;justify-content:space-between;}' +
    '#bb-speech{margin-top:8px;font-size:12px;color:#e8e6f5;background:rgba(255,255,255,0.05);' +
      'border-left:3px solid rgba(139,92,246,0.6);border-radius:6px;padding:6px 9px;min-height:16px;}' +
    '#bb-dmg-layer{position:absolute;inset:0;pointer-events:none;overflow:visible;}' +
    '.bb-dmg{position:absolute;font-weight:900;font-size:17px;color:#fbbf24;text-shadow:0 2px 6px rgba(0,0,0,0.7);' +
      'animation:bb-float 1.3s ease-out forwards;}' +
    '@keyframes bb-float{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-46px) scale(1.25)}}' +
    '#bb-banner{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%) scale(.6);z-index:9992;display:none;' +
      'text-align:center;pointer-events:none;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;}' +
    '#bb-banner.bb-show{display:block;animation:bb-bann .7s cubic-bezier(.34,1.56,.64,1) forwards;}' +
    '@keyframes bb-bann{to{transform:translate(-50%,-50%) scale(1)}}' +
    '#bb-banner h1{margin:0;font-size:44px;font-weight:900;letter-spacing:.08em;' +
      'background:linear-gradient(90deg,#fbbf24,#f59e0b);-webkit-background-clip:text;background-clip:text;color:transparent;' +
      'text-shadow:0 0 40px rgba(251,191,36,0.35);}' +
    '#bb-banner p{margin:6px 0 0;font-size:14px;color:#e8e6f5;}' +
    '@media (max-width:640px){#bb-hud{bottom:58px}#bb-boss{width:56px;height:56px}#bb-banner h1{font-size:32px}}' +
    '</style>' +
    '<div id="bb-card">' +
      '<div id="bb-top">' +
        '<div id="bb-boss"></div>' +
        '<div id="bb-info">' +
          '<div id="bb-name"></div><div id="bb-title"></div>' +
          '<div id="bb-hpwrap"><div id="bb-hp"></div></div>' +
          '<div id="bb-hptxt"><span id="bb-hpnum"></span><span>HP = time left. Focus is damage.</span></div>' +
        '</div>' +
      '</div>' +
      '<div id="bb-speech"></div>' +
      '<div id="bb-dmg-layer"></div>' +
    '</div>';
  var banner = document.createElement('div');
  banner.id = 'bb-banner';

  function mount() {
    if (!document.body) return setTimeout(mount, 300);
    document.body.appendChild(hud);
    document.body.appendChild(banner);
  }
  mount();

  var $ = function (id) { return document.getElementById(id); };

  // ── Battle state (mirrors the REAL timer — never invents progress) ──
  var battle = null; // { boss, totalSec, lastRemain, lastDisplay, stuckTicks, tauntTimer }

  function parseTimer() {
    var el = $('timer-display');
    if (!el) return null;
    var m = /^(\d{2}):(\d{2})$/.exec(el.textContent.trim());
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }
  function phaseLabel() {
    var el = $('timer-phase-label');
    return el ? el.textContent.trim().toLowerCase() : '';
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function speak(line, ms) {
    var el = $('bb-speech');
    if (!el) return;
    el.textContent = '“' + line + '”';
    clearTimeout(speak._t);
    if (ms) speak._t = setTimeout(function () { el.textContent = ''; }, ms);
  }

  function damageNumber() {
    var layer = $('bb-dmg-layer');
    if (!layer || !battle) return;
    var d = document.createElement('div');
    d.className = 'bb-dmg';
    d.textContent = '-' + (8 + Math.floor(Math.random() * 9));
    d.style.left = (18 + Math.random() * 60) + '%';
    d.style.top = '8px';
    layer.appendChild(d);
    setTimeout(function () { d.remove(); }, 1400);
    $('bb-card').classList.remove('bb-shake');
    void $('bb-card').offsetWidth;
    $('bb-card').classList.add('bb-shake');
  }

  function startBattle(totalSec) {
    var idx = (new Date().getDate() + (parseInt(localStorage.getItem('bbKills') || '0', 10))) % BOSSES.length;
    var boss = BOSSES[idx];
    battle = { boss: boss, totalSec: totalSec, lastRemain: totalSec, stuckTicks: 0, dmgTimer: null, tauntTimer: null };

    $('bb-boss').innerHTML =
      '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="bbg" cx="50%" cy="35%" r="75%">' +
      '<stop offset="0%" stop-color="#3a3356"/><stop offset="100%" stop-color="#17131f"/></radialGradient></defs>' +
      boss.svg + '</svg>';
    $('bb-name').textContent = boss.name;
    $('bb-name').style.color = boss.color;
    $('bb-title').textContent = boss.title;
    $('bb-hp').style.width = '100%';
    hud.classList.add('bb-show');
    speak(pick(boss.taunts), 6000);

    battle.dmgTimer = setInterval(function () {
      if (battle && battle.stuckTicks < 3) damageNumber();
    }, 12000 + Math.random() * 6000);
    battle.tauntTimer = setInterval(function () {
      if (!battle) return;
      var hpPct = battle.lastRemain / battle.totalSec;
      speak(pick(hpPct < 0.35 ? battle.boss.hurt : battle.boss.taunts), 6500);
    }, 45000 + Math.random() * 30000);
  }

  function endBattle() {
    if (!battle) return;
    clearInterval(battle.dmgTimer);
    clearInterval(battle.tauntTimer);
    battle = null;
    hud.classList.remove('bb-show');
  }

  function showBanner(html, ms) {
    banner.innerHTML = html;
    banner.classList.add('bb-show');
    setTimeout(function () { banner.classList.remove('bb-show'); }, ms || 3800);
  }

  function victory() {
    if (!battle) return;
    var boss = battle.boss;
    speak(boss.death, 4000);
    try { localStorage.setItem('bbKills', String((parseInt(localStorage.getItem('bbKills') || '0', 10)) + 1)); } catch (e) {}
    var kills = parseInt(localStorage.getItem('bbKills') || '1', 10);
    setTimeout(function () {
      endBattle();
      showBanner('<h1>VICTORY</h1><p>' + boss.name + ' defeated · lifetime boss kills: ' + kills + '</p>', 4200);
    }, 1300);
  }

  function defeat(reason) {
    if (!battle) return;
    var boss = battle.boss;
    endBattle();
    showBanner('<h1 style="background:linear-gradient(90deg,#ef4444,#f87171);-webkit-background-clip:text;background-clip:text;">' +
      boss.name.split(' ').slice(-1)[0] + ' WINS</h1><p>' + (reason || 'The session ended early. He will be back.') + '</p>', 3600);
  }

  // ── Observe the real timer (500ms poll — theater synced to truth) ──
  var wasFocus = false;
  setInterval(function () {
    var remain = parseTimer();
    var label = phaseLabel();
    var isFocus = remain !== null && remain > 0 && label !== 'break' && label !== 'idle';

    if (isFocus && !battle && remain > 30) {
      startBattle(remain);
    } else if (battle) {
      if (label === 'break') { victory(); wasFocus = false; return; }
      if (label === 'idle' || remain === null) { defeat(); wasFocus = false; return; }
      // paused detection: timer text frozen
      if (remain === battle.lastRemain) {
        battle.stuckTicks++;
        if (battle.stuckTicks === 5) speak('Taking a breather? I heal when you hesitate. (Not really. But emotionally, yes.)', 5000);
      } else {
        battle.stuckTicks = 0;
        battle.lastRemain = remain;
        $('bb-hp').style.width = Math.max(0, Math.min(100, (remain / battle.totalSec) * 100)) + '%';
        $('bb-hpnum').textContent = Math.ceil(remain / 60) + ' min of HP left';
        if (remain <= 0) victory();
      }
    }
    wasFocus = isFocus;
  }, 500);

  // ── React to the page's own actions when available ─────────
  if (typeof window.logMove === 'function') {
    var _lm = window.logMove;
    window.logMove = function (type) {
      _lm.apply(this, arguments);
      if (!battle) return;
      if (type === 'recover') { damageNumber(); speak(pick(battle.boss.hurt), 5000); }
    };
  }
  document.addEventListener('visibilitychange', function () {
    if (battle && document.hidden === false) {
      speak('You LEFT? Mid-battle? Bold. I noted it in my little demon journal.', 6000);
    }
  });
})();
