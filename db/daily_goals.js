const pool = require('./index');

async function getTodayGoal(userId) {
  const result = await pool.query(
    'SELECT * FROM daily_goals WHERE user_id = $1 AND date = CURRENT_DATE',
    [userId]
  );
  return result.rows[0] || null;
}

async function upsertTodayGoal(userId, goalText) {
  const result = await pool.query(
    `INSERT INTO daily_goals (user_id, goal_text, date)
     VALUES ($1, $2, CURRENT_DATE)
     ON CONFLICT (user_id, date)
     DO UPDATE SET goal_text = EXCLUDED.goal_text, created_at = NOW()
     RETURNING *`,
    [userId, goalText]
  );
  // Sync to users.current_goal / users.goal_set_at so Timmy context stays fresh
  await pool.query(
    'UPDATE users SET current_goal = $1, goal_set_at = NOW() WHERE id = $2',
    [goalText, userId]
  );
  return result.rows[0];
}

async function getPreviousGoal(userId) {
  const result = await pool.query(
    'SELECT goal_text, date FROM daily_goals WHERE user_id = $1 AND date < CURRENT_DATE ORDER BY date DESC LIMIT 1',
    [userId]
  );
  return result.rows[0] || null;
}

module.exports = { getTodayGoal, upsertTodayGoal, getPreviousGoal };
