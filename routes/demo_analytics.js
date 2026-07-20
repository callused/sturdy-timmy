// Owns: POST /api/analytics/demo — demo funnel event ingestion from the landing page.
// Does NOT own: admin queries or IP hashing — those live in db/demo_events.js and server.js.
const crypto = require('crypto');
const router = require('express').Router();
const { insertDemoEvent } = require('../db/demo_events');

const VALID_EVENTS = new Set([
  'demo_started',
  'demo_phase_2',
  'demo_phase_3',
  'demo_completed',
  'demo_email_captured',
  'demo_post_complete_shown',
  'demo_abandoned'
]);

const VALID_CHOICES = new Set(['walk_away', 'push_through']);

router.post('/analytics/demo', async (req, res) => {
  const { session_id, event_type, choice } = req.body;

  if (!session_id || typeof session_id !== 'string') {
    return res.status(400).json({ error: 'session_id required' });
  }
  if (!event_type || !VALID_EVENTS.has(event_type)) {
    return res.status(400).json({ error: 'invalid event_type' });
  }
  if (choice && !VALID_CHOICES.has(choice)) {
    return res.status(400).json({ error: 'invalid choice' });
  }

  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || '';
  const ipHash = ip ? crypto.createHash('sha256').update(ip).digest('hex') : null;

  try {
    await insertDemoEvent({
      sessionId: session_id,
      eventType: event_type,
      choice: choice || null,
      referrer: req.headers.referer || req.headers.referrer || null,
      userAgent: req.headers['user-agent'] || null,
      ipHash
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('[demo_analytics] insert failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

module.exports = router;
