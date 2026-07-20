const pool = require('./index');

async function createResetToken(userId, tokenHash, expiresAt) {
  const result = await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3) RETURNING id`,
    [userId, tokenHash, expiresAt]
  );
  return result.rows[0];
}

async function findValidResetToken(tokenHash) {
  const result = await pool.query(
    `SELECT * FROM password_reset_tokens
     WHERE token_hash = $1
       AND expires_at > NOW()
       AND used_at IS NULL`,
    [tokenHash]
  );
  return result.rows[0] || null;
}

async function markResetTokenUsed(id) {
  await pool.query(
    `UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`,
    [id]
  );
}

module.exports = { createResetToken, findValidResetToken, markResetTokenUsed };
