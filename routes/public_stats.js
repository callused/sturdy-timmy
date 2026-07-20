// Owns: GET /api/stats/public — unauthenticated public stats for social proof.
// Does NOT own: database queries (db/public_stats.js), admin stats (routes/admin.js).
const router = require('express').Router();
const { getPublicStats } = require('../db/public_stats');

router.get('/public', async (req, res) => {
  try {
    const stats = await getPublicStats();
    res.set('Cache-Control', 'public, max-age=300'); // browser-side 5 min cache
    res.json(stats);
  } catch (err) {
    console.error('[public_stats] error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
