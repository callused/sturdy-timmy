const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const pool = require('../db');
const { getStreakData } = require('../db/streaks');
const { getProfile, updateProfile } = require('../db/account');

const UPLOADS_DIR = path.join(__dirname, '..', 'public', 'uploads', 'avatars');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype] || '.jpg';
    cb(null, req.user.id + '-' + crypto.randomBytes(6).toString('hex') + ext);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are accepted'));
    }
  }
});

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    return res.redirect('/login?mode=signin');
  }
  next();
}

router.get('/account/streak', requireAuth, async (req, res) => {
  try {
    const data = await getStreakData(req.user.id);
    if (!data) {
      return res.json({ current_streak: 0, longest_streak: 0, last_activity_date: null });
    }
    res.json({
      current_streak: data.current_streak,
      longest_streak: data.longest_streak,
      last_activity_date: data.last_activity_date,
    });
  } catch (err) {
    console.error('[account] streak fetch failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

// GET /api/account/profiles?ids=1,2,3 — return country/avatar for message enrichment
router.get('/account/profiles', requireAuth, async (req, res) => {
  const ids = (req.query.ids || '')
    .split(',')
    .map(s => parseInt(s, 10))
    .filter(n => !isNaN(n) && n > 0)
    .slice(0, 20);
  if (!ids.length) return res.json([]);
  try {
    const result = await pool.query(
      `SELECT id, country, avatar_url, show_country, current_streak FROM users WHERE id = ANY($1)`,
      [ids]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('[account] profiles fetch failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

// GET /api/account — return profile fields for the authenticated user
router.get('/account', requireAuth, async (req, res) => {
  try {
    const profile = await getProfile(req.user.id);
    res.json(profile || {});
  } catch (err) {
    console.error('[account] profile fetch failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

async function handleAccountUpdate(req, res) {
  const {
    bio, country, country_code, show_country, avatar_url, links, show_avatar_in_chat, show_avatar, username,
    link1_label, link1_url, link2_label, link2_url,
    link3_label, link3_url, link4_label, link4_url,
    link5_label, link5_url,
    phone_number, sms_opt_in
  } = req.body || {};

  if (phone_number !== undefined && phone_number !== null && phone_number !== '') {
    if (typeof phone_number !== 'string' || !/^\+?[0-9][0-9\s\-().]{6,18}$/.test(phone_number.trim())) {
      return res.status(400).json({ error: 'phone_number must be a valid phone number (E.164 preferred, e.g. +18313185124)' });
    }
  }

  if (bio !== undefined && bio !== null && typeof bio === 'string' && bio.length > 200) {
    return res.status(400).json({ error: 'bio must be 200 characters or fewer' });
  }
  if (links !== undefined && links !== null) {
    if (!Array.isArray(links) || links.length > 5) {
      return res.status(400).json({ error: 'links must be an array of up to 5 items' });
    }
    for (const link of links) {
      if (typeof link.label !== 'string' || typeof link.url !== 'string') {
        return res.status(400).json({ error: 'each link must have label and url strings' });
      }
      if (link.url && !/^https?:\/\//i.test(link.url)) {
        return res.status(400).json({ error: 'link URLs must start with http:// or https://' });
      }
    }
  }
  if (username !== undefined && username !== null) {
    if (typeof username !== 'string' || !/^[a-zA-Z0-9-]{3,50}$/.test(username)) {
      return res.status(400).json({ error: 'username must be 3–50 alphanumeric characters or hyphens' });
    }
  }

  // Backward compat: if links array is sent (from frontend), map to flat link fields
  let flatLinks = { link1_label, link1_url, link2_label, link2_url, link3_label, link3_url, link4_label, link4_url, link5_label, link5_url };
  if (links && Array.isArray(links)) {
    const mapped = {};
    links.slice(0, 5).forEach((link, i) => {
      mapped[`link${i + 1}_label`] = link.label || null;
      mapped[`link${i + 1}_url`] = link.url || null;
    });
    flatLinks = mapped;
  }

  try {
    const normalizedPhone = (phone_number === undefined) ? undefined
      : (phone_number === null || phone_number === '') ? null
      : phone_number.trim().replace(/[\s\-().]/g, '');
    const updated = await updateProfile(req.user.id, {
      bio, country, country_code, show_country, avatar_url, links, show_avatar_in_chat, show_avatar, username,
      phone_number: normalizedPhone, sms_opt_in,
      ...flatLinks
    });
    res.json(updated || {});
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'users_username_unique') {
      return res.status(409).json({ error: 'Username already taken' });
    }
    console.error('[account] profile update failed:', err);
    res.status(500).json({ error: 'server error' });
  }
}

// PATCH /api/account — update profile fields
router.patch('/account', requireAuth, handleAccountUpdate);

// PUT /api/account — alias for PATCH
router.put('/account', requireAuth, handleAccountUpdate);

// POST /api/account/avatar — multipart upload or { avatar_url } JSON body
router.post('/account/avatar', requireAuth, (req, res, next) => {
  avatarUpload.single('avatar')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image must be 2 MB or smaller' });
      return res.status(400).json({ error: err.message || 'Upload failed' });
    }
    next();
  });
}, async (req, res) => {
  let avatarUrl;
  if (req.file) {
    avatarUrl = '/uploads/avatars/' + req.file.filename;
  } else if (typeof req.body.avatar_url === 'string' && /^https?:\/\//i.test(req.body.avatar_url)) {
    avatarUrl = req.body.avatar_url;
  } else {
    return res.status(400).json({ error: 'No file or valid avatar_url provided' });
  }
  try {
    const updated = await updateProfile(req.user.id, { avatar_url: avatarUrl });
    res.json({ avatar_url: avatarUrl, profile: updated || {} });
  } catch (err) {
    console.error('[account] avatar save failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

module.exports = router;