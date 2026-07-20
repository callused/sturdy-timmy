// Owns: GET /api/achievement-card — returns SVG image for shareable achievement cards.
// Does NOT own: card design (services/achievement-card.js), frontend rendering.
const express = require('express');
const router = express.Router();
const { cardSVG, CARDS } = require('../services/achievement-card');

const VALID_MILESTONES = Object.keys(CARDS);

router.get('/achievement-card', (req, res) => {
  const milestone = req.query.milestone;
  const points = parseInt(req.query.points, 10) || 0;
  const streak = parseInt(req.query.streak, 10) || 0;
  const proofs = parseInt(req.query.proofs, 10) || 0;

  if (!VALID_MILESTONES.includes(milestone)) {
    return res.status(400).json({
      error: 'Invalid milestone',
      valid: VALID_MILESTONES
    });
  }

  res.type('image/svg+xml');
  res.set('Cache-Control', 'public, max-age=300');
  res.send(cardSVG(milestone, { points, streak, proofs }));
});

module.exports = router;