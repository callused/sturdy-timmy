const pool = require('./index');
const bcrypt = require('bcrypt');

const BCRYPT_ROUNDS = 12;

async function findOrCreateUser(profile) {
  const { googleId, email, displayName, avatarUrl, spotifyId, spotifyAccessToken, spotifyRefreshToken, ytAccessToken, ytRefreshToken } = profile;
  const result = await pool.query(
    `INSERT INTO users (google_id, email, display_name, avatar_url, spotify_id, spotify_access_token, spotify_refresh_token, yt_access_token, yt_refresh_token)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (google_id) DO UPDATE SET
       email = EXCLUDED.email,
       display_name = EXCLUDED.display_name,
       avatar_url = EXCLUDED.avatar_url,
       spotify_id = COALESCE(EXCLUDED.spotify_id, users.spotify_id),
       spotify_access_token = COALESCE(EXCLUDED.spotify_access_token, users.spotify_access_token),
       spotify_refresh_token = COALESCE(EXCLUDED.spotify_refresh_token, users.spotify_refresh_token),
       yt_access_token = COALESCE(EXCLUDED.yt_access_token, users.yt_access_token),
       yt_refresh_token = COALESCE(EXCLUDED.yt_refresh_token, users.yt_refresh_token)
     RETURNING *`,
    [googleId, email, displayName, avatarUrl, spotifyId || null, spotifyAccessToken || null, spotifyRefreshToken || null, ytAccessToken || null, ytRefreshToken || null]
  );
  return result.rows[0];
}

async function getUserById(id) {
  const result = await pool.query(`SELECT * FROM users WHERE id = $1`, [id]);
  return result.rows[0] || null;
}

async function upsertSpotifyTokens(userId, accessToken, refreshToken) {
  const result = await pool.query(
    `UPDATE users SET spotify_access_token=$2, spotify_refresh_token=$3, spotify_linked_at=NOW() WHERE id=$1 RETURNING *`,
    [userId, accessToken, refreshToken]
  );
  return result.rows[0];
}

async function upsertYouTubeTokens(userId, accessToken, refreshToken) {
  const result = await pool.query(
    `UPDATE users SET yt_access_token=$2, yt_refresh_token=$3, yt_linked_at=NOW() WHERE id=$1 RETURNING *`,
    [userId, accessToken, refreshToken]
  );
  return result.rows[0];
}

async function createUser({ fullName, email, passwordHash }) {
  const result = await pool.query(
    `INSERT INTO users (full_name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, full_name, email, created_at`,
    [fullName, email, passwordHash]
  );
  return result.rows[0];
}

async function findUserByEmail(email) {
  const result = await pool.query(
    `SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = $1`,
    [email]
  );
  return result.rows[0] || null;
}

async function verifyPassword(plain, hashed) {
  return bcrypt.compare(plain, hashed);
}

async function updatePasswordHash(userId, passwordHash) {
  await pool.query(
    `UPDATE users SET password_hash = $2 WHERE id = $1`,
    [userId, passwordHash]
  );
}

async function setUserGoal(userId, goalText) {
  const result = await pool.query(
    `UPDATE users SET current_goal = $2, goal_set_at = NOW()
     WHERE id = $1 RETURNING current_goal, goal_set_at`,
    [userId, goalText.slice(0, 500)]
  );
  return result.rows[0] || null;
}

async function markOnboarded(userId, { focusKiller, goalText } = {}) {
  const result = await pool.query(
    `UPDATE users
     SET onboarded_at = NOW(),
         focus_killer = $2,
         current_goal = COALESCE($3, current_goal),
         goal_set_at  = CASE WHEN $3 IS NOT NULL THEN NOW() ELSE goal_set_at END
     WHERE id = $1
     RETURNING onboarded_at, focus_killer, current_goal`,
    [userId, focusKiller || null, goalText ? goalText.slice(0, 500) : null]
  );
  return result.rows[0] || null;
}

async function appendSessionHistory(userId, entry) {
  const result = await pool.query(
    `UPDATE users
     SET session_history = (
       jsonb_build_array($2::jsonb) || session_history
     )[0:5]
     WHERE id = $1 RETURNING session_history`,
    [userId, JSON.stringify(entry)]
  );
  return result.rows[0]?.session_history || [];
}

module.exports = {
  findOrCreateUser,
  getUserById,
  upsertSpotifyTokens,
  upsertYouTubeTokens,
  createUser,
  findUserByEmail,
  verifyPassword,
  updatePasswordHash,
  setUserGoal,
  markOnboarded,
  appendSessionHistory
};