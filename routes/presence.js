// TODO: replace with Redis or DB-backed presence when scaling beyond single instance.
// Do NOT hardcode fake numbers — social proof only works if it's real.
const router = require('express').Router();

// In-memory presence store: sessionId -> { lastSeen: timestamp }
const presenceStore = new Map();

// Sessions expire after 90 seconds
const SESSION_TTL_MS = 90_000;

function cleanExpiredSessions() {
  const now = Date.now();
  for (const [sessionId, data] of presenceStore.entries()) {
    if (now - data.lastSeen > SESSION_TTL_MS) {
      presenceStore.delete(sessionId);
    }
  }
}

// POST /api/presence/heartbeat
// Body: { page: 'study-hall', sessionId: 'uuid' }
router.post('/presence/heartbeat', (req, res) => {
  const { page, sessionId } = req.body;

  if (!sessionId) {
    return res.status(400).json({ error: 'sessionId required' });
  }

  if (page === 'study-hall') {
    presenceStore.set(sessionId, { lastSeen: Date.now() });
  }

  res.json({ ok: true });
});

// GET /api/presence/study-hall
// Returns: { count: N } — active sessions with a heartbeat in the last 90 seconds
router.get('/presence/study-hall', (req, res) => {
  cleanExpiredSessions();
  const count = presenceStore.size;
  res.json({ count });
});

module.exports = router;