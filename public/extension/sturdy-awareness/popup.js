// popup.js — Sturdy Awareness popup UI

const STORAGE_KEY = 'siteTimes';
const NUDGE_KEY = 'nudgeInterval';

async function getTodayData() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const times = result[STORAGE_KEY] || {};
  const day = new Date().toISOString().slice(0, 10);
  return times[day] || {};
}

async function getNudgeInterval() {
  const result = await chrome.storage.local.get(NUDGE_KEY);
  return result[NUDGE_KEY] || 30;
}

async function getCurrentTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length === 0) return null;
  return tabs[0];
}

function formatTime(seconds) {
  if (seconds < 60) return '<1m';
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return mins + 'm';
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function getDisplayDomain(hostname) {
  // Remove www. prefix
  return hostname.replace(/^www\//, '');
}

async function renderTopSites() {
  const todayData = await getTodayData();
  const currentTab = await getCurrentTab();
  const entries = Object.entries(todayData);

  // Sort by time descending
  entries.sort((a, b) => (b[1].seconds || 0) - (a[1].seconds || 0));

  const maxSeconds = entries.length > 0 ? (entries[0][1].seconds || 0) : 0;

  // Update current site
  const currentDomainEl = document.getElementById('currentDomain');
  const currentTimeEl = document.getElementById('currentTime');
  if (currentTab && currentTab.url) {
    try {
      const hostname = new URL(currentTab.url).hostname;
      const secs = todayData[hostname]?.seconds || 0;
      currentDomainEl.textContent = getDisplayDomain(hostname);
      currentTimeEl.textContent = formatTime(secs);
    } catch (e) {
      currentDomainEl.textContent = '—';
      currentTimeEl.textContent = '0m';
    }
  } else {
    currentDomainEl.textContent = '—';
    currentTimeEl.textContent = '0m';
  }

  // Render list
  const listInner = document.getElementById('sitesListInner');
  if (entries.length === 0) {
    listInner.innerHTML = '<div class="empty-state">No browsing data yet today.<br>Start browsing!</div>';
    return;
  }

  const top5 = entries.slice(0, 5);
  listInner.innerHTML = top5.map(([hostname, data], idx) => {
    const secs = data.seconds || 0;
    const barPct = maxSeconds > 0 ? Math.min(100, Math.round((secs / maxSeconds) * 100)) : 0;
    return `
      <div class="site-row">
        <div class="site-rank">${idx + 1}</div>
        <div class="site-info">
          <div class="site-name">${getDisplayDomain(hostname)}</div>
        </div>
        <div class="site-bar-wrap">
          <div class="site-bar"><div class="site-bar-fill" style="width:${barPct}%"></div></div>
          <div class="site-time">${formatTime(secs)}</div>
        </div>
      </div>
    `;
  }).join('');
}

// ── Settings ─────────────────────────────────────────────────────────────────

async function loadSettings() {
  const interval = await getNudgeInterval();
  document.querySelectorAll('.interval-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.minutes) === interval);
  });
}

document.getElementById('settingsToggle').addEventListener('click', () => {
  const panel = document.getElementById('settingsPanel');
  const shown = panel.style.display === 'block';
  panel.style.display = shown ? 'none' : 'block';
});

document.getElementById('intervalOptions').addEventListener('click', (e) => {
  const btn = e.target.closest('.interval-btn');
  if (!btn) return;

  const minutes = parseInt(btn.dataset.minutes);
  chrome.storage.local.set({ [NUDGE_KEY]: minutes });

  document.querySelectorAll('.interval-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
});

// ── Init ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  const now = new Date();
  const monthNames = ['January','February','March','April','May','June',
                      'July','August','September','October','November','December'];
  document.getElementById('todayLabel').textContent =
    `${monthNames[now.getMonth()]} ${now.getDate()}`;

  await loadSettings();
  await renderTopSites();

  // Refresh when popup opens (user may have switched tabs)
  chrome.tabs.onActivated.addListener(async () => {
    await renderTopSites();
  });
});