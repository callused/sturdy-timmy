// Owns: GET /api/admin/stats and GET /api/admin/signups — admin read endpoints.
// Does NOT own: database queries — those live in db/admin.js.
const router = require('express').Router();
const {
  getPageViewStats, getWaitlistStats, getAllSignups,
  getAdminStats, getUsers, deleteMessage, checkHealth, getRecentMessages,
  getDemoFunnelStats, getNurtureEmailStats, getExitIntentStats, getReferralStats
} = require('../db/admin');

// Verify ADMIN_KEY on every request to this router (existing routes backward-compat).
function requireAdminKey(req, res, next) {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) {
    return res.status(503).json({ error: 'Admin key not configured' });
  }
  const provided = req.query.key || req.headers['x-admin-key'];
  if (provided !== adminKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// Session-based admin check for new admin panel routes.
function requireAdminSession(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  const adminEmail = process.env.ADMIN_EMAIL || 'sob4music@gmail.com';
  if (!req.user.is_admin && req.user.email !== adminEmail) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
}

router.use(requireAdminKey);

// ── Existing routes (ADMIN_KEY protected, backward-compatible) ──

router.get('/stats', async (req, res) => {
  try {
    const [pageViews, waitlist, demoFunnel, nurtureEmails, exitIntent, referrals] = await Promise.all([
      getPageViewStats(),
      getWaitlistStats(),
      getDemoFunnelStats(),
      getNurtureEmailStats(),
      getExitIntentStats(),
      getReferralStats()
    ]);
    res.json({ page_views: pageViews, waitlist, demo_funnel: demoFunnel, nurture_emails: nurtureEmails, exit_intent: exitIntent, referrals });
  } catch (err) {
    console.error('[admin] stats error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.get('/signups', async (req, res) => {
  try {
    const signups = await getAllSignups();
    res.json({ signups });
  } catch (err) {
    console.error('[admin] signups error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ── New session-authenticated admin panel routes ──

router.get('/dashboard', requireAdminSession, async (req, res) => {
  try {
    const stats = await getAdminStats();
    res.json(stats);
  } catch (err) {
    console.error('[admin] dashboard error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.get('/users', requireAdminSession, async (req, res) => {
  try {
    const { page = 1, search = '', sort = 'signed_up' } = req.query;
    const result = await getUsers({ page: parseInt(page, 10) || 1, search, sort });
    res.json(result);
  } catch (err) {
    console.error('[admin] users error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.get('/messages', requireAdminSession, async (req, res) => {
  try {
    const messages = await getRecentMessages(100);
    res.json({ messages });
  } catch (err) {
    console.error('[admin] messages error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.post('/messages/:id/delete', requireAdminSession, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'invalid id' });
  try {
    await deleteMessage(id);
    res.json({ ok: true });
  } catch (err) {
    console.error('[admin] delete message error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.get('/health', requireAdminSession, async (req, res) => {
  try {
    const health = await checkHealth();
    res.json(health);
  } catch (err) {
    console.error('[admin] health error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;