// Owns: all admin read queries across tables (page_views, waitlist_signups, analytics_events, demo_events, waitlist_emails_sent, exit_intent_events).
// Does NOT own: authentication — that lives in routes/admin.js.
const pool = require('./index');

async function getPageViewStats() {
  const [totalRows, uniqueRows, byPageRows, byReferrerRows, todayRows, weekRows] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM page_views`),
    pool.query(`SELECT COUNT(DISTINCT ip_hash) AS unique_visitors FROM page_views WHERE ip_hash IS NOT NULL`),
    pool.query(`
      SELECT page, COUNT(*) AS views
      FROM page_views
      GROUP BY page
      ORDER BY views DESC
    `),
    pool.query(`
      SELECT
        COALESCE(
          NULLIF(regexp_replace(referrer, '^https?://([^/]+).*$', '\\1'), ''),
          'direct'
        ) AS referrer_domain,
        COUNT(*) AS views
      FROM page_views
      GROUP BY referrer_domain
      ORDER BY views DESC
      LIMIT 20
    `),
    pool.query(`
      SELECT COUNT(*) AS today
      FROM page_views
      WHERE created_at >= NOW() - INTERVAL '24 hours'
    `),
    pool.query(`
      SELECT COUNT(*) AS this_week
      FROM page_views
      WHERE created_at >= NOW() - INTERVAL '7 days'
    `)
  ]);

  return {
    total: parseInt(totalRows.rows[0].total, 10),
    unique_visitors: parseInt(uniqueRows.rows[0].unique_visitors, 10),
    by_page: byPageRows.rows.map(r => ({ page: r.page, views: parseInt(r.views, 10) })),
    by_referrer: byReferrerRows.rows.map(r => ({
      referrer_domain: r.referrer_domain,
      views: parseInt(r.views, 10)
    })),
    today: parseInt(todayRows.rows[0].today, 10),
    this_week: parseInt(weekRows.rows[0].this_week, 10)
  };
}

async function getWaitlistStats() {
  const result = await pool.query(`SELECT COUNT(*) AS total FROM waitlist_signups`);
  return { total: parseInt(result.rows[0].total, 10) };
}

// Referral stats re-exported from db/waitlist.js to keep admin.js as the single import surface
// for routes/admin.js.

async function getAllSignups() {
  const result = await pool.query(`
    SELECT id, email, source, signed_up_at
    FROM waitlist_signups
    ORDER BY signed_up_at DESC
  `);
  return result.rows;
}

async function getAdminStats() {
  const [totalUsers, todaySignups, weekSignups, monthSignups, totalMessages, todayMessages, todaySessions, topUserRows] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM users WHERE onboarded_at IS NOT NULL`),
    pool.query(`SELECT COUNT(*) AS total FROM users WHERE DATE(created_at) = CURRENT_DATE`),
    pool.query(`SELECT COUNT(*) AS total FROM users WHERE created_at >= NOW() - INTERVAL '7 days'`),
    pool.query(`SELECT COUNT(*) AS total FROM users WHERE created_at >= NOW() - INTERVAL '30 days'`),
    pool.query(`SELECT COUNT(*) AS total FROM study_hall_messages WHERE deleted_at IS NULL`),
    pool.query(`SELECT COUNT(*) AS total FROM study_hall_messages WHERE deleted_at IS NULL AND created_at >= NOW() - INTERVAL '24 hours'`),
    pool.query(`SELECT COUNT(*) AS total FROM user_daily_activity WHERE activity_date = CURRENT_DATE`),
    pool.query(`
      SELECT u.full_name, u.email, COUNT(shm.id) AS msg_count
      FROM users u
      LEFT JOIN study_hall_messages shm ON shm.user_id = u.id
        AND shm.created_at >= NOW() - INTERVAL '24 hours'
        AND shm.deleted_at IS NULL
      GROUP BY u.id, u.full_name, u.email
      ORDER BY msg_count DESC
      LIMIT 1
    `)
  ]);
  return {
    total_users: parseInt(totalUsers.rows[0].total, 10),
    signups_today: parseInt(todaySignups.rows[0].total, 10),
    signups_this_week: parseInt(weekSignups.rows[0].total, 10),
    signups_this_month: parseInt(monthSignups.rows[0].total, 10),
    total_messages: parseInt(totalMessages.rows[0].total, 10),
    messages_today: parseInt(todayMessages.rows[0].total, 10),
    sessions_today: parseInt(todaySessions.rows[0].total, 10),
    top_user: topUserRows.rows[0] || null
  };
}

