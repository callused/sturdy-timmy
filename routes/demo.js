// Owns: GET /demo — serves the interactive Timmy demo page.
// Does NOT own: waitlist submission (handled by routes/waitlist.js), analytics, or any DB writes.
const router = require('express').Router();
const path = require('path');

router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'demo.html'));
});

module.exports = router;
