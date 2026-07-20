// Owns: waitlist nurture email scheduling (Day 3 + Day 7 follow-ups) and email content.
// Does NOT own: database schema or queries — those live in db/waitlist_nurture.js.
const { getSignupsDueForNurture, recordNurtureEmailSent } = require('../db/waitlist_nurture');

const NURTURE_INTERVAL_MS = 6 * 60 * 60 * 1000; // Run every 6 hours

// ─── Email HTML builders ───────────────────────────────────────────────────

function buildDay3Html(shareUrl) {
  const shareLine = shareUrl
    ? `<p style="margin:16px 0 0 0;font-size:13px;color:#8888a0;line-height:1.5;">Know someone who'd benefit? <a href="${shareUrl}" style="color:#f5c842;text-decoration:none;">Share your referral link →</a></p>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Timmy noticed</title>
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
              <h1 style="margin:0 0 8px 0;font-size:26px;font-weight:700;color:#f5c842;letter-spacing:-0.5px;">Timmy noticed you haven't come back.</h1>
              <p style="margin:0 0 24px 0;font-size:15px;color:#8888a0;line-height:1.5;">He's not mad. Just watching.</p>

              <p style="margin:0 0 20px 0;font-size:15px;color:#ccccdd;line-height:1.6;">
                You signed up for Sturdy three days ago. Sturdy is the focus enforcer with a gorilla mascot who steps in right when you're about to spiral — rage queue, doom scroll, 2 AM impulse buy. Timmy doesn't lecture. He just stops you.
              </p>

              <p style="margin:0 0 28px 0;font-size:15px;color:#ccccdd;line-height:1.6;">
                The demo takes 30 seconds. You'll see exactly what Timmy does.
              </p>

              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;">
                <tr>
                  <td style="background:#f5c842;border-radius:8px;">
                    <a href="https://sturdybuddy.com/demo" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#0a0a0f;text-decoration:none;letter-spacing:-0.2px;">Try the demo →</a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:13px;color:#55556a;line-height:1.5;">
                Desktop app coming soon. You're on the list.
              </p>
              ${shareLine}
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
}

function buildDay7Html(shareUrl) {
  const shareLine = shareUrl
    ? `<p style="margin:16px 0 0 0;font-size:13px;color:#8888a0;line-height:1.5;">Know someone battling the same thing? <a href="${shareUrl}" style="color:#f5c842;text-decoration:none;">Share your referral link →</a></p>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Last call from the gorilla</title>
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
              <h1 style="margin:0 0 8px 0;font-size:26px;font-weight:700;color:#f5c842;letter-spacing:-0.5px;">Last call from the gorilla.</h1>
              <p style="margin:0 0 24px 0;font-size:15px;color:#8888a0;line-height:1.5;">One week ago, you signed up. Timmy's been counting.</p>

              <p style="margin:0 0 20px 0;font-size:15px;color:#ccccdd;line-height:1.6;">
                The average person spends 28 hours scrolling in their first week on a new app. That's a full workday, gone. Timmy exists specifically to stop that — a focus enforcer who watches your patterns and intervenes before the spiral takes hold.
              </p>

              <p style="margin:0 0 28px 0;font-size:15px;color:#ccccdd;line-height:1.6;">
                See what he would've caught this week.
              </p>

              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;">
                <tr>
                  <td style="background:#f5c842;border-radius:8px;">
                    <a href="https://sturdybuddy.com/demo" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#0a0a0f;text-decoration:none;letter-spacing:-0.2px;">See what Timmy would've caught →</a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:13px;color:#55556a;line-height:1.5;">
                Not interested anymore? No hard feelings — you won't hear from us again after this.
              </p>
              ${shareLine}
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
}

// ─── Email sender ──────────────────────────────────────────────────────────

async function sendNurtureEmail(email, emailType, shareUrl) {
  const apiKey = process.env.POLSIA_API_KEY;
  if (!apiKey) {
    console.error('[nurture] POLSIA_API_KEY not set — skipping nurture email');
    return false;
  }

  const isDay3 = emailType === 'day_3';
  const subject = isDay3
    ? "Timmy noticed you haven't come back 🦍"
    : 'Last call from the gorilla 🦍';
  const shareNote = shareUrl ? `\n\nShare Sturdy with friends: ${shareUrl}` : '';
  const plainBody = isDay3
    ? `You signed up for Sturdy 3 days ago. Sturdy is a focus enforcer that steps in when you're about to doom scroll, rage queue, or impulse buy at 2 AM. Timmy doesn't lecture — he just stops you.\n\nThe demo takes 30 seconds: https://sturdybuddy.com/demo\n\nDesktop app coming soon. You're on the list.${shareNote}`
    : `One week ago, you signed up for Sturdy. The average person spends 28 hours scrolling in their first week — a full workday, gone. Timmy exists to stop that.\n\nSee what he would've caught: https://sturdybuddy.com/demo\n\nNot interested anymore? No hard feelings — you won't hear from us after this.${shareNote}`;
  const html = isDay3 ? buildDay3Html(shareUrl) : buildDay7Html(shareUrl);

  try {
    const res = await fetch('https://polsia.com/api/proxy/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ to: email, subject, body: plainBody, html })
    });

    if (res.ok) {
      console.log(`[nurture] ${emailType} sent to ${email}`);
      return true;
    } else {
      const body = await res.text();
      console.error(`[nurture] ${emailType} failed for ${email} (${res.status}):`, body);
      return false;
    }
  } catch (err) {
    console.error(`[nurture] ${emailType} send error for ${email}:`, err.message);
    return false;
  }
}

// ─── Nurture pass ─────────────────────────────────────────────────────────

// Runs one nurture pass: finds eligible signups for Day 3 and Day 7, sends emails.
// Idempotent — DB unique constraint prevents double-sends.
async function runNurturePass() {
  const jobs = [
    { dayOffset: 3, emailType: 'day_3' },
    { dayOffset: 7, emailType: 'day_7' }
  ];

  for (const { dayOffset, emailType } of jobs) {
    let signups;
    try {
      signups = await getSignupsDueForNurture(dayOffset, emailType);
    } catch (err) {
      console.error(`[nurture] failed to query ${emailType} candidates:`, err.message);
      continue;
    }

    if (signups.length === 0) continue;
    console.log(`[nurture] ${emailType}: ${signups.length} candidate(s)`);

    for (const signup of signups) {
      // Record first (ON CONFLICT DO NOTHING) — if send fails we won't retry,
      // but that's safer than potentially double-sending on retry.
      try {
        await recordNurtureEmailSent(signup.email, emailType);
      } catch (err) {
        console.error(`[nurture] failed to record ${emailType} for ${signup.email}:`, err.message);
        continue;
      }

      const shareUrl = signup.referral_code
        ? `https://sturdybuddy.com/share/${signup.referral_code}`
        : null;
      await sendNurtureEmail(signup.email, emailType, shareUrl);
    }
  }
}

// ─── Scheduler ────────────────────────────────────────────────────────────

function startNurtureScheduler() {
  // Run immediately on startup (catches any missed window), then every 6 hours
  runNurturePass().catch(err => console.error('[nurture] initial pass error:', err.message));
  setInterval(() => {
    runNurturePass().catch(err => console.error('[nurture] scheduled pass error:', err.message));
  }, NURTURE_INTERVAL_MS);
  console.log('[nurture] scheduler started (6-hour interval)');
}

module.exports = { startNurtureScheduler };
