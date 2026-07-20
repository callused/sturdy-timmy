// Owns: POST /api/analytics/exit-intent — exit-intent event ingestion from landing + blog pages.
// Does NOT own: admin queries or IP hashing logic beyond what's inline here.
const crypto = require('crypto');
const router = require('express').Router();
const { insertExitIntentEvent } = require('../db/exit_intent');

const VALID_EVENTS = new Set(['shown', 'converted', 'dismissed']);

router.post('/analytics/exit-intent', async (req, res) => {
  const { session_id, event_type, page } = req.body;

  if (!session_id || typeof session_id !== 'string') {
    return res.status(400).json({ error: 'session_id required' });
  }
  if (!event_type || !VALID_EVENTS.has(event_type)) {
    return res.status(400).json({ error: 'invalid event_type' });
  }

  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || '';
  const ipHash = ip ? crypto.createHash('sha256').update(ip).digest('hex') : null;

  try {
    await insertExitIntentEvent({
      sessionId: session_id,
      eventType: event_type,
      page: page || null,
      referrer: req.headers.referer || req.headers.referrer || null,
      ipHash
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('[exit_intent] insert failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

module.exports = router;
