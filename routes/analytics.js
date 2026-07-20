// Owns: POST /api/analytics endpoint — batched event ingestion from the desktop app.
// Does NOT own: event schema validation beyond basic presence checks, or data analysis.
const router = require('express').Router();
const { insertEventsBatch } = require('../db/analytics');

router.post('/analytics', async (req, res) => {
  const { events } = req.body;
  if (!Array.isArray(events) || events.length === 0) {
    return res.status(400).json({ error: 'events array required' });
  }
  if (events.length > 500) {
    return res.status(400).json({ error: 'max 500 events per batch' });
  }
  try {
    await insertEventsBatch(events);
    res.json({ stored: events.length });
  } catch (err) {
    console.error('[analytics] batch insert failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

module.exports = router;
