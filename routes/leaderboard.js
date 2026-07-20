const router = require('express').Router();
const { getWeeklyLeaderboard } = require('../db/study_hall');

router.get('/leaderboard/weekly', async (req, res) => {
  try {
    const leaderboard = await getWeeklyLeaderboard();
    const data = leaderboard.map((row, i) => ({
      rank: i + 1,
      full_name: row.full_name || row.display_name || 'Anonymous',
      message_count: parseInt(row.message_count, 10),
      country: row.country || null,
      show_country_in_chat: row.show_country_in_chat || false,
      streak_count: row.streak_count || 0,
      avatar_url: row.avatar_url || null
    }));
    res.set('Cache-Control', 'public, max-age=300');
    res.json(data);
  } catch (err) {
    console.error('[leaderboard] weekly fetch failed:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;