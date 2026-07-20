// Owns: POST /api/waitlist endpoint — email capture, deduplication, referral tracking, and welcome email.
// Does NOT own: database schema, email infrastructure — uses db/waitlist.js and Polsia email proxy.
const router = require('express').Router();
const crypto = require('crypto');
const { insertSignup, getSignupByReferralCode } = require('../db/waitlist');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Fire-and-forget: register + welcome email. Never throws — failure is logged, not surfaced.
async function sendWelcomeEmail(email, referralCode) {
  const apiKey = process.env.POLSIA_API_KEY;
  if (!apiKey) {
    console.error('[waitlist] POLSIA_API_KEY not set — skipping welcome email');
    return;
  }

  const shareUrl = `https://sturdybuddy.com/share/${referralCode}`;

  try {
    // Register as known contact first so transactional emails are never rate-limited
    await fetch('https://polsia.com/api/proxy/email/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ email, source: 'signup' })
    });
  } catch (err) {
    console.error('[waitlist] contact registration failed:', err.message);
    // Continue — email send may still succeed
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>You're on the list</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0a0a0f;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;">
          <!-- Header: Timmy -->
          <tr>
            <td align="center" style="padding:0 0 32px 0;">
              <div style="display:inline-block;background:#1a1a24;border:1px solid #2a2a3a;border-radius:50%;width:80px;height:80px;line-height:80px;font-size:40px;text-align:center;">🦍</div>
            </td>
          </tr>
          <!-- Body card -->
          <tr>
            <td style="background:#12121a;border:1px solid #1e1e2e;border-radius:12px;padding:40px 40px 32px 40px;">
              <h1 style="margin:0 0 8px 0;font-size:26px;font-weight:700;color:#f5c842;letter-spacing:-0.5px;">You're on the list.</h1>
              <p style="margin:0 0 24px 0;font-size:15px;color:#8888a0;line-height:1.5;">Timmy will remember this.</p>

              <p style="margin:0 0 20px 0;font-size:15px;color:#ccccdd;line-height:1.6;">
                Sturdy is a focus enforcer with a gorilla mascot who watches your patterns and steps in when you're about to do something you'll regret — rage queue, doom scroll, 2 AM impulse buy. Timmy doesn't judge. He just stops you.
              </p>

              <p style="margin:0 0 28px 0;font-size:15px;color:#ccccdd;line-height:1.6;">
                The desktop app is on the way. Until then, you can try the live demo right now.
              </p>

              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="background:#f5c842;border-radius:8px;">
                    <a href="https://sturdybuddy.com/demo" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#0a0a0f;text-decoration:none;letter-spacing:-0.2px;">Try the demo →</a>
                  </td>
                </tr>
              </table>

              <!-- Share CTA -->
              <table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 32px 0;width:100%;border-top:1px solid #1e1e2e;padding-top:24px;">
                <tr>
                  <td>
                    <p style="margin:0 0 12px 0;font-size:13px;color:#8888a0;line-height:1.5;">Know someone who'd benefit from Timmy?</p>
                    <a href="${shareUrl}" style="display:inline-block;padding:10px 20px;font-size:13px;font-weight:600;color:#f5c842;text-decoration:none;letter-spacing:-0.2px;border:1px solid #f5c84240;border-radius:6px;">Share your referral link →</a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:13px;color:#55556a;line-height:1.5;">
                We'll let you know when the desktop app launches. No noise until then.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:24px 0 0 0;text-align:center;">
              <p style="margin:0;font-size:12px;color:#3a3a50;">Sturdy · sturdybuddy.com</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    const res = await fetch('https://polsia.com/api/proxy/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        to: email,
        subject: "You're on the list — meet Timmy 🦍",
        body: `You're on the Sturdy waitlist. Timmy will remember this.\n\nSturdy is a focus enforcer that steps in when you're about to rage queue, doom scroll, or impulse buy at 2 AM. Try the live demo: https://sturdybuddy.com/demo\n\nShare Sturdy with friends: ${shareUrl}\n\nWe'll let you know when the desktop app launches.`,
        html
      })
    });
    if (res.ok) {
      console.log(`[waitlist] welcome email sent to ${email}`);
    } else {
      const body = await res.text();
      console.error(`[waitlist] welcome email failed (${res.status}):`, body);
    }
  } catch (err) {
    console.error('[waitlist] welcome email send error:', err.message);
  }
}

router.post('/waitlist', async (req, res) => {
  try {
    const { email, source, ref } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Validate referrer code if provided
    let referredBy = null;
    if (ref && typeof ref === 'string' && /^[a-f0-9]{8}$/i.test(ref.trim())) {
      const referrer = await getSignupByReferralCode(ref.trim().toLowerCase());
      // Only credit referral if referrer exists and email differs (no self-referral)
      if (referrer && referrer.email !== email.trim().toLowerCase()) {
        referredBy = ref.trim().toLowerCase();
      }
    }

    // Generate unique referral code: 8 hex chars
    const newReferralCode = crypto.randomBytes(4).toString('hex');

    const row = await insertSignup(email.trim().toLowerCase(), source || 'landing_page', newReferralCode, referredBy);
    const isNew = row.is_new;
    const referralCode = row.referral_code;

    // Send welcome email only for genuinely new signups — fire-and-forget
    if (isNew) {
      sendWelcomeEmail(row.email, referralCode).catch(() => {});
    }

    res.json({
      success: true,
      message: isNew
        ? "You're on the list. Timmy will remember this."
        : "You're already on the list. Timmy hasn't forgotten.",
      is_new: isNew,
      referral_code: referralCode,
      share_url: `https://sturdybuddy.com/share/${referralCode}`
    });
  } catch (err) {
    console.error('Waitlist signup error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
