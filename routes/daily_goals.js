const router = require('express').Router();
const { getTodayGoal, upsertTodayGoal, getPreviousGoal } = require('../db/daily_goals');

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

// GET /api/daily-goal — return today's goal or null, plus previous goal for suggestion
router.get('/daily-goal', requireAuth, async (req, res) => {
  try {
    const goal = await getTodayGoal(req.user.id);
    const previous_goal = goal ? null : await getPreviousGoal(req.user.id);
    res.json({ goal: goal || null, previous_goal: previous_goal || null });
  } catch (err) {
    console.error('[daily_goals] GET failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// POST /api/daily-goal — set or update today's goal
router.post('/daily-goal', requireAuth, async (req, res) => {
  const goalText = typeof req.body.goal_text === 'string' ? req.body.goal_text.trim() : '';
  if (!goalText || goalText.length < 1) {
    return res.status(400).json({ error: 'goal_text is required' });
  }
  if (goalText.length > 140) {
    return res.status(400).json({ error: 'goal_text must be 140 characters or fewer' });
  }
  try {
    const goal = await upsertTodayGoal(req.user.id, goalText);
    res.json({ goal });
  } catch (err) {
    console.error('[daily_goals] POST failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
