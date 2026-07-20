const router = require('express').Router();
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { createUser, findUserByEmail, verifyPassword, updatePasswordHash } = require('../db/users');
const { createResetToken, findValidResetToken, markResetTokenUsed } = require('../db/password_reset_tokens');

const BCRYPT_ROUNDS = 12;

// GET /auth/me — return current user or null
router.get('/me', (req, res) => {
  if (!req.user) {
    return res.json({ user: null });
  }
  res.json({
    user: {
      id: req.user.id,
      name: req.user.full_name || req.user.display_name || '',
      email: req.user.email,
      avatar: req.user.avatar_url || null,
      country: req.user.country || null,
      show_country: req.user.show_country !== false,
      created_at: req.user.created_at || null,
      onboarded_at: req.user.onboarded_at || null,
      current_goal: req.user.current_goal || null,
      goal_set_at:  req.user.goal_set_at  || null
    }
  });
});

// POST /auth/signup — create email/password account
router.post('/signup', async (req, res) => {
  const { fullName, email, password } = req.body || {};

  // Validate required fields
  if (!fullName || typeof fullName !== 'string' || fullName.trim().length === 0) {
    return res.status(400).json({ error: 'Full name is required' });
  }
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email is required' });
  }
  // Basic email format check
  const emailTrimmed = email.trim();
  if (!emailTrimmed.includes('@') || emailTrimmed.split('@').length !== 2 || !emailTrimmed.split('@')[0] || !emailTrimmed.split('@')[1]) {
    return res.status(400).json({ error: 'Invalid email address' });
  }
  if (!password || typeof password !== 'REDACTED' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  try {
    // Check if email already exists
    const existing = await findUserByEmail(email.trim().toLowerCase());
    if (existing) {
      return res.status(409).json({ error: 'Email already in use' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await createUser({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      passwordHash
    });

    req.login(user, (err) => {
      if (err) {
        console.error('Signup session save error:', err);
        return res.status(500).json({ error: 'Account created but could not sign in' });
      }
      res.redirect('/app');
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Something went wrong', details: err.message });
  }
});

// POST /auth/signin — sign in with email/password
router.post('/signin', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  try {
    const user = await findUserByEmail(email.trim().toLowerCase());
    if (!user || !user.password_hash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    req.login(user, (err) => {
      if (err) {
        console.error('Signin session save error:', err);
        return res.status(500).json({ error: 'Something went wrong', details: err.message });
      }
      res.redirect('/app');
    });
  } catch (err) {
    console.error('Signin error:', err);
    res.status(500).json({ error: 'Something went wrong', details: err.message });
  }
});

// POST /auth/forgot-password — send password reset email
router.post('/forgot-password', async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }

  try {
    const user = await findUserByEmail(email);

    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await createResetToken(user.id, tokenHash, expiresAt);

      const appBase = process.env.APP_BASE_URL || 'https://sturdybuddy.polsia.app';
      const resetLink = `${appBase}/reset-password?token=${token}`;

      const plainText = `Hi,\n\nClick the link below to reset your Sturdy password. This link expires in 1 hour.\n\n${resetLink}\n\nIf you didn't request this, ignore this email.\n\n— Sturdy`;
      const html = `<p>Hi,</p><p>Click the link below to reset your Sturdy password. This link expires in 1 hour.</p><p><a href="${resetLink}">${resetLink}</a></p><p>If you didn't request this, ignore this email.</p><p>— Sturdy</p>`;

      fetch('https://polsia.com/api/proxy/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.POLSIA_API_KEY}`
        },
        body: JSON.stringify({
          to: email,
          subject: 'Reset your Sturdy password',
          body: plainText,
          html
        })
      }).catch((err) => console.error('Password reset email send error:', err));
    }

    return res.json({ success: true, message: 'If that email exists, we sent a reset link.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

// POST /auth/reset-password — set new password using token
router.post('/reset-password', async (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  const password = typeof req.body.password === 'REDACTED' ? req.body.password : '';

  if (!token || token.length !== 64 || !/^[0-9a-f]+$/.test(token)) {
    return res.status(400).json({ error: 'This reset link has expired. Request a new one.' });
  }
  if (!password || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const row = await findValidResetToken(tokenHash);

    if (!row) {
      return res.status(400).json({ error: 'This reset link has expired. Request a new one.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await updatePasswordHash(row.user_id, passwordHash);
    await markResetTokenUsed(row.id);

    return res.redirect('/login?mode=signin&reset=1');
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

// GET /auth/logout — destroy session
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      console.error('Logout error:', err);
    }
    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        console.error('Session destroy error:', destroyErr);
      }
      res.redirect('/');
    });
  });
});

module.exports = router;