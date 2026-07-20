// background.js — Sturdy Awareness service worker
// Tracks active tab time, fires nudges on interval, resets daily

const STORAGE_KEY = 'siteTimes';
const NUDGE_KEY = 'nudgeInterval';
const LAST_NUDGE_KEY = 'lastNudge';

// ── Helpers ──────────────────────────────────────────────────────────────────

async function getSiteTimes() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || {};
}

async function setSiteTimes(times) {
  await chrome.storage.local.set({ [STORAGE_KEY]: times });
}

async function getNudgeInterval() {
  const result = await chrome.storage.local.get(NUDGE_KEY);
  return result[NUDGE_KEY] || 30; // default 30 min
}

async function getLastNudge() {
  const result = await chrome.storage.local.get(LAST_NUDGE_KEY);
  return result[LAST_NUDGE_KEY] || 0;
}

async function setLastNudge(domain) {
  await chrome.storage.local.set({ [LAST_NUDGE_KEY]: { domain, time: Date.now() } });
}

function getDayKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

async function incrementTime(tabId, url) {
  if (!url || url.startsWith('chrome')) return;

  try {
    const hostname = new URL(url).hostname;
    const times = await getSiteTimes();
    const day = getDayKey();

    if (!times[day]) times[day] = {};

    // Accumulate seconds for this domain
    if (!times[day][hostname]) {
      times[day][hostname] = { seconds: 0, lastTick: Date.now() };
    }

    const now = Date.now();
    const elapsed = Math.floor((now - (times[day][hostname].lastTick || now)) / 1000);
    times[day][hostname].seconds += elapsed;
    times[day][hostname].lastTick = now;

    await setSiteTimes(times);

    // Check if we should nudge
    await checkNudge(hostname, times[day][hostname].seconds);
  } catch (e) {
    // ignore invalid URLs
  }
}

async function checkNudge(hostname, totalSeconds) {
  const interval = await getNudgeInterval();
  const intervalMs = interval * 60 * 1000;
  const lastNudge = await getLastNudge();

  if (totalSeconds >= intervalMs && (Date.now() - lastNudge.time) >= intervalMs) {
    const minutes = Math.floor(totalSeconds / 60);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: '⏱️ Still intentional?',
      message: `You've been on ${hostname} for ${minutes} minutes.\nTimmy is watching.`,
      buttons: [{ title: 'Yes, I am' }, { title: 'No, I drifted' }]
    });
    await setLastNudge(hostname);
  }
}

// ── Alarm handler (ticks every 5 seconds to update active tab time) ──────────

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'tick') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0 && tabs[0].url) {
        incrementTime(tabs[0].id, tabs[0].url);
      }
    });
  }
});

// ── Tab tracking ─────────────────────────────────────────────────────────────

let activeTabId = null;
let tickInterval = null;

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  activeTabId = activeInfo.tabId;
  try {
    const tab = await chrome.tabs.get(activeTabId);
    if (tab.url) await incrementTime(activeTabId, tab.url);
  } catch (e) { /* ignore */ }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && tab.url) {
    incrementTime(tabId, tab.url);
  }
});

// ── Notification buttons ──────────────────────────────────────────────────────

chrome.notifications.onButtonClicked.addListener((notifId, btnIdx) => {
  chrome.notifications.clear(notifId);
  if (btnIdx === 0) {
    // marked as intentional — snooze for 15min
    setLastNudge({ domain: '__snooze__', time: Date.now() + 15 * 60 * 1000 });
  }
});

// ── Startup ──────────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async () => {
  // Reset nudge interval to default
  await chrome.storage.local.set({ [NUDGE_KEY]: 30, [LAST_NUDGE_KEY]: { domain: '', time: 0 } });
  // Schedule tick alarm every 5 seconds
  chrome.alarms.create('tick', { periodInMinutes: 1 / 12 }); // every 5s
});

// Ensure alarm is running even on normal startup
chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create('tick', { periodInMinutes: 1 / 12 });
});