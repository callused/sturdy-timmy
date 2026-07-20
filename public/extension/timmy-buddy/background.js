// Timmy Buddy — service worker
// Time accounting per site/category, focus session engine, banana ledger, badge.
// All data stays in chrome.storage.local. No network calls. Ever.

const CATEGORY = {
  // distraction
  'youtube.com': 'entertainment', 'netflix.com': 'entertainment', 'twitch.tv': 'entertainment',
  'tiktok.com': 'entertainment', 'instagram.com': 'entertainment', 'hulu.com': 'entertainment',
  'disneyplus.com': 'entertainment', 'max.com': 'entertainment', 'hbomax.com': 'entertainment',
  'primevideo.com': 'entertainment', 'crunchyroll.com': 'entertainment', 'spotify.com': 'entertainment',
  'soundcloud.com': 'entertainment', 'chess.com': 'entertainment', 'espn.com': 'entertainment',
  'imdb.com': 'entertainment', 'peacocktv.com': 'entertainment',
  'x.com': 'social', 'twitter.com': 'social', 'reddit.com': 'social', 'facebook.com': 'social',
  'threads.net': 'social', 'snapchat.com': 'social', 'pinterest.com': 'social', 'discord.com': 'social',
  '9gag.com': 'social', 'tumblr.com': 'social',
  'amazon.com': 'shopping', 'ebay.com': 'shopping', 'etsy.com': 'shopping', 'bestbuy.com': 'shopping',
  'walmart.com': 'shopping', 'target.com': 'shopping', 'newegg.com': 'shopping', 'temu.com': 'shopping',
  'shein.com': 'shopping', 'aliexpress.com': 'shopping',
  'draftkings.com': 'gambling', 'fanduel.com': 'gambling', 'bet365.com': 'gambling',
  'betmgm.com': 'gambling', 'pokerstars.com': 'gambling', 'stake.com': 'gambling',
  // work / school (protected)
  'github.com': 'work', 'gitlab.com': 'work', 'stackoverflow.com': 'work', 'docs.google.com': 'work',
  'drive.google.com': 'work', 'sheets.google.com': 'work', 'slides.google.com': 'work',
  'notion.so': 'work', 'figma.com': 'work', 'linear.app': 'work', 'slack.com': 'work',
  'mail.google.com': 'work', 'outlook.com': 'work', 'trello.com': 'work', 'asana.com': 'work',
  'clickup.com': 'work', 'monday.com': 'work', 'miro.com': 'work', 'canva.com': 'work',
  'vercel.com': 'work', 'render.com': 'work', 'replit.com': 'work', 'codepen.io': 'work',
  'localhost': 'work', 'chatgpt.com': 'work', 'claude.ai': 'work', 'sturdybuddy.com': 'work',
  'wikipedia.org': 'school', 'khanacademy.org': 'school', 'coursera.org': 'school',
  'udemy.com': 'school', 'quizlet.com': 'school', 'canvas.instructure.com': 'school',
  'chegg.com': 'school', 'duolingo.com': 'school', 'scholar.google.com': 'school', 'edx.org': 'school'
};

const DISTRACTION = new Set(['entertainment', 'social', 'shopping', 'gambling']);

function domainOf(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    return h;
  } catch { return null; }
}

function classify(domain) {
  if (!domain) return 'unknown';
  if (CATEGORY[domain]) return CATEGORY[domain];
  const parts = domain.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (CATEGORY[parent]) return CATEGORY[parent];
  }
  return 'unknown';
}

function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

const DEFAULT_STATE = {
  stats: { date: null, secondsByCategory: {}, siteSeconds: {}, opens: {}, tabCount: 0 },
  history: [],   // last 7 days of stats
  economy: { bananas: 3, totalFocusMin: 0, sessionsCompleted: 0, recoveries: 0, overrides: 0, unlocked: [], equipped: null },
  settings: { muted: false, snoozeUntil: 0, hiddenSites: [] },
  focus: { active: false, startedAt: 0, endsAt: 0, minutes: 0 },
  lastEvent: null  // { type, at } — content scripts react to this via storage.onChanged
};

async function getState() {
  const raw = await chrome.storage.local.get('timmy');
  const s = raw.timmy || {};
  // deep-ish merge with defaults
  return {
    stats: { ...DEFAULT_STATE.stats, ...(s.stats || {}) },
    history: s.history || [],
    economy: { ...DEFAULT_STATE.economy, ...(s.economy || {}) },
    settings: { ...DEFAULT_STATE.settings, ...(s.settings || {}) },
    focus: { ...DEFAULT_STATE.focus, ...(s.focus || {}) },
    lastEvent: s.lastEvent || null
  };
}

async function setState(state) {
  await chrome.storage.local.set({ timmy: state });
}

function rolloverIfNeeded(state) {
  const today = todayKey();
  if (state.stats.date !== today) {
    if (state.stats.date) {
      state.history.unshift(state.stats);
      state.history = state.history.slice(0, 7);
    }
    state.stats = { date: today, secondsByCategory: {}, siteSeconds: {}, opens: {}, tabCount: state.stats.tabCount || 0 };
  }
  return state;
}

// ── Install / boot ───────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create('tick', { periodInMinutes: 1 });
  const state = rolloverIfNeeded(await getState());
  state.lastEvent = { type: 'installed', at: Date.now() };
  await setState(state);
});

chrome.runtime.onStartup?.addListener(() => {
  chrome.alarms.create('tick', { periodInMinutes: 1 });
});

