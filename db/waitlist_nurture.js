// Owns: all SQL against waitlist_emails_sent table + nurture-related reads from waitlist_signups.
// Does NOT own: email sending — that belongs to routes/waitlist_nurture.js.
const pool = require('./index');

// Returns signups that signed up ~N days ago and haven't received email_type yet.
// Window: [N days - 12h, N days + 12h] to catch any cron drift.
async function getSignupsDueForNurture(dayOffset, emailType) {
  const result = await pool.query(
    `SELECT ws.id, ws.email, ws.referral_code
     FROM waitlist_signups ws
     WHERE ws.signed_up_at >= NOW() - INTERVAL '${dayOffset} days' - INTERVAL '12 hours'
       AND ws.signed_up_at <  NOW() - INTERVAL '${dayOffset} days' + INTERVAL '12 hours'
       AND NOT EXISTS (
         SELECT 1 FROM waitlist_emails_sent wes
         WHERE wes.email = ws.email AND wes.email_type = $1
       )`,
    [emailType]
  );
  return result.rows;
}

// Records a sent nurture email. ON CONFLICT DO NOTHING makes this idempotent.
async function recordNurtureEmailSent(email, emailType) {
  await pool.query(
    `INSERT INTO waitlist_emails_sent (email, email_type, sent_at, created_at)
     VALUES ($1, $2, NOW(), NOW())
     ON CONFLICT (email, email_type) DO NOTHING`,
    [email, emailType]
  );
}

// Admin stats: count of each email type sent.
async function getNurtureEmailStats() {
  const result = await pool.query(`
    SELECT email_type, COUNT(*) AS sent
    FROM waitlist_emails_sent
    GROUP BY email_type
    ORDER BY email_type
  `);
  const stats = { day_3: 0, day_7: 0 };
  for (const row of result.rows) {
    stats[row.email_type] = parseInt(row.sent, 10);
  }
  return stats;
}

module.exports = { getSignupsDueForNurture, recordNurtureEmailSent, getNurtureEmailStats };
