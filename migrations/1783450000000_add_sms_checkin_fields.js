// Adds SMS check-in fields for the Timmy drift engine + a delivery log table.
// NOTE: the migrations/ folder was missing from the July 7 code zip. If your live
// repo already has migrations 001-009+, drop this file in beside them — the runner
// tracks applied migrations by name, so ordering is safe.
module.exports = {
  name: 'add_sms_checkin_fields',
  up: async (client) => {
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS phone_number VARCHAR(20),
        ADD COLUMN IF NOT EXISTS sms_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS last_drift_sms_at TIMESTAMPTZ
    `);
    await client.query(`
      CREATE TABLE IF NOT EXISTS timmy_sms_log (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        phone VARCHAR(20),
        message TEXT,
        status VARCHAR(20) NOT NULL,
        detail TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS timmy_sms_log_user_idx ON timmy_sms_log (user_id, created_at DESC)
    `);
  }
};
