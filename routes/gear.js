// routes/gear.js — production gear endpoints (Express).
// Thin wrapper over the tested services/gear.js. Persistence via services/store.
const express = require('express');
const gear = require('../services/gear');
const store = require('../services/store');

const router = express.Router();
const LEDGER = 'gear_ledger';
const MINUTES = 'jarvis_minutes';

router.get('/gear/vitrine', async (req, res) => {
  const ledger = (await store.get(LEDGER, {})) || {};
  res.set('Cache-Control', 'public, max-age=300, must-revalidate');
  res.json({ gear: gear.vitrine(ledger) });
});

router.get('/gear/tiers', async (req, res) => {
  const ledger = (await store.get(LEDGER, {})) || {};
  const claimed = (ledger['jersey-firstgen'] || []).length;
  res.set('Cache-Control', 'public, max-age=300, must-revalidate');
  res.json({
    tiers: gear.TIERS,
    founding_claimed: claimed,
    founding_remaining: Math.max(0, gear.TIERS.founding.capped - claimed)
  });
});

router.get('/gear/mine', async (req, res) => {
  if (!req.user) return res.json({ owned: [], tier: 'free', credits: gear.credits('free', 0) });
  const ledger = (await store.get(LEDGER, {})) || {};
  const tier = req.user.tier || 'free';
  const mins = ((await store.get(MINUTES, {})) || {})[req.user.id] || 0;
  res.json({
    owned: gear.ownedBy(ledger, req.user.id),
    tier,
    slots: gear.TIERS[tier].gear_slots,
    credits: gear.credits(tier, mins)
  });
});

router.post('/gear/claim', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const ledger = (await store.get(LEDGER, {})) || {};
  const result = gear.claim(ledger, { gearId: req.body.gearId, userId: req.user.id, tier: req.user.tier || 'free' });
  if (result.ok) await store.set(LEDGER, ledger);
  res.status(result.ok ? 200 : 409).json(result);
});

module.exports = router;
