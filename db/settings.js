// Owns: all SQL queries against the settings table.
// Does NOT own: defaults definition — callers supply defaults when no row found.
const pool = require('./index');

const DEFAULT_SETTINGS = {
  categories: {
    rage_queue: true,
    reactive_comment: true,
    late_night: true,
    doomscroll: true,
    impulse_shop: true,
    gambling: true,
    custom: true
  },
  custom_message: '',
  shield_active: true
};

async function getSettings(session_id) {
  const result = await pool.query(
    `SELECT * FROM settings WHERE session_id = $1`,
    [session_id]
  );
  return result.rows[0] || null;
}

async function upsertSettings(session_id, { categories, custom_message, shield_active }) {
  const result = await pool.query(
    `INSERT INTO settings (session_id, categories, custom_message, shield_active, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (session_id) DO UPDATE SET
       categories = COALESCE($2, settings.categories),
       custom_message = COALESCE($3, settings.custom_message),
       shield_active = COALESCE($4, settings.shield_active),
       updated_at = NOW()
     RETURNING *`,
    [session_id, JSON.stringify(categories), custom_message, shield_active]
  );
  return result.rows[0];
}

module.exports = { getSettings, upsertSettings, DEFAULT_SETTINGS };
