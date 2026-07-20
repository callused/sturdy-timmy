// ─────────────────────────────────────────────────────────────────────────────
// Popup script — displays bridge connection status and live tab metadata
//
// Uses chrome.runtime.getBackgroundPage() (deprecated in MV3, so we use
// chrome.runtime.sendMessage to request state from the service worker instead).
// ─────────────────────────────────────────────────────────────────────────────

import { classifyTab } from './classifier.js'

const statusBadge  = document.getElementById('status-badge')
const statusDot    = document.getElementById('status-dot')
const statusText   = document.getElementById('status-text')
const tabCountEl   = document.getElementById('tab-count')
const domainEl     = document.getElementById('active-domain')
const categoryEl   = document.getElementById('tab-category')
const typingEl     = document.getElementById('typing-state')
const desktopNote  = document.getElementById('desktop-note')

// ─── Live tab info ────────────────────────────────────────────────────────────

async function refreshTabInfo() {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    const allTabs     = await chrome.tabs.query({})

    tabCountEl.textContent = String(allTabs.length)

    if (activeTab?.url) {
      let domain = ''
      try {
        domain = new URL(activeTab.url).hostname.replace(/^www\./, '')
      } catch {
        domain = 'browser-internal'
      }
      domainEl.textContent   = domain || '—'
      categoryEl.textContent = classifyTab(domain, activeTab.title ?? '')
    }
  } catch {
    tabCountEl.textContent = '—'
    domainEl.textContent   = '—'
    categoryEl.textContent = '—'
  }
}

// ─── Connection status via WebSocket probe ────────────────────────────────────
// We can't access the background worker's ws object directly in MV3 popup.
// Instead we do a quick connect probe to check if the desktop is up.

const BRIDGE_WS_PORT = 7429

function checkBridgeStatus() {
  let resolved = false

  const probe = new WebSocket(`ws://localhost:${BRIDGE_WS_PORT}`)

  const timeout = setTimeout(() => {
    if (!resolved) {
      resolved = true
      setStatus('disconnected')
      probe.close()
    }
  }, 1500)

  probe.onopen = () => {
    if (!resolved) {
      resolved = true
      clearTimeout(timeout)
      setStatus('connected')
      probe.close()
    }
  }

  probe.onerror = () => {
    if (!resolved) {
      resolved = true
      clearTimeout(timeout)
      setStatus('disconnected')
    }
  }
}

function setStatus(s) {
  statusBadge.className = `status-badge ${s}`
  statusDot.className   = `dot${s === 'connecting' ? ' pulse' : ''}`

  const labels = {
    connected:    'Connected',
    disconnected: 'Not connected',
    connecting:   'Connecting…',
  }
  statusText.textContent = labels[s] ?? 'Unknown'

  desktopNote.style.display = s === 'connected' ? 'none' : 'block'
}

// ─── Typing state — request from content script of current tab ────────────────
// We can't directly read content script state from the popup, so we inject a
// one-shot check instead.
async function checkTypingState() {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (!activeTab?.id) return

    const results = await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      func: () => {
        const el = document.activeElement
        if (!el) return false
        const tag = el.tagName.toLowerCase()
        return tag === 'input' || tag === 'textarea' || el.isContentEditable ||
               el.getAttribute('role') === 'textbox' || el.getAttribute('contenteditable') === 'true'
      },
    })

    if (results?.[0]?.result !== undefined) {
      typingEl.textContent = results[0].result ? 'Yes' : 'No'
    }
  } catch {
    typingEl.textContent = '—'
  }
}

// ─── Init ─────────────────────────────────────────────────────────────────────

setStatus('connecting')
checkBridgeStatus()
refreshTabInfo()
checkTypingState()