async function getUsers({ page = 1, search = '', sort = 'signed_up' } = {}) {
  const limit = 50;
  const offset = (page - 1) * limit;
  const sortMap = {
    signed_up: 'u.created_at DESC',
    streak: 'u.current_streak DESC NULLS LAST',
    messages: 'msg_count DESC'
  };
  const orderBy = sortMap[sort] || sortMap.signed_up;

  const hasSearch = search && search.trim() !== '';
  const searchPattern = hasSearch ? `%${search}%` : null;

  const countResult = hasSearch
    ? await pool.query(`
        SELECT COUNT(*) AS total
        FROM users u
        WHERE u.onboarded_at IS NOT NULL
          AND (u.full_name ILIKE $1 OR u.email ILIKE $1)
      `, [searchPattern])
    : await pool.query(`
        SELECT COUNT(*) AS total
        FROM users u
        WHERE u.onboarded_at IS NOT NULL
      `);

  const usersResult = hasSearch
    ? await pool.query(`
        SELECT
          u.id,
          u.full_name,
          u.email,
          u.country,
          u.created_at,
          u.current_streak,
          u.last_activity_date,
          u.is_admin,
          COUNT(shm.id) AS message_count
        FROM users u
        LEFT JOIN study_hall_messages shm ON shm.user_id = u.id AND shm.deleted_at IS NULL
        WHERE u.onboarded_at IS NOT NULL
          AND (u.full_name ILIKE $1 OR u.email ILIKE $1)
        GROUP BY u.id
        ORDER BY ${orderBy}
        LIMIT ${limit} OFFSET ${offset}
      `, [searchPattern])
    : await pool.query(`
        SELECT
          u.id,
          u.full_name,
          u.email,
          u.country,
          u.created_at,
          u.current_streak,
          u.last_activity_date,
          u.is_admin,
          COUNT(shm.id) AS message_count
        FROM users u
        LEFT JOIN study_hall_messages shm ON shm.user_id = u.id AND shm.deleted_at IS NULL
        WHERE u.onboarded_at IS NOT NULL
        GROUP BY u.id
        ORDER BY ${orderBy}
        LIMIT ${limit} OFFSET ${offset}
      `);

  const total = parseInt(countResult.rows[0].total, 10);
  return {
    users: usersResult.rows.map(r => ({
      ...r,
      created_at: r.created_at,
      last_activity_date: r.last_activity_date,
      message_count: parseInt(r.message_count, 10)
    })),
    total,
    page,
    total_pages: Math.ceil(total / limit)
  };
}

async function deleteMessage(id) {
  await pool.query(
    `UPDATE study_hall_messages SET deleted_at = NOW(), moderation_status = 'removed' WHERE id = $1`,
    [id]
  );
}

async function checkHealth() {
  const start = Date.now();
  await pool.query(`SELECT 1`);
  const dbMs = Date.now() - start;

  const envVars = ['ADMIN_EMAIL', 'DATABASE_URL', 'SESSION_SECRET', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'POLSIA_API_KEY'];
  const envStatus = {};
  for (const v of envVars) {
    envStatus[v] = !!process.env[v];
  }
  return { db_ping_ms: dbMs, env_vars: envStatus };
}

module.exports = {
  getPageViewStats,
  getWaitlistStats,
  getAllSignups,
  getAdminStats,
  getUsers,
  deleteMessage,
  checkHealth,
  getRecentMessages: require('./study_hall').getRecentMessages,
  getDemoFunnelStats: require('./demo_events').getDemoFunnelStats,
  getNurtureEmailStats: require('./waitlist_nurture').getNurtureEmailStats,
  getExitIntentStats: require('./exit_intent').getExitIntentStats,
  getReferralStats: require('./waitlist').getReferralStats,
};
