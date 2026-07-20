// ─────────────────────────────────────────────────────────────────────────────
// Sturdy — Popup Script
// ─────────────────────────────────────────────────────────────────────────────

const SESSION_DURATIONS = {
  pomodoro:    25 * 60,
  deepWork:    90 * 60,
  focusSprint: 50 * 60,
}

const SESSION_LABELS = {
  pomodoro:    'Pomodoro',
  deepWork:    'Deep Work',
  focusSprint: 'Focus Sprint',
}

// ─── DOM refs ───────────────────────────────────────────────────────────────

const $ = (id) => document.getElementById(id)

const pointsValue       = $('points-value')
const streakValue       = $('streak-value')
const viewIdle          = $('view-idle')
const viewActive        = $('view-active')
const viewEnded         = $('view-ended')
const sessionTypeLabel  = $('active-session-type')
const timerDisplay      = $('timer-display')
const distractingBadge  = $('distracting-badge')
const distractingTime   = $('distracting-time')
const btnStart          = $('btn-start')
const btnEnd           = $('btn-end')
const btnAnother        = $('btn-another')
const btnSettings       = $('btn-settings')
const typePills         = document.querySelectorAll('.type-pill')

// Summary elements
const summaryTotal      = $('summary-total')
const summaryDistracting = $('summary-distracting')
const summaryAvoided    = $('summary-avoided')
const summaryBonus      = $('summary-bonus')
const summaryAvoidReward = $('summary-avoid-reward')
const summaryDeduct     = $('summary-deduct')
const summaryNet        = $('summary-net')

// ─── State ─────────────────────────────────────────────────────────────────

let selectedType    = 'pomodoro'
let pollInterval    = null
let lastState       = null

// ─── Storage helpers ──────────────────────────────────────────────────────

function getStorage(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (items) => resolve(items))
  })
}

// ─── Type pill selection ───────────────────────────────────────────────────

typePills.forEach((pill) => {
  pill.addEventListener('click', () => {
    typePills.forEach((p) => p.classList.remove('selected'))
    pill.classList.add('selected')
    selectedType = pill.dataset.type
  })
})

// ─── Timer formatting ─────────────────────────────────────────────────────

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

// ─── Poll state from background ──────────────────────────────────────────

async function pollState() {
  // Ask background for current state
  try {
    chrome.runtime.sendMessage({ type: 'GET_STATE' })
  } catch {
    // Background may not be ready yet
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'STATE_UPDATE') return
  renderAll(msg.sessionState, msg.sturdyPoints, msg.streakData)
})

// ─── Render helpers ────────────────────────────────────────────────────────

function renderAll(state, points, streak) {
  lastState = state

  // Update stats always
  pointsValue.textContent = points || 0
  streakValue.textContent = streak?.current || 0

  const status = state?.status || 'idle'

  if (status === 'idle') {
    renderIdle()
  } else if (status === 'active') {
    renderActive(state)
  } else if (status === 'ended') {
    renderEnded(state)
  }
}

function renderIdle() {
  viewIdle.classList.remove('hidden')
  viewActive.classList.add('hidden')
  viewEnded.classList.add('hidden')
}

function renderActive(state) {
  viewIdle.classList.add('hidden')
  viewActive.classList.remove('hidden')
  viewEnded.classList.add('hidden')

  sessionTypeLabel.textContent = SESSION_LABELS[state.type] || 'Focus Session'

  // Countdown timer
  const elapsed   = Date.now() - (state.startedAt || Date.now())
  const remaining = Math.max(0, (state.durationMs || 0) - elapsed)
  const totalSec  = Math.round((state.durationMs || 0) / 1000)
  const remainSec = Math.round(remaining / 1000)

  timerDisplay.textContent = formatTime(remainSec)
  timerDisplay.classList.remove('ended')

  // Distracting time badge
  const distractingSec = Math.round((state.distractingTimeMs || 0) / 1000)
  const distractingMin = Math.round(distractingSec / 60)
  if (distractingMin > 0) {
    distractingBadge.classList.remove('hidden')
    distractingTime.textContent = `${distractingMin}m`
  } else {
    distractingBadge.classList.add('hidden')
  }
}

function renderEnded(state) {
  viewIdle.classList.add('hidden')
  viewActive.classList.add('hidden')
  viewEnded.classList.remove('hidden')

  const totalMin      = Math.round((state.durationMs || 0) / 60000)
  const distractMin   = Math.round((state.distractingTimeMs || 0) / 60000)
  const avoidMin      = Math.max(0, totalMin - distractMin)

  summaryTotal.textContent           = `${totalMin} min`
  summaryDistracting.textContent     = `${distractMin} min`
  summaryAvoided.textContent         = `${avoidMin} min`

  const bonus   = state.completedWithoutThreshold ? 10 : 0
  const deduct  = (state.notificationsTriggered || 0) * 2
  const net     = (state.pointsEarned !== undefined) ? state.netPoints : (bonus + avoidMin - deduct)

  summaryBonus.textContent           = bonus > 0 ? `+${bonus}`  : '—'
  summaryBonus.className              = 'val ' + (bonus > 0 ? 'positive' : 'neutral')

  summaryAvoidReward.textContent      = avoidMin > 0 ? `+${avoidMin}` : '—'
  summaryAvoidReward.className        = 'val ' + (avoidMin > 0 ? 'positive' : 'neutral')

  summaryDeduct.textContent          = deduct > 0 ? `-${deduct}`  : '—'
  summaryDeduct.className            = 'val ' + (deduct > 0 ? 'negative' : 'neutral')

  summaryNet.textContent             = net >= 0 ? `+${net}` : `${net}`
  summaryNet.className               = 'val ' + (net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral')

  timerDisplay.classList.add('ended')
  timerDisplay.textContent = 'Done!'
}

// ─── Actions ───────────────────────────────────────────────────────────────

btnStart.addEventListener('click', () => {
  chrome.runtime.sendMessage({
    type:         'START_SESSION',
    sessionType: selectedType,
  })
  // Immediately switch UI to active state with a "pending" poll
  renderActive({ status: 'active', type: selectedType, startedAt: Date.now(), durationMs: SESSION_DURATIONS[selectedType] * 1000, distractingTimeMs: 0, notificationsTriggered: 0 })
})

btnEnd.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'END_SESSION' })
})

btnAnother.addEventListener('click', () => {
  // Reset to idle view
  chrome.runtime.sendMessage({ type: 'GET_STATE' })
})

btnSettings.addEventListener('click', () => {
  chrome.runtime.openOptionsPage()
})

// ─── Lifecycle ─────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  pollState()
  pollInterval = setInterval(pollState, 1000)
})

window.addEventListener('unload', () => {
  clearInterval(pollInterval)
})
