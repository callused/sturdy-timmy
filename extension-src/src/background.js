// ─────────────────────────────────────────────────────────────────────────────
// Sturdy — Background Service Worker (Manifest V3, standalone, no Electron)
// ─────────────────────────────────────────────────────────────────────────────
// Responsibilities:
//   1. Focus session state machine (pomodoro / deep work / focus sprint)
//   2. Track active tab time on distracting domains per session
//   3. Fire real OS Chrome notifications when threshold is hit
//   4. Maintain Sturdy Points and streak data in chrome.storage.local
// ─────────────────────────────────────────────────────────────────────────────

const SESSION_TYPES = {
  pomodoro:    { label: 'Pomodoro',      durationMs: 25 * 60 * 1000 },
  deepWork:    { label: 'Deep Work',      durationMs: 90 * 60 * 1000 },
  focusSprint: { label: 'Focus Sprint',  durationMs: 50 * 60 * 1000 },
}

const DEFAULT_BLOCKLIST = [
  'youtube.com', 'youtu.be',
  'reddit.com', 'old.reddit.com',
  'x.com', 'twitter.com',
  'instagram.com',
  'tiktok.com',
  'twitch.tv',
  'facebook.com',
  '9gag.com',
]

const DEFAULT_THRESHOLD_MINUTES = 5

const POINTS_SESSION_COMPLETE     = 10
const POINTS_PER_MINUTE_AVOID    = 1
const POINTS_DEDUCT_NOTIFICATION = 2

const STORAGE_KEYS = {
  blocklist:                'sturdy_blocklist',
  thresholdMinutes:         'sturdy_threshold_minutes',
  notificationSoundEnabled: 'sturdy_notification_sound',
  sessionState:             'sturdy_session_state',
  sturdyPoints:             'sturdy_points',
  streakData:               'sturdy_streak_data',
}

// ─── Active tab tracking state ────────────────────────────────────────────────

let lastActiveTabDomain  = null
let lastTickMs           = null
let trackedDistractingMs = 0   // accumulated this session

// ─────────────────────────────────────────────────────────────────────────────
// Storage helpers
// ─────────────────────────────────────────────────────────────────────────────

async function getStorage(key) {
  return new Promise((resolve) => {
    chrome.storage.local.get(key, (items) => resolve(items[key]))
  })
}

async function setStorage(key, value) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [key]: value }, resolve)
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Blocklist helpers
// ─────────────────────────────────────────────────────────────────────────────

function isDistractingDomain(domain, blocklist) {
  const d = (domain || '').toLowerCase().replace(/^www\./, '')
  for (const blocked of blocklist) {
    const b = blocked.toLowerCase()
    if (d === b || d.endsWith(`.${b}`)) return true
  }
  return false
}

async function getBlocklist() {
  const list = await getStorage(STORAGE_KEYS.blocklist)
  return Array.isArray(list) && list.length > 0 ? list : DEFAULT_BLOCKLIST
}

async function getThresholdMinutes() {
  const n = await getStorage(STORAGE_KEYS.thresholdMinutes)
  return typeof n === 'number' && n > 0 ? n : DEFAULT_THRESHOLD_MINUTES
}

// ─────────────────────────────────────────────────────────────────────────────
// Streak management
// ─────────────────────────────────────────────────────────────────────────────

async function updateStreak() {
  const streakData = await getStorage(STORAGE_KEYS.streakData) || { current: 0, lastSessionDate: null }
  const today = new Date().toISOString().split('T')[0]

  if (streakData.lastSessionDate === today) {
    // Already completed a session today — no change
    return streakData
  }

  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

  if (streakData.lastSessionDate === yesterday) {
    streakData.current += 1
  } else {
    streakData.current = 1
  }

  streakData.lastSessionDate = today
  await setStorage(STORAGE_KEYS.streakData, streakData)
  return streakData
}

// ─────────────────────────────────────────────────────────────────────────────
// Notification
// ─────────────────────────────────────────────────────────────────────────────

async function fireThresholdNotification(domain, minutes) {
  const threshold = await getThresholdMinutes()

  try {
    await chrome.notifications.create('sturdy-distraction', {
      type:     'basic',
      iconUrl:  'icons/icon48.png',
      title:    'Timmy says: Get back to work.',
      message:  `You've been on ${domain} for ${minutes} minute${minutes === 1 ? '' : 's'}. Focus up.`,
      priority: 2,
      buttons: [
        { title: 'Yes, I am' },
        { title: 'No, I drifted' },
      ],
    })
  } catch (err) {
    console.warn('[Sturdy] Failed to create notification:', err)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// End session — point calculation
// ─────────────────────────────────────────────────────────────────────────────

async function endSession() {
  const state = await getStorage(STORAGE_KEYS.sessionState)
  if (!state || state.status !== 'active') return

  const sessionDurationMs = SESSION_TYPES[state.type]?.durationMs || 25 * 60 * 1000
  const totalMinutes      = Math.round(sessionDurationMs / 60000)
  const distractingMinutes = Math.round(trackedDistractingMs / 60000)
  const avoidMinutes     = Math.max(0, totalMinutes - distractingMinutes)

  let pointsEarned = 0
  let pointsDeducted = 0

  const completedWithoutThreshold = (state.notificationsTriggered || 0) === 0
  if (completedWithoutThreshold) {
    pointsEarned += POINTS_SESSION_COMPLETE
  }

  pointsEarned  += avoidMinutes * POINTS_PER_MINUTE_AVOID
  pointsDeducted += (state.notificationsTriggered || 0) * POINTS_DEDUCT_NOTIFICATION

  const netPoints = pointsEarned - pointsDeducted

  // Update points balance
  const currentPoints = (await getStorage(STORAGE_KEYS.sturdyPoints)) || 0
  await setStorage(STORAGE_KEYS.sturdyPoints, Math.max(0, currentPoints + netPoints))

  // Update streak
  if (completedWithoutThreshold) {
    await updateStreak()
  }

  // Persist ended session summary (kept for popup display)
  const summary = {
    status:                  'ended',
    type:                    state.type,
    startedAt:               state.startedAt,
    durationMs:              sessionDurationMs,
    distractingTimeMs:       trackedDistractingMs,
    notificationsTriggered:  state.notificationsTriggered || 0,
    completedWithoutThreshold,
    pointsEarned,
    pointsDeducted,
    netPoints,
    avoidMinutes,
    endedAt: Date.now(),
  }

  await setStorage(STORAGE_KEYS.sessionState, summary)
  return summary
}

// ─────────────────────────────────────────────────────────────────────────────
// Tick — called every second by alarm
// ─────────────────────────────────────────────────────────────────────────────

async function tick() {
  const state = await getStorage(STORAGE_KEYS.sessionState)
  if (!state || state.status !== 'active') return

  const nowMs = Date.now()
  const elapsedMs = nowMs - (state.startedAt || nowMs)

  // Auto-end if session duration has elapsed
  const sessionDurationMs = SESSION_TYPES[state.type]?.durationMs || 25 * 60 * 1000
  if (elapsedMs >= sessionDurationMs) {
    await endSession()
    return
  }

  // Track active tab time on distracting domains
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (!activeTab || !activeTab.url) return

    let domain = ''
    try {
      const url = new URL(activeTab.url)
      domain = url.hostname.replace(/^www\./, '')
    } catch { return }

    const blocklist = await getBlocklist()

    if (isDistractingDomain(domain, blocklist)) {
      if (lastTickMs === null) {
        lastTickMs = nowMs
        lastActiveTabDomain = domain
        return
      }

      const deltaMs = nowMs - lastTickMs

      // Only accumulate if still on the same domain (or immediately consecutive)
      if (domain === lastActiveTabDomain) {
        trackedDistractingMs += deltaMs

        // Check threshold
        const thresholdMs  = (await getThresholdMinutes()) * 60 * 1000
        const thresholdHit = Math.floor(trackedDistractingMs / thresholdMs)
        const prevThresholdHit = Math.floor((trackedDistractingMs - deltaMs) / thresholdMs)

        if (thresholdHit > prevThresholdHit && thresholdHit > 0) {
          const minutes = thresholdHit
          const newState = await getStorage(STORAGE_KEYS.sessionState)
          if (newState && newState.status === 'active') {
            const updatedState = {
              ...newState,
              notificationsTriggered: (newState.notificationsTriggered || 0) + 1,
            }
            await setStorage(STORAGE_KEYS.sessionState, updatedState)
            await fireThresholdNotification(domain, minutes)
          }
        }
      }
    }

    lastTickMs = nowMs
    lastActiveTabDomain = domain
  } catch (err) {
    // Tab query can fail for chrome:// URLs — safe to ignore
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Message handler from popup
// ─────────────────────────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, _sendResponse) => {
  if (!msg || !msg.type) return

  if (msg.type === 'START_SESSION') {
    // Reset tick state
    lastTickMs           = null
    lastActiveTabDomain  = null
    trackedDistractingMs = 0

    const sessionState = {
      status:                 'active',
      type:                  msg.sessionType || 'pomodoro',
      startedAt:             Date.now(),
      durationMs:            SESSION_TYPES[msg.sessionType || 'pomodoro'].durationMs,
      distractingTimeMs:     0,
      notificationsTriggered: 0,
      completedWithoutThreshold: false,
    }

    setStorage(STORAGE_KEYS.sessionState, sessionState)
    return
  }

  if (msg.type === 'END_SESSION') {
    endSession()
    return
  }

  if (msg.type === 'GET_STATE') {
    // Return current state for popup polling
    Promise.all([
      getStorage(STORAGE_KEYS.sessionState),
      getStorage(STORAGE_KEYS.sturdyPoints),
      getStorage(STORAGE_KEYS.streakData),
    ]).then(([sessionState, sturdyPoints, streakData]) => {
      chrome.runtime.sendMessage({
        type: 'STATE_UPDATE',
        sessionState:  sessionState || { status: 'idle' },
        sturdyPoints:  sturdyPoints  || 0,
        streakData:    streakData     || { current: 0, lastSessionDate: null },
      })
    })
    return
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// Startup / install — initialize defaults
// ─────────────────────────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async () => {
  // Initialize default storage values
  const existing = await getStorage(STORAGE_KEYS.blocklist)
  if (!existing) {
    await setStorage(STORAGE_KEYS.blocklist, DEFAULT_BLOCKLIST)
  }

  const existingThreshold = await getStorage(STORAGE_KEYS.thresholdMinutes)
  if (existingThreshold === undefined) {
    await setStorage(STORAGE_KEYS.thresholdMinutes, DEFAULT_THRESHOLD_MINUTES)
  }

  const existingPoints = await getStorage(STORAGE_KEYS.sturdyPoints)
  if (existingPoints === undefined) {
    await setStorage(STORAGE_KEYS.sturdyPoints, 0)
  }

  const existingStreak = await getStorage(STORAGE_KEYS.streakData)
  if (!existingStreak) {
    await setStorage(STORAGE_KEYS.streakData, { current: 0, lastSessionDate: null })
  }

  const existingSession = await getStorage(STORAGE_KEYS.sessionState)
  if (!existingSession) {
    await setStorage(STORAGE_KEYS.sessionState, { status: 'idle' })
  }

  // Clean up any stale "ended" sessions from before install
  const session = await getStorage(STORAGE_KEYS.sessionState)
  if (session && session.status === 'ended') {
    // Already has summary — don't overwrite
  }

  // Schedule the tick alarm (1-second period via periodInMinutes decimal)
  chrome.alarms.create('tick', { periodInMinutes: 1 / 60 })
})

// ─────────────────────────────────────────────────────────────────────────────
// Alarm tick — keep-alive + active tab time tracking
// ─────────────────────────────────────────────────────────────────────────────

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'tick') {
    tick()
  }
})
