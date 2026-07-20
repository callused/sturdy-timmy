// ─────────────────────────────────────────────────────────────────────────────
// Sturdy Browser Extension — Content Script
//
// Runs in every page (document_idle, top frame only).
//
// Responsibilities:
//   • Detect when user is focused in an input/textarea/contenteditable element
//   • Report active tab domain changes to background worker via chrome.runtime.sendMessage
//
// Privacy guarantees:
//   • NO content is captured — only domain (hostname) is sent
//   • NO keystrokes are recorded or sent
//   • NO text from inputs is read or transmitted
// ─────────────────────────────────────────────────────────────────────────────

;(function () {
  'use strict'

  // ── Input focus detection ────────────────────────────────────────────────

  let lastReported = null

  function isInputElement(el) {
    if (!el) return false
    const tag = el.tagName.toLowerCase()
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
    if (el.isContentEditable) return true
    if (el.getAttribute('role') === 'textbox') return true
    if (el.getAttribute('contenteditable') === 'true') return true
    return false
  }

  function reportTypingState(typing) {
    if (lastReported === typing) return
    lastReported = typing

    clearTimeout(reportTimer)
    reportTimer = setTimeout(() => {
      try {
        chrome.runtime.sendMessage({
          type: 'STURDY_TYPING_STATE',
          typingInTextBox: typing,
        })
      } catch {
        // Extension context may be invalidated on page unload — safe to ignore
      }
    }, 200)
  }

  let reportTimer = null

  document.addEventListener('focusin', (e) => {
    reportTypingState(isInputElement(e.target))
  }, { capture: true })

  document.addEventListener('focusout', () => {
    setTimeout(() => {
      reportTypingState(isInputElement(document.activeElement))
    }, 50)
  }, { capture: true })

  reportTypingState(isInputElement(document.activeElement))
})()
