// Owns: all SQL queries against the study_hall_messages and study_hall_presence tables.
const pool = require('./index');

async function upsertPresence({ sessionId, guestId, displayName, page = 'study-hall' }) {
  await pool.query(
    `INSERT INTO study_hall_presence (session_id, guest_id, display_name, page, last_seen_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (session_id, page) DO UPDATE SET
       guest_id = EXCLUDED.guest_id,
       display_name = EXCLUDED.display_name,
       last_seen_at = NOW()`,
    [
      String(sessionId).slice(0, 64),
      guestId ? String(guestId).slice(0, 64) : null,
      String(displayName).slice(0, 100),
      String(page).slice(0, 50)
    ]
  );
}

async function getActiveCount() {
  const result = await pool.query(
    `SELECT COUNT(*) FROM study_hall_presence WHERE last_seen_at > NOW() - INTERVAL '90 seconds'`
  );
  return parseInt(result.rows[0].count, 10) || 0;
}

async function insertMessage({ guestId, displayName, body, sessionId, userId = null }) {
  const result = await pool.query(
    `INSERT INTO study_hall_messages (guest_id, display_name, body, created_at, user_id)
     VALUES ($1, $2, $3, NOW(), $4)
     RETURNING id, display_name, body, created_at, user_id`,
    [
      guestId ? String(guestId).slice(0, 64) : null,
      String(displayName).slice(0, 100),
      String(body).slice(0, 240),
      userId || null
    ]
  );
  return result.rows[0];
}

async function getRecentMessages(limit = 100) {
  const result = await pool.query(
    `SELECT id, display_name, body, created_at, user_id
     FROM study_hall_messages
     WHERE moderation_status = 'visible' AND deleted_at IS NULL
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return result.rows;
}

async function getMessagesAfter(sinceId) {
  const result = await pool.query(
    `SELECT id, guest_id, display_name, body, created_at, user_id
     FROM study_hall_messages
     WHERE moderation_status = 'visible' AND deleted_at IS NULL AND id > $1
     ORDER BY created_at ASC
     LIMIT 100`,
    [sinceId]
  );
  return result.rows;
}

async function getTotalMessageCount() {
  const result = await pool.query(
    `SELECT COUNT(*) FROM study_hall_messages WHERE moderation_status = 'visible' AND deleted_at IS NULL`
  );
  return parseInt(result.rows[0].count, 10) || 0;
}

async function getWeeklyLeaderboard() {
  const result = await pool.query(
    `SELECT
       u.id,
       u.full_name,
       u.avatar_url,
       u.country,
       u.show_country_in_chat,
       u.streak_count,
       COUNT(m.id) as message_count
     FROM study_hall_messages m
     JOIN users u ON m.user_id = u.id
     WHERE m.created_at >= date_trunc('week', NOW())
       AND m.user_id IS NOT NULL
     GROUP BY u.id, u.full_name, u.avatar_url, u.country, u.show_country_in_chat, u.streak_count
     ORDER BY message_count DESC
     LIMIT 10`
  );
  return result.rows;
}

module.exports = { upsertPresence, getActiveCount, insertMessage, getRecentMessages, getMessagesAfter, getTotalMessageCount, getWeeklyLeaderboard };