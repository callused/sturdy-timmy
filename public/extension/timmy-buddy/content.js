// ─────────────────────────────────────────────────────────────
// Timmy Buddy — content script
// A silverback gorilla who lives on every page, watches, talks,
// and occasionally admits he's a cartoon in your browser.
// Runs in a closed Shadow DOM so page CSS can't touch him.
// Also runs standalone in preview.html via a localStorage shim.
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.__timmyBuddyLoaded) return;
  window.__timmyBuddyLoaded = true;
  if (window.top !== window.self) return; // top frame only

  // ── chrome.* shim so preview.html works in a plain browser tab ──
  const IS_EXT = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id;
  const shimState = { focus: { active: false }, economy: { bananas: 5, totalFocusMin: 0, sessionsCompleted: 0, recoveries: 0, overrides: 0, unlocked: [], equipped: null }, settings: { muted: false, snoozeUntil: 0, hiddenSites: [] }, stats: { tabCount: 7, opens: {}, siteSeconds: {} } };
  function send(msg) {
    if (IS_EXT) {
      return new Promise(resolve => {
        try { chrome.runtime.sendMessage(msg, resp => resolve(resp || {})); }
        catch (e) { resolve({}); }
      });
    }
    // preview shim
    const saved = JSON.parse(localStorage.getItem('timmyPreview') || 'null') || shimState;
    if (msg.type === 'GET_CONTEXT') {
      return Promise.resolve({ state: saved, category: 'entertainment', opensToday: 4, secondsToday: 380 });
    }
    if (msg.type === 'FOCUS_START') saved.focus = { active: true, endsAt: Date.now() + msg.minutes * 60000, minutes: msg.minutes, startedAt: Date.now() };
    if (msg.type === 'FOCUS_ABORT') saved.focus = { active: false };
    if (msg.type === 'SPEND_BANANA' && saved.economy.bananas > 0) saved.economy.bananas--;
    if (msg.type === 'RECOVERY') { saved.economy.recoveries++; saved.economy.bananas++; }
    if (msg.type === 'OVERRIDE') saved.economy.overrides++;
    if (msg.type === 'UNLOCK_ITEM' && saved.economy.bananas >= msg.cost) { saved.economy.bananas -= msg.cost; saved.economy.unlocked.push(msg.id); }
    if (msg.type === 'EQUIP_ITEM') saved.economy.equipped = msg.id;
    localStorage.setItem('timmyPreview', JSON.stringify(saved));
    return Promise.resolve({ ok: true, state: saved });
  }

  const DOMAIN = location.hostname.replace(/^www\./, '');
  const DISTRACTION_CATS = ['entertainment', 'social', 'shopping', 'gambling'];

  // ── Cosmetics catalog ─────────────────────────────────────
  const ITEMS = [
    { id: 'headphones', name: 'Lo-fi Headphones', cost: 10, emoji: '🎧' },
    { id: 'bowtie',     name: 'Serious Bowtie',   cost: 20, emoji: '🎀' },
    { id: 'glasses',    name: 'Deep Work Glasses',cost: 35, emoji: '🕶️' },
    { id: 'crown',      name: 'Crown of Focus',   cost: 60, emoji: '👑' },
    { id: 'aura',       name: 'Guardian Aura',    cost: 100, emoji: '🌌' }
  ];

  function stageFor(totalFocusMin) {
    if (totalFocusMin >= 6000) return { n: 4, name: 'The Guardian', scale: 1.15 };
    if (totalFocusMin >= 1500) return { n: 3, name: 'Silverback', scale: 1.08 };
    if (totalFocusMin >= 300)  return { n: 2, name: 'Timmy', scale: 1.0 };
    return { n: 1, name: 'Little Timmy', scale: 0.9 };
  }

  // ── Lines library ─────────────────────────────────────────
  const L = {
    firstRun: [
      "I'm Timmy. I live in your browser now. This is my corner. Click me when you're ready to stop pretending.",
      "New troop member detected: you. I'm Timmy. I watch. I judge gently. I hand out bananas for actual work."
    ],
    greetMorning: ["Morning. The jungle woke up hours ago.", "Coffee, then one real task. In that order. Go.", "New day. Same goal. Don't make me repeat yesterday's speech."],
    greetEvening: ["Evening shift, huh. Respect — if it's actually work.", "It's late. Make it count or make it sleep."],
    idle: [
      "Still here. Still watching. It's kind of my whole thing.",
      "I did 400 push-ups while you read that paragraph. Pixels are light.",
      "Quiet is good. Quiet is where the work lives.",
      "Every minute you focus, somewhere a banana appears. That's just science I made up. But the bananas are real.",
      "The troop doesn't wait. But I'll wait. I'm literally installed."
    ],
    fourthWall: [
      "I'm not a real gorilla. I'm 60 kilobytes of judgment with great eyebrows.",
      "You have {tabs} tabs open. I live in every single one. It's crowded in here.",
      "Sometimes I wonder what's outside the viewport. Then I remember: more tabs.",
      "You can drag me around, you know. I stay where you put me. Unlike your attention.",
      "Technically I only exist when you look at me. So thanks for this. Now work.",
      "I saw the developer console once. Cold place. Don't send me back."
    ],
    dataCallouts: [
      "You've opened {domain} {opens} times today. I counted. Counting is free. Focus isn't.",
      "That's {mins} minutes on this page. I've just been standing here. In your browser. Watching.",
      "It's {hour}:00 and we both remember what you said this morning."
    ],
    distraction: {
      'youtube.com': ["One video. That was the deal you made with yourself {opens} visits ago.", "The algorithm knows you better than your goals do. Prove it wrong."],
      'tiktok.com': ["This app is designed by 400 engineers to beat you. I'm one gorilla. Help me out here.", "Blink twice if the scroll has you. I'll wait. I can't leave."],
      'x.com': ["Nothing on this website has ever finished anyone's assignment.", "You're not arguing with them. You're arguing with your deadline."],
      'twitter.com': ["Nothing on this website has ever finished anyone's assignment."],
      'instagram.com': ["Their highlight reel vs. your unfinished work. Unfair fight. Leave.", "You checked this {opens} times today. It hasn't changed. You could."],
      'reddit.com': ["47 more comments won't change the verdict. Your task is still open in another tab. I checked."],
      'netflix.com': ["'Are you still watching?' Even Netflix is starting to sound like me."],
      'amazon.com': ["The cart can wait. The deadline can't. Also you don't need a third desk lamp."],
      generic: ["Drift detected. Not mad. Just... loudly aware.", "This isn't the task. We both know this isn't the task.", "You wandered here on autopilot. I watched it happen in real time."]
    },
    focusStart: ["Locked in. {mins} minutes. I'll hold the perimeter.", "Timer's mine now. You just work. I don't blink. Ever. Watch.", "Good. The jungle respects motion. Go."],
    focusDone: ["{mins} minutes. Done. +{reward} 🍌. That's what keeping your word feels like.", "Session complete. Bananas earned, not given. Big difference.", "Proof logged. Do it again tomorrow and I'll almost smile."],
    focusAbort: ["Ended early. No bananas. No lecture either — the empty ledger says it for me."],
    focusDrift: ["HEY. We're mid-session and you're HERE? Get back. Now.", "The timer is still running. So is your excuse. Only one of them counts."],
    recovery: ["THAT. That's the whole product. You came back. +1 🍌.", "Recovered in under a minute. That's rarer than you think. Banana earned."],
    override: ["Override logged. I don't do shame. I do memory.", "Your call. I'll be here when the regret loads."],
    pet: ["Fine. That was nice. Back to work.", "You can't pet your way out of a deadline. ...two more seconds.", "I am a serious accountability instrument. *happy gorilla noise*", "Petting logged. Productivity impact: unclear. Morale: up."],
    feed: ["Mmph. Earn more. Focus earns bananas.", "*chomp* ...okay. OKAY. One task. Let's go.", "Banana accepted. Contract renewed."],
    broke: ["No bananas. You know how bananas work here. Focus. Earn. Return."],
    snooze: ["Fine. One hour. I'll be right here. Not watching. (Watching.)"],
    night: ["It's past midnight. Even silverbacks sleep. This scroll won't fix anything a bed can't."]
  };

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function fill(s, ctx) {
    return s.replace('{tabs}', ctx.tabs || '9').replace('{domain}', DOMAIN)
      .replace('{opens}', ctx.opens ?? 'several').replace('{mins}', ctx.mins ?? '25')
      .replace('{reward}', ctx.reward ?? '5').replace('{hour}', String(new Date().getHours()).padStart(2, '0'));
  }

  // ── Shadow DOM root ───────────────────────────────────────
  const host = document.createElement('div');
  host.id = 'timmy-buddy-host';
  host.style.cssText = 'all:initial; position:fixed; z-index:2147483646; right:24px; bottom:24px; width:0; height:0;';
  const root = host.attachShadow({ mode: 'closed' });
  (document.body || document.documentElement).appendChild(host);

  root.innerHTML = `
  <style>
    :host { all: initial; }
    * { box-sizing: border-box; font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; }
    #wrap { position: absolute; right: 0; bottom: 0; width: 110px; user-select: none; -webkit-user-select: none; }
    #timmy { width: 110px; height: 110px; cursor: grab; filter: drop-shadow(0 6px 14px rgba(0,0,0,0.35)); transition: transform .18s ease; transform-origin: 50% 100%; }
    #timmy:active { cursor: grabbing; }
    #timmy:hover { transform: scale(1.05); }

    /* breathing */
    #gorilla { animation: breathe 3.4s ease-in-out infinite; transform-origin: 50% 90%; }
    @keyframes breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.025); } }
    /* blink */
    .lid { transform: scaleY(0); transform-origin: center 30%; animation: blink 4.6s infinite; }
    @keyframes blink { 0%, 94%, 100% { transform: scaleY(0); } 96%, 98% { transform: scaleY(1); } }

    .mood-happy #gorilla { animation: bounce .5s ease 2, breathe 3.4s ease-in-out infinite .8s; }
    @keyframes bounce { 0%,100% { transform: translateY(0); } 40% { transform: translateY(-12px); } }
    .mood-alert #gorilla { animation: stomp .35s ease 3, breathe 2s ease-in-out infinite 1.2s; }
    @keyframes stomp { 0%,100% { transform: rotate(0); } 30% { transform: rotate(-3.5deg); } 70% { transform: rotate(3.5deg); } }
    .mood-alert .eye-glow { opacity: 1; }
    .mood-proud #gorilla { animation: puff .8s ease 1, breathe 3.4s ease-in-out infinite 1s; }
    @keyframes puff { 0%,100% { transform: scale(1); } 45% { transform: scale(1.09); } }
    .mood-sleep .eye { opacity: 0; } .mood-sleep .lid-closed { opacity: 1 !important; }
    .brow { transition: transform .25s ease; }
    .mood-alert .brow-l { transform: translateY(4px) rotate(12deg); }
    .mood-alert .brow-r { transform: translateY(4px) rotate(-12deg); }
    .mood-happy .mouth-happy, .mood-proud .mouth-happy { opacity: 1; }
    .mood-happy .mouth-flat, .mood-proud .mouth-flat { opacity: 0; }

    #zzz { position: absolute; top: -8px; right: 4px; font-size: 15px; color: #c4b5fd; opacity: 0; pointer-events: none; }
    .mood-sleep #zzz { opacity: 1; animation: floatz 2.4s ease-in-out infinite; }
    @keyframes floatz { 0% { transform: translateY(0); opacity:.9 } 100% { transform: translateY(-16px); opacity:0 } }

    #aura { opacity: 0; }
    .has-aura #aura { opacity: 1; animation: aurapulse 3s ease-in-out infinite; }
    @keyframes aurapulse { 0%,100% { opacity: .55; } 50% { opacity: .95; } }

    /* speech bubble */
    #bubble { position: absolute; bottom: 118px; right: 0; min-width: 190px; max-width: 260px;
      background: rgba(15,15,26,0.96); color: #f5f7ff; border: 1px solid rgba(139,92,246,0.45);
      border-radius: 14px 14px 4px 14px; padding: 11px 13px; font-size: 13px; line-height: 1.45;
      box-shadow: 0 10px 32px rgba(0,0,0,0.45), 0 0 24px rgba(124,58,237,0.15);
      opacity: 0; transform: translateY(6px) scale(.97); transition: all .22s cubic-bezier(.34,1.56,.64,1);
      pointer-events: none; }
    #bubble.show { opacity: 1; transform: translateY(0) scale(1); pointer-events: auto; }
    #bubble .btns { display: flex; gap: 7px; margin-top: 9px; }
    #bubble button { flex: 1; border: none; border-radius: 8px; padding: 7px 8px; font-size: 12px; font-weight: 700; cursor: pointer; }
    #bubble .b-main { background: #7c3aed; color: #fff; }
    #bubble .b-main:hover { background: #8b5cf6; }
    #bubble .b-ghost { background: rgba(255,255,255,0.08); color: #cfd3e8; }
    #bubble .b-ghost:hover { background: rgba(255,255,255,0.15); }

    /* menu */
    #menu { position: absolute; bottom: 118px; right: 0; width: 210px; background: rgba(15,15,26,0.97);
      border: 1px solid rgba(139,92,246,0.4); border-radius: 14px; padding: 7px; display: none;
      box-shadow: 0 14px 40px rgba(0,0,0,0.5); }
    #menu.show { display: block; }
    #menu .mi { display: flex; align-items: center; gap: 9px; width: 100%; background: none; border: none;
      color: #e8e6f5; font-size: 12.5px; font-weight: 600; padding: 9px 10px; border-radius: 9px; cursor: pointer; text-align: left; }
    #menu .mi:hover { background: rgba(139,92,246,0.18); }
    #menu .hdr { font-size: 11px; color: #8b87a8; padding: 6px 10px 4px; display: flex; justify-content: space-between; }

    /* collection panel */
    #coll { position: absolute; bottom: 118px; right: 0; width: 240px; background: rgba(15,15,26,0.97);
      border: 1px solid rgba(139,92,246,0.4); border-radius: 14px; padding: 12px; display: none;
      box-shadow: 0 14px 40px rgba(0,0,0,0.5); color: #e8e6f5; }
    #coll.show { display: block; }
    #coll h4 { margin: 0 0 4px; font-size: 13px; }
    #coll .stage { font-size: 11px; color: #a78bfa; margin-bottom: 9px; }
    #coll .item { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: 9px; font-size: 12px; }
    #coll .item button { margin-left: auto; border: none; border-radius: 7px; padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer; background: #7c3aed; color: #fff; }
    #coll .item button.locked { background: rgba(255,255,255,0.1); color: #9b97b5; }
    #coll .item button.equipped { background: #22c55e; }
    #coll .back { width:100%; margin-top: 8px; background: rgba(255,255,255,0.08); border:none; color:#cfd3e8; border-radius: 8px; padding: 7px; cursor:pointer; font-size:12px; }

    #confetti span { position: absolute; font-size: 16px; animation: conf 1.4s ease-out forwards; pointer-events: none; }
    @keyframes conf { 0% { transform: translate(0,0) rotate(0); opacity: 1; } 100% { transform: translate(var(--dx), -90px) rotate(280deg); opacity: 0; } }
  </style>

  <div id="wrap">
    <div id="bubble"></div>
    <div id="menu"></div>
    <div id="coll"></div>
    <div id="zzz">💤</div>
    <div id="confetti"></div>
    <svg id="timmy" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="tb-fur" cx="50%" cy="35%" r="75%">
          <stop offset="0%" stop-color="#3d3654"/><stop offset="100%" stop-color="#1c1830"/>
        </radialGradient>
        <radialGradient id="tb-face" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stop-color="#565073"/><stop offset="100%" stop-color="#2c2745"/>
        </radialGradient>
        <radialGradient id="tb-eye" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stop-color="#e9e2ff"/><stop offset="45%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#6d28d9"/>
        </radialGradient>
        <filter id="tb-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.6"/>
        </filter>
      </defs>

      <ellipse id="aura" cx="60" cy="62" rx="54" ry="52" fill="none" stroke="#8b5cf6" stroke-width="2.5" opacity="0" filter="url(#tb-glow)"/>

      <g id="gorilla">
        <!-- arms -->
        <ellipse cx="18" cy="88" rx="13" ry="22" fill="url(#tb-fur)"/>
        <ellipse cx="102" cy="88" rx="13" ry="22" fill="url(#tb-fur)"/>
        <!-- body -->
        <ellipse cx="60" cy="86" rx="36" ry="30" fill="url(#tb-fur)"/>
        <ellipse id="silver-back" cx="60" cy="92" rx="26" ry="18" fill="#8e89a6" opacity="0"/>
        <!-- head -->
        <ellipse cx="60" cy="46" rx="32" ry="30" fill="url(#tb-fur)"/>
        <ellipse cx="27" cy="44" rx="7" ry="8" fill="url(#tb-fur)"/>
        <ellipse cx="93" cy="44" rx="7" ry="8" fill="url(#tb-fur)"/>
        <!-- face plate -->
        <ellipse cx="60" cy="50" rx="24" ry="22" fill="url(#tb-face)"/>
        <!-- brows -->
        <rect class="brow brow-l" x="40" y="34" width="16" height="5" rx="2.5" fill="#161225"/>
        <rect class="brow brow-r" x="64" y="34" width="16" height="5" rx="2.5" fill="#161225"/>
        <!-- eyes -->
        <g class="eye">
          <circle class="eye-glow" cx="48" cy="46" r="8" fill="#8b5cf6" opacity="0.35" filter="url(#tb-glow)"/>
          <circle class="eye-glow" cx="72" cy="46" r="8" fill="#8b5cf6" opacity="0.35" filter="url(#tb-glow)"/>
          <circle cx="48" cy="46" r="6" fill="url(#tb-eye)"/>
          <circle cx="72" cy="46" r="6" fill="url(#tb-eye)"/>
          <circle cx="46.5" cy="44" r="1.8" fill="#fff" opacity="0.9"/>
          <circle cx="70.5" cy="44" r="1.8" fill="#fff" opacity="0.9"/>
        </g>
        <rect class="lid" x="40" y="40" width="16" height="12" rx="6" fill="url(#tb-face)"/>
        <rect class="lid" x="64" y="40" width="16" height="12" rx="6" fill="url(#tb-face)"/>
        <rect class="lid-closed" x="40" y="44" width="16" height="5" rx="2.5" fill="#161225" opacity="0"/>
        <rect class="lid-closed" x="64" y="44" width="16" height="5" rx="2.5" fill="#161225" opacity="0"/>
        <!-- nose + mouth -->
        <ellipse cx="55" cy="58" rx="2.4" ry="1.6" fill="#161225"/>
        <ellipse cx="65" cy="58" rx="2.4" ry="1.6" fill="#161225"/>
        <path class="mouth-flat" d="M50 66 Q60 68 70 66" stroke="#161225" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path class="mouth-happy" d="M50 64 Q60 72 70 64" stroke="#161225" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="0"/>

        <!-- cosmetics -->
        <g id="cx-headphones" opacity="0">
          <path d="M30 40 Q60 8 90 40" stroke="#7c3aed" stroke-width="5" fill="none"/>
          <rect x="24" y="36" width="10" height="16" rx="5" fill="#7c3aed"/>
          <rect x="86" y="36" width="10" height="16" rx="5" fill="#7c3aed"/>
        </g>
        <g id="cx-bowtie" opacity="0">
          <path d="M60 74 L48 68 L48 80 Z" fill="#ef4444"/><path d="M60 74 L72 68 L72 80 Z" fill="#ef4444"/>
          <circle cx="60" cy="74" r="3" fill="#b91c1c"/>
        </g>
        <g id="cx-glasses" opacity="0">
          <rect x="39" y="40" width="18" height="12" rx="4" fill="#0e0c1a" stroke="#8b5cf6" stroke-width="1.5"/>
          <rect x="63" y="40" width="18" height="12" rx="4" fill="#0e0c1a" stroke="#8b5cf6" stroke-width="1.5"/>
          <line x1="57" y1="46" x2="63" y2="46" stroke="#8b5cf6" stroke-width="2"/>
        </g>
        <g id="cx-crown" opacity="0">
          <path d="M42 22 L48 12 L56 20 L60 8 L64 20 L72 12 L78 22 Z" fill="#fbbf24" stroke="#d97706" stroke-width="1.5"/>
        </g>
      </g>
    </svg>
  </div>`;

  const $ = sel => root.querySelector(sel);
  const wrap = $('#wrap'), timmy = $('#timmy'), bubble = $('#bubble'), menu = $('#menu'), coll = $('#coll');

  // ── State ─────────────────────────────────────────────────
  let ctx = { state: null, category: 'unknown', opens: 0, tabs: 0 };
  let bubbleTimer = null, dragMoved = false;

  function setMood(m) {
    wrap.className = 'mood-' + m + (ctx.state?.economy?.equipped === 'aura' ? ' has-aura' : '');
    if (m === 'happy' || m === 'proud' || m === 'alert') {
      setTimeout(() => { if (wrap.className.includes(m)) wrap.className = wrap.className.replace('mood-' + m, 'mood-calm'); }, 4000);
    }
  }

  function applyCosmetics() {
    ['headphones', 'bowtie', 'glasses', 'crown'].forEach(id => {
      const g = $('#cx-' + id); if (g) g.style.opacity = (ctx.state?.economy?.equipped === id) ? '1' : '0';
    });
    wrap.classList.toggle('has-aura', ctx.state?.economy?.equipped === 'aura');
    const stage = stageFor(ctx.state?.economy?.totalFocusMin || 0);
    timmy.style.width = timmy.style.height = Math.round(110 * stage.scale) + 'px';
    $('#silver-back').style.opacity = stage.n >= 3 ? '0.85' : '0';
  }

  // ── Speech ────────────────────────────────────────────────
  function say(text, opts = {}) {
    if (ctx.state?.settings?.muted && !opts.force) return;
    clearTimeout(bubbleTimer);
    bubble.innerHTML = '';
    const p = document.createElement('div');
    p.textContent = text;
    bubble.appendChild(p);
    if (opts.buttons) {
      const row = document.createElement('div'); row.className = 'btns';
      opts.buttons.forEach(b => {
        const btn = document.createElement('button');
        btn.className = b.ghost ? 'b-ghost' : 'b-main';
        btn.textContent = b.label;
        btn.addEventListener('click', e => { e.stopPropagation(); hideBubble(); b.onClick(); });
        row.appendChild(btn);
      });
      bubble.appendChild(row);
    }
    bubble.classList.add('show');
    bubbleTimer = setTimeout(hideBubble, opts.sticky ? 30000 : (opts.ms || 7000));
  }
  function hideBubble() { bubble.classList.remove('show'); }

  function confetti() {
    const c = $('#confetti');
    c.innerHTML = '';
    ['🍌','✨','🍌','💜','🍌','✨'].forEach((e, i) => {
      const s = document.createElement('span');
      s.textContent = e;
      s.style.left = (10 + i * 16) + 'px'; s.style.bottom = '70px';
      s.style.setProperty('--dx', ((i % 2 ? 1 : -1) * (14 + i * 7)) + 'px');
      s.style.animationDelay = (i * 0.07) + 's';
      c.appendChild(s);
    });
    setTimeout(() => (c.innerHTML = ''), 1800);
  }

  // ── Menu ──────────────────────────────────────────────────
  function toggleMenu() {
    if (menu.classList.contains('show')) { menu.classList.remove('show'); return; }
    coll.classList.remove('show'); hideBubble();
    const e = ctx.state.economy, focus = ctx.state.focus;
    menu.innerHTML = `
      <div class="hdr"><span>🍌 ${e.bananas}</span><span>${stageFor(e.totalFocusMin).name}</span></div>
      ${focus.active
        ? `<button class="mi" data-a="abort">⏹ End focus (${Math.max(0, Math.ceil((focus.endsAt - Date.now()) / 60000))} min left)</button>`
        : `<button class="mi" data-a="focus">🎯 Focus 25 min</button>`}
      <button class="mi" data-a="talk">🗣 Talk to me</button>
      <button class="mi" data-a="feed">🍌 Feed Timmy</button>
      <button class="mi" data-a="coll">🎒 Collection</button>
      <button class="mi" data-a="snooze">😴 Snooze 1 hour</button>
      <button class="mi" data-a="mute">${ctx.state.settings.muted ? '🔔 Unmute quips' : '🔕 Mute quips'}</button>`;
    menu.querySelectorAll('.mi').forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation(); menu.classList.remove('show'); action(b.dataset.a);
    }));
    menu.classList.add('show');
  }

  async function action(a) {
    switch (a) {
      case 'focus': {
        const r = await send({ type: 'FOCUS_START', minutes: 25 });
        if (r.state) ctx.state = r.state;
        setMood('alert');
        say(fill(pick(L.focusStart), { mins: 25 }), { force: true });
        break;
      }
      case 'abort': {
        const r = await send({ type: 'FOCUS_ABORT' });
        if (r.state) ctx.state = r.state;
        say(pick(L.focusAbort), { force: true });
        break;
      }
      case 'talk': {
        const bucket = Math.random() < 0.45 ? L.fourthWall : (Math.random() < 0.5 ? L.dataCallouts : L.idle);
        say(fill(pick(bucket), { tabs: ctx.tabs, opens: ctx.opens, mins: Math.round((ctx.seconds || 0) / 60) }), { force: true });
        setMood('happy');
        break;
      }
      case 'feed': {
        if ((ctx.state.economy.bananas || 0) < 1) { say(pick(L.broke), { force: true }); setMood('alert'); break; }
        const r = await send({ type: 'SPEND_BANANA' });
        if (r.state) ctx.state = r.state;
        setMood('happy'); confetti();
        say(pick(L.feed), { force: true });
        break;
      }
      case 'coll': renderCollection(); break;
      case 'snooze': {
        const until = Date.now() + 3600000;
        await send({ type: 'SET_SETTINGS', settings: { snoozeUntil: until } });
        say(pick(L.snooze), { force: true });
        setMood('sleep');
        setTimeout(() => { host.style.display = 'none'; }, 2500);
        break;
      }
      case 'mute': {
        const muted = !ctx.state.settings.muted;
        const r = await send({ type: 'SET_SETTINGS', settings: { muted } });
        if (r.state) ctx.state = r.state;
        say(muted ? 'Silent mode. I still see everything.' : "Voice restored. You'll regret this.", { force: true });
        break;
      }
    }
  }

  function renderCollection() {
    menu.classList.remove('show');
    const e = ctx.state.economy;
    const stage = stageFor(e.totalFocusMin);
    coll.innerHTML = `
      <h4>Timmy's Collection — 🍌 ${e.bananas}</h4>
      <div class="stage">Stage ${stage.n}/4: <b>${stage.name}</b> · ${e.totalFocusMin} focus min · ${e.recoveries} recoveries</div>
      ${ITEMS.map(it => {
        const owned = e.unlocked.includes(it.id);
        const equipped = e.equipped === it.id;
        const btn = equipped ? `<button class="equipped" data-id="${it.id}" data-a="unequip">On</button>`
          : owned ? `<button data-id="${it.id}" data-a="equip">Wear</button>`
          : `<button class="${e.bananas >= it.cost ? '' : 'locked'}" data-id="${it.id}" data-a="buy" data-cost="${it.cost}">${it.cost} 🍌</button>`;
        return `<div class="item"><span>${it.emoji}</span><span>${it.name}</span>${btn}</div>`;
      }).join('')}
      <button class="back">Close</button>`;
    coll.querySelectorAll('button[data-id]').forEach(b => b.addEventListener('click', async ev => {
      ev.stopPropagation();
      const { id, a, cost } = b.dataset;
      let r;
      if (a === 'buy') r = await send({ type: 'UNLOCK_ITEM', id, cost: Number(cost) });
      else if (a === 'equip') r = await send({ type: 'EQUIP_ITEM', id });
      else r = await send({ type: 'EQUIP_ITEM', id: null });
      if (r.state) { ctx.state = r.state; applyCosmetics(); renderCollection(); if (a === 'buy' && r.state.economy.unlocked.includes(id)) { confetti(); setMood('proud'); } }
    }));
    coll.querySelector('.back').addEventListener('click', ev => { ev.stopPropagation(); coll.classList.remove('show'); });
    coll.classList.add('show');
  }

  // ── Drag ──────────────────────────────────────────────────
  (function drag() {
    let sx, sy, or_, ob, dragging = false;
    timmy.addEventListener('pointerdown', e => {
      dragging = true; dragMoved = false;
      sx = e.clientX; sy = e.clientY;
      or_ = parseInt(host.style.right) || 24; ob = parseInt(host.style.bottom) || 24;
      timmy.setPointerCapture(e.pointerId);
    });
    timmy.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 6) dragMoved = true;
      host.style.right = Math.max(0, Math.min(window.innerWidth - 110, or_ - dx)) + 'px';
      host.style.bottom = Math.max(0, Math.min(window.innerHeight - 110, ob - dy)) + 'px';
    });
    timmy.addEventListener('pointerup', () => {
      dragging = false;
      if (dragMoved) {
        try { localStorage.setItem('timmyPos', JSON.stringify({ r: host.style.right, b: host.style.bottom })) } catch (e) {}
      }
    });
    try {
      const pos = JSON.parse(localStorage.getItem('timmyPos') || 'null');
      if (pos) { host.style.right = pos.r; host.style.bottom = pos.b; }
    } catch (e) {}
  })();

  // ── Click = pet / menu ────────────────────────────────────
  let lastPet = 0;
  timmy.addEventListener('click', e => {
    e.stopPropagation();
    if (dragMoved) { dragMoved = false; return; }
    if (menu.classList.contains('show') || coll.classList.contains('show')) {
      menu.classList.remove('show'); coll.classList.remove('show'); return;
    }
    // quick double click = pet; single = menu
    const now = Date.now();
    if (now - lastPet < 400) {
      setMood('happy'); confetti();
      say(pick(L.pet), { force: true });
    } else {
      setTimeout(() => { if (Date.now() - lastPet >= 380) toggleMenu(); }, 390);
    }
    lastPet = now;
  });
  document.addEventListener('click', () => { menu.classList.remove('show'); coll.classList.remove('show'); });

  // ── Behavior loops ────────────────────────────────────────
  async function refreshContext() {
    const r = await send({ type: 'GET_CONTEXT', domain: DOMAIN });
    if (!r || !r.state) return;
    ctx.state = r.state;
    ctx.category = r.category;
    ctx.opens = r.opensToday;
    ctx.seconds = r.secondsToday;
    ctx.tabs = r.state.stats?.tabCount || 0;
    applyCosmetics();

    // hidden / snoozed?
    const s = r.state.settings;
    if ((s.hiddenSites || []).includes(DOMAIN) || (s.snoozeUntil || 0) > Date.now()) {
      host.style.display = 'none';
    } else {
      host.style.display = '';
    }
  }

  function isDistraction() { return DISTRACTION_CATS.includes(ctx.category); }

  let nudged = false, focusNagAt = 0;
  async function behaviorTick() {
    await refreshContext();
    if (!ctx.state || host.style.display === 'none') return;
    const focus = ctx.state.focus;
    const hour = new Date().getHours();

    // mid-focus drift → immediate intervention (repeat max every 90s)
    if (focus.active && isDistraction()) {
      if (Date.now() - focusNagAt > 90000) {
        focusNagAt = Date.now();
        setMood('alert');
        say(pick(L.focusDrift), {
          force: true, sticky: true, buttons: [
            { label: '↩ Back to work (+1 🍌)', onClick: async () => { await send({ type: 'RECOVERY' }); setMood('proud'); confetti(); say(pick(L.recovery), { force: true }); if (history.length > 1) history.back(); } },
            { label: 'Override', ghost: true, onClick: async () => { await send({ type: 'OVERRIDE' }); say(pick(L.override), { force: true }); } }
          ]
        });
      }
      return;
    }

    // casual drift nudge after 2 min on a distraction site (once per page)
    if (!focus.active && isDistraction() && !nudged) {
      const onPageSec = (Date.now() - PAGE_LOADED) / 1000;
      if (onPageSec > 120) {
        nudged = true;
        setMood('alert');
        const siteLines = L.distraction[DOMAIN] || L.distraction.generic;
        say(fill(pick(Math.random() < 0.7 ? siteLines : L.dataCallouts), { opens: ctx.opens, mins: Math.round(ctx.seconds / 60), tabs: ctx.tabs }), { force: true, ms: 10000 });
      }
    }

    // late night
    if (hour >= 0 && hour < 5 && isDistraction() && Math.random() < 0.15) {
      setMood('sleep'); say(pick(L.night));
    }
  }

  function idleQuip() {
    if (!ctx.state || ctx.state.settings.muted || host.style.display === 'none') return;
    if (menu.classList.contains('show') || coll.classList.contains('show')) return;
    if (document.hidden) return;
    const bucket = Math.random() < 0.4 ? L.fourthWall : L.idle;
    say(fill(pick(bucket), { tabs: ctx.tabs, opens: ctx.opens }));
    setMood(Math.random() < 0.3 ? 'happy' : 'calm');
  }

  // storage-driven celebrations (focus completes even if this tab was idle)
  if (IS_EXT && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes.timmy) return;
      const ev = changes.timmy.newValue?.lastEvent;
      const prev = changes.timmy.oldValue?.lastEvent;
      if (!ev || (prev && prev.at === ev.at)) return;
      ctx.state = changes.timmy.newValue;
      applyCosmetics();
      if (ev.type === 'focus_done') {
        setMood('proud'); confetti();
        say(fill(pick(L.focusDone), { mins: ev.minutes, reward: ev.reward }), { force: true, ms: 12000 });
      }
    });
  }

  // ── Sturdy Connect bridge: the WEBSITE pays bananas here ───
  // Only trusted on sturdybuddy.com, only same-origin messages,
  // and the background worker rate-limits credits to 1 per 10 min.
  if (/(^|\.)sturdybuddy\.com$/.test(location.hostname)) {
    window.addEventListener('message', function (ev) {
      if (ev.origin !== location.origin || !ev.data) return;
      if (ev.data.type !== 'STURDY_FOCUS_COMPLETE' || ev.data.source !== 'sturdy-connect') return;
      var minutes = Math.min(120, Math.max(1, parseInt(ev.data.minutes, 10) || 25));
      send({ type: 'WEB_FOCUS_COMPLETE', minutes: minutes }).then(function (r) {
        if (r && r.credited) {
          ctx.state = r.state;
          applyCosmetics();
          setMood('proud'); confetti();
          say('You finished a real session on the site. +' + r.reward + ' 🍌 to the vault. The troop saw it. I saw it.', { force: true, ms: 9000 });
        }
      });
    });
  }

  // ── Boot ──────────────────────────────────────────────────
  const PAGE_LOADED = Date.now();
  refreshContext().then(() => {
    applyCosmetics();
    setMood('calm');
    let first = false;
    try { first = !localStorage.getItem('timmyMet'); } catch (e) {}
    if (first) {
      try { localStorage.setItem('timmyMet', '1'); } catch (e) {}
      setTimeout(() => { setMood('happy'); say(pick(L.firstRun), { force: true, ms: 12000 }); }, 1500);
    } else if (Math.random() < 0.25) {
      const hour = new Date().getHours();
      setTimeout(() => say(pick(hour < 12 ? L.greetMorning : L.greetEvening)), 2500);
    }
  });

  setInterval(behaviorTick, 20000);            // context + drift checks
  setInterval(idleQuip, (240 + Math.random() * 300) * 1000); // a quip every 4–9 min
})();
