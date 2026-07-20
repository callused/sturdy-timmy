const router = require('express').Router();
const { markOnboarded } = require('../db/users');

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

// POST /api/onboarding/complete
// Body: { focus_killer: string, goal: string }
router.post('/onboarding/complete', requireAuth, async (req, res) => {
  const focus_killer = typeof req.body.focus_killer === 'string' ? req.body.focus_killer.trim() : null;
  const goal        = typeof req.body.goal         === 'string' ? req.body.goal.trim()         : null;

  const VALID_KILLERS = ['social_media', 'phone', 'procrastination', 'distractions', 'other'];
  if (focus_killer && !VALID_KILLERS.includes(focus_killer)) {
    return res.status(400).json({ error: 'Invalid focus_killer value' });
  }

  try {
    const updated = await markOnboarded(req.user.id, { focusKiller: focus_killer, goalText: goal || null });
    res.json({ success: true, onboarded_at: updated?.onboarded_at });
  } catch (err) {
    console.error('[onboarding] complete failed:', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
