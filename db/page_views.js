// Owns: all SQL queries against the page_views table.
// Does NOT own: IP hashing or request extraction — that lives in the tracking middleware.
const pool = require('./index');

async function insertPageView({ page, referrer, userAgent, ipHash }) {
  await pool.query(
    `INSERT INTO page_views (page, referrer, user_agent, ip_hash, created_at)
     VALUES ($1, $2, $3, $4, NOW())`,
    [page, referrer || null, userAgent || null, ipHash || null]
  );
}

module.exports = { insertPageView };
