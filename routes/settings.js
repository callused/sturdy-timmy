// Owns: GET /api/settings/:session_id and PUT /api/settings/:session_id endpoints.
// Does NOT own: settings defaults storage — imported from db/settings.js.
const router = require('express').Router();
const { getSettings, upsertSettings, DEFAULT_SETTINGS } = require('../db/settings');

router.get('/settings/:session_id', async (req, res) => {
  try {
    const row = await getSettings(req.params.session_id);
    if (!row) {
      return res.json({ session_id: req.params.session_id, ...DEFAULT_SETTINGS });
    }
    res.json(row);
  } catch (err) {
    console.error('Settings get error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.put('/settings/:session_id', async (req, res) => {
  try {
    const { categories, custom_message, shield_active } = req.body;
    const row = await upsertSettings(req.params.session_id, { categories, custom_message, shield_active });
    res.json(row);
  } catch (err) {
    console.error('Settings update error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
