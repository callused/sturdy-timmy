// ─────────────────────────────────────────────────────────────────────────────
// Sturdy — Options Page Script
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_KEYS = {
  blocklist:                'sturdy_blocklist',
  thresholdMinutes:         'sturdy_threshold_minutes',
  notificationSoundEnabled: 'sturdy_notification_sound',
  sturdyPoints:             'sturdy_points',
  streakData:               'sturdy_streak_data',
  sessionState:             'sturdy_session_state',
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

// ─── DOM ──────────────────────────────────────────────────────────────────

const blocklistTextarea = document.getElementById('blocklist-textarea')
const thresholdInput    = document.getElementById('threshold-input')
const soundToggle       = document.getElementById('sound-toggle')
const btnClear          = document.getElementById('btn-clear')
const saveIndicator     = document.getElementById('save-indicator')

// ─── Storage helpers ────────────────────────────────────────────────────────

function getStorage(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (items) => resolve(items))
  })
}

function setStorage(items) {
  return new Promise((resolve) => {
    chrome.storage.local.set(items, resolve)
  })
}

// ─── Save indicator ────────────────────────────────────────────────────────

let indicatorTimer = null

function showSaved() {
  saveIndicator.classList.add('visible')
  clearTimeout(indicatorTimer)
  indicatorTimer = setTimeout(() => {
    saveIndicator.classList.remove('visible')
  }, 2000)
}

// ─── Load current settings ─────────────────────────────────────────────────

async function loadSettings() {
  const items = await getStorage([
    STORAGE_KEYS.blocklist,
    STORAGE_KEYS.thresholdMinutes,
    STORAGE_KEYS.notificationSoundEnabled,
  ])

  const blocklist = items[STORAGE_KEYS.blocklist]
  blocklistTextarea.value = (Array.isArray(blocklist) && blocklist.length > 0
    ? blocklist
    : DEFAULT_BLOCKLIST
  ).join('\n')

  thresholdInput.value = items[STORAGE_KEYS.thresholdMinutes] || 5
  soundToggle.checked = !!(items[STORAGE_KEYS.notificationSoundEnabled])
}

loadSettings()

// ─── Auto-save handlers ────────────────────────────────────────────────────

blocklistTextarea.addEventListener('input', async () => {
  const lines = blocklistTextarea.value
    .split('\n')
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l.length > 0)

  await setStorage({ [STORAGE_KEYS.blocklist]: lines })
  showSaved()
})

thresholdInput.addEventListener('change', async () => {
  let val = parseInt(thresholdInput.value, 10)
  if (isNaN(val) || val < 1) val = 1
  if (val > 120) val = 120
  thresholdInput.value = val
  await setStorage({ [STORAGE_KEYS.thresholdMinutes]: val })
  showSaved()
})

soundToggle.addEventListener('change', async () => {
  await setStorage({ [STORAGE_KEYS.notificationSoundEnabled]: soundToggle.checked })
  showSaved()
})

// ─── Clear data ───────────────────────────────────────────────────────────

btnClear.addEventListener('click', async () => {
  const confirmed = window.confirm(
    'Clear all Sturdy data? This will reset your points, streaks, and all settings. This cannot be undone.'
  )
  if (!confirmed) return

  await new Promise((resolve) => {
    chrome.storage.local.clear(resolve)
  })

  window.location.reload()
})
