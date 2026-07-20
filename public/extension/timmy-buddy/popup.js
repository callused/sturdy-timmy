// Timmy Buddy — popup dashboard
const STAGES = [
  { min: 0, name: 'Little Timmy', next: 300 },
  { min: 300, name: 'Timmy', next: 1500 },
  { min: 1500, name: 'Silverback', next: 6000 },
  { min: 6000, name: 'The Guardian', next: null }
];

function stageFor(m) {
  let s = STAGES[0];
  for (const st of STAGES) if (m >= st.min) s = st;
  return s;
}

function fmtMin(sec) { return Math.round((sec || 0) / 60) + 'm'; }

let currentDomain = null;

async function activeDomain() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tab && tab.url ? new URL(tab.url).hostname.replace(/^www\./, '') : null;
  } catch { return null; }
}

async function render() {
  const { timmy: s } = await chrome.storage.local.get('timmy');
  if (!s) return;
  currentDomain = await activeDomain();

  const e = s.economy || {};
  document.getElementById('bananas').textContent = '🍌 ' + (e.bananas || 0);

  const stage = stageFor(e.totalFocusMin || 0);
  document.getElementById('stage').textContent = 'Stage ' + (STAGES.indexOf(stage) + 1) + '/4 — ' + stage.name;

  const cats = (s.stats && s.stats.secondsByCategory) || {};
  const drift = (cats.entertainment || 0) + (cats.social || 0) + (cats.shopping || 0) + (cats.gambling || 0);
  document.getElementById('focusMin').textContent = (e.totalFocusMin || 0) >= 60 ? Math.round(e.totalFocusMin / 60 * 10) / 10 + 'h' : (e.totalFocusMin || 0) + 'm';
  document.getElementById('driftMin').textContent = fmtMin(drift);
  document.getElementById('recov').textContent = e.recoveries || 0;

  if (stage.next) {
    const prev = stage.min;
    const pct = Math.min(100, Math.round(((e.totalFocusMin || 0) - prev) / (stage.next - prev) * 100));
    document.getElementById('evoBar').style.width = pct + '%';
    document.getElementById('evoLabel').textContent = pct + '% to ' + stageFor(stage.next).name + ' (' + stage.next + ' total focus min)';
  } else {
    document.getElementById('evoBar').style.width = '100%';
    document.getElementById('evoLabel').textContent = 'Final form reached. The jungle bows.';
  }

  // top sites
  const sitesEl = document.getElementById('sites');
  const sites = Object.entries((s.stats && s.stats.siteSeconds) || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  sitesEl.innerHTML = sites.length
    ? sites.map(([d, sec]) => `<div class="site"><span>${d}</span><span class="t">${fmtMin(sec)}</span></div>`).join('')
    : '<div class="site"><span class="t">Nothing tracked yet today.</span></div>';

  // focus button
  const btn = document.getElementById('focusBtn');
  if (s.focus && s.focus.active) {
    const left = Math.max(0, Math.ceil((s.focus.endsAt - Date.now()) / 60000));
    btn.textContent = '⏱ ' + left + ' min left — click to end';
    btn.classList.add('active');
    btn.onclick = async () => { await chrome.runtime.sendMessage({ type: 'FOCUS_ABORT' }); render(); };
  } else {
    btn.textContent = '🎯 Start 25-min focus';
    btn.classList.remove('active');
    btn.onclick = async () => { await chrome.runtime.sendMessage({ type: 'FOCUS_START', minutes: 25 }); render(); };
  }

  // toggles
  const muted = document.getElementById('muted');
  muted.checked = !!(s.settings && s.settings.muted);
  muted.onchange = () => chrome.runtime.sendMessage({ type: 'SET_SETTINGS', settings: { muted: muted.checked } });

  const hideHere = document.getElementById('hideHere');
  const hidden = (s.settings && s.settings.hiddenSites) || [];
  hideHere.checked = currentDomain ? hidden.includes(currentDomain) : false;
  hideHere.disabled = !currentDomain;
  hideHere.onchange = () => {
    const list = hideHere.checked
      ? [...new Set([...hidden, currentDomain])]
      : hidden.filter(d => d !== currentDomain);
    chrome.runtime.sendMessage({ type: 'SET_SETTINGS', settings: { hiddenSites: list } });
  };
}

render();
setInterval(render, 5000);
