const pool = require('./index');

async function logDailyActivity(userId) {
  await pool.query(
    `INSERT INTO user_daily_activity (user_id, activity_date)
     VALUES ($1, CURRENT_DATE)
     ON CONFLICT (user_id, activity_date) DO NOTHING`,
    [userId]
  );
}

async function calculateAndUpdateStreak(userId) {
  const result = await pool.query(
    `SELECT activity_date FROM user_daily_activity
     WHERE user_id = $1
     ORDER BY activity_date DESC`,
    [userId]
  );

  const dates = result.rows.map(r => r.activity_date);

  let currentStreak = 0;
  if (dates.length === 0) {
    currentStreak = 0;
  } else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sortedDates = [...dates].sort((a, b) => b - a);
    const mostRecent = sortedDates[0];
    const daysDiff = Math.floor((today - mostRecent) / (1000 * 60 * 60 * 24));

    if (daysDiff > 1) {
      currentStreak = 1;
    } else {
      currentStreak = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const prev = new Date(sortedDates[i - 1]);
        const curr = new Date(sortedDates[i]);
        const diff = Math.floor((prev - curr) / (1000 * 60 * 60 * 24));
        if (diff === 1) {
          currentStreak++;
        } else {
          break;
        }
      }
    }
  }

  await pool.query(
    `UPDATE users
     SET current_streak = $2,
         longest_streak = GREATEST(longest_streak, $2),
         last_activity_date = CURRENT_DATE
     WHERE id = $1`,
    [userId, currentStreak]
  );

  return currentStreak;
}

async function getStreakData(userId) {
  const result = await pool.query(
    `SELECT current_streak, longest_streak, last_activity_date
     FROM users WHERE id = $1`,
    [userId]
  );
  return result.rows[0] || null;
}

async function getUserActivityDates(userId) {
  const result = await pool.query(
    `SELECT activity_date FROM user_daily_activity
     WHERE user_id = $1
     ORDER BY activity_date DESC`,
    [userId]
  );
  return result.rows.map(r => r.activity_date);
}

module.exports = {
  logDailyActivity,
  calculateAndUpdateStreak,
  getStreakData,
  getUserActivityDates
};