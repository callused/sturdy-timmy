// Owns: all SQL queries against the waitlist_signups table.
// Does NOT own: email sending — that belongs to routes/waitlist.js.
const pool = require('./index');

async function insertSignup(email, source, referralCode, referredBy) {
  const result = await pool.query(
    `INSERT INTO waitlist_signups (email, source, signed_up_at, referral_code, referred_by)
     VALUES ($1, $2, NOW(), $3, $4)
     ON CONFLICT (email) DO UPDATE SET source = EXCLUDED.source
     RETURNING id, email, signed_up_at, referral_code, referred_by, (xmax = 0) AS is_new`,
    [email, source, referralCode, referredBy || null]
  );
  return result.rows[0];
}

async function getSignupByReferralCode(code) {
  const result = await pool.query(
    `SELECT id, email, referral_code FROM waitlist_signups WHERE referral_code = $1`,
    [code]
  );
  return result.rows[0] || null;
}

async function getReferralCount(referralCode) {
  const result = await pool.query(
    `SELECT COUNT(*) AS count FROM waitlist_signups WHERE referred_by = $1`,
    [referralCode]
  );
  return parseInt(result.rows[0].count, 10);
}

async function getReferralStats() {
  const [totalRows, topRows, conversionRows] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM waitlist_signups WHERE referred_by IS NOT NULL`),
    pool.query(`
      SELECT w.email, w.referral_code, COUNT(r.id) AS referral_count
      FROM waitlist_signups w
      LEFT JOIN waitlist_signups r ON r.referred_by = w.referral_code
      GROUP BY w.id, w.email, w.referral_code
      HAVING COUNT(r.id) > 0
      ORDER BY referral_count DESC
      LIMIT 10
    `),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE referred_by IS NOT NULL) AS referred,
        COUNT(*) AS total
      FROM waitlist_signups
    `)
  ]);

  const total = parseInt(conversionRows.rows[0].total, 10);
  const referred = parseInt(conversionRows.rows[0].referred, 10);

  return {
    total_referrals: parseInt(totalRows.rows[0].total, 10),
    conversion_rate: total > 0 ? Math.round((referred / total) * 100) : 0,
    top_referrers: topRows.rows.map(r => ({
      email: r.email,
      referral_code: r.referral_code,
      count: parseInt(r.referral_count, 10)
    }))
  };
}

module.exports = { insertSignup, getSignupByReferralCode, getReferralCount, getReferralStats };