// ── Tab opens counter ────────────────────────────────────────
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.url) return;
  const domain = domainOf(tab.url);
  if (!domain) return;
  const state = rolloverIfNeeded(await getState());
  state.stats.opens[domain] = (state.stats.opens[domain] || 0) + 1;
  await setState(state);
});

// ── Per-minute accounting ────────────────────────────────────
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'tick') return onTick();
  if (alarm.name === 'focus-end') return onFocusEnd();
});

async function onTick() {
  let state = rolloverIfNeeded(await getState());

  try {
    const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const all = await chrome.tabs.query({});
    state.stats.tabCount = all.length;
    if (active && active.url) {
      const domain = domainOf(active.url);
      if (domain) {
        const cat = classify(domain);
        state.stats.siteSeconds[domain] = (state.stats.siteSeconds[domain] || 0) + 60;
        state.stats.secondsByCategory[cat] = (state.stats.secondsByCategory[cat] || 0) + 60;
      }
    }
  } catch (e) { /* no focused window (browser minimized) — skip */ }

  // Focus badge countdown
  if (state.focus.active) {
    const remaining = Math.max(0, Math.ceil((state.focus.endsAt - Date.now()) / 60000));
    chrome.action.setBadgeText({ text: String(remaining) });
    chrome.action.setBadgeBackgroundColor({ color: '#7c3aed' });
    if (Date.now() >= state.focus.endsAt) { await setState(state); return onFocusEnd(); }
  } else {
    chrome.action.setBadgeText({ text: '' });
  }

  await setState(state);
}

// ── Focus sessions ───────────────────────────────────────────
async function onFocusEnd() {
  const state = await getState();
  if (!state.focus.active) return;
  const minutes = state.focus.minutes || 25;
  state.focus = { active: false, startedAt: 0, endsAt: 0, minutes: 0 };
  state.economy.totalFocusMin += minutes;
  state.economy.sessionsCompleted += 1;
  const reward = Math.max(1, Math.round(minutes / 5)); // 25 min = 5 bananas
  state.economy.bananas += reward;
  state.lastEvent = { type: 'focus_done', minutes, reward, at: Date.now() };
  chrome.action.setBadgeText({ text: '🍌' });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 60000);
  await setState(state);
  chrome.alarms.clear('focus-end');
}

// ── Messages from content script / popup ────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    let state = rolloverIfNeeded(await getState());

    switch (msg.type) {
      case 'GET_CONTEXT': {
        const domain = msg.domain || null;
        sendResponse({
          state,
          category: classify(domain),
          opensToday: domain ? (state.stats.opens[domain] || 0) : 0,
          secondsToday: domain ? (state.stats.siteSeconds[domain] || 0) : 0
        });
        return;
      }
      case 'FOCUS_START': {
        const minutes = Math.min(120, Math.max(5, msg.minutes || 25));
        state.focus = { active: true, startedAt: Date.now(), endsAt: Date.now() + minutes * 60000, minutes };
        state.lastEvent = { type: 'focus_start', minutes, at: Date.now() };
        chrome.alarms.create('focus-end', { when: state.focus.endsAt });
        chrome.action.setBadgeText({ text: String(minutes) });
        chrome.action.setBadgeBackgroundColor({ color: '#7c3aed' });
        break;
      }
      case 'FOCUS_ABORT': {
        state.focus = { active: false, startedAt: 0, endsAt: 0, minutes: 0 };
        state.lastEvent = { type: 'focus_abort', at: Date.now() };
        chrome.alarms.clear('focus-end');
        chrome.action.setBadgeText({ text: '' });
        break;
      }
      case 'RECOVERY': {
        state.economy.recoveries += 1;
        state.economy.bananas += 1; // recovery is rewarded — that's the whole product
        state.lastEvent = { type: 'recovery', at: Date.now() };
        break;
      }
      case 'OVERRIDE': {
        state.economy.overrides += 1;
        state.lastEvent = { type: 'override', at: Date.now() };
        break;
      }
      case 'SPEND_BANANA': {
        if (state.economy.bananas > 0) state.economy.bananas -= 1;
        break;
      }
      case 'UNLOCK_ITEM': {
        const { id, cost } = msg;
        if (!state.economy.unlocked.includes(id) && state.economy.bananas >= cost) {
          state.economy.bananas -= cost;
          state.economy.unlocked.push(id);
          state.lastEvent = { type: 'unlocked', id, at: Date.now() };
        }
        break;
      }
      case 'EQUIP_ITEM': {
        state.economy.equipped = msg.id; // null to unequip
        break;
      }
      case 'WEB_FOCUS_COMPLETE': {
        // A completed session on sturdybuddy.com itself. Rate-limited: max one credit / 10 min.
        const now = Date.now();
        if (now - (state.lastWebCreditAt || 0) < 10 * 60 * 1000) {
          sendResponse({ ok: true, credited: false, state });
          return;
        }
        const mins = Math.min(120, Math.max(1, msg.minutes || 25));
        const reward = Math.max(1, Math.round(mins / 5));
        state.lastWebCreditAt = now;
        state.economy.totalFocusMin += mins;
        state.economy.sessionsCompleted += 1;
        state.economy.bananas += reward;
        state.lastEvent = { type: 'web_focus_done', minutes: mins, reward, at: now };
        await setState(state);
        sendResponse({ ok: true, credited: true, reward, state });
        return;
      }
      case 'SET_SETTINGS': {
        state.settings = { ...state.settings, ...msg.settings };
        break;
      }
    }

    await setState(state);
    sendResponse({ ok: true, state });
  })();
  return true; // async sendResponse
});
