const pool = require('./index');

async function upsertLastCheckin(userId, message) {
  await pool.query(
    `INSERT INTO timmy_memory (user_id, message, created_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       message = EXCLUDED.message,
       created_at = NOW()`,
    [userId, message]
  );
}

async function getLastCheckin(userId) {
  const result = await pool.query(
    `SELECT message, created_at FROM timmy_memory
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [userId]
  );
  return result.rows[0] || null;
}

module.exports = { upsertLastCheckin, getLastCheckin };