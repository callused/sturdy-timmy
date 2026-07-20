// Owns: all SQL queries against the exit_intent_events table.
// Does NOT own: IP hashing, session management, or admin auth — those live in routes/.
const pool = require('./index');

async function insertExitIntentEvent({ sessionId, eventType, page, referrer, ipHash }) {
  await pool.query(
    `INSERT INTO exit_intent_events (session_id, event_type, page, referrer, ip_hash, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW())`,
    [
      String(sessionId).slice(0, 64),
      String(eventType).slice(0, 30),
      page ? String(page).slice(0, 255) : null,
      referrer || null,
      ipHash || null
    ]
  );
}

async function getExitIntentStats() {
  const [allTimeRows, weekRows, todayRows] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'shown') AS shown,
        COUNT(*) FILTER (WHERE event_type = 'converted') AS converted,
        COUNT(*) FILTER (WHERE event_type = 'dismissed') AS dismissed
      FROM exit_intent_events
    `),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'shown') AS shown,
        COUNT(*) FILTER (WHERE event_type = 'converted') AS converted,
        COUNT(*) FILTER (WHERE event_type = 'dismissed') AS dismissed
      FROM exit_intent_events
      WHERE created_at >= NOW() - INTERVAL '7 days'
    `),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'shown') AS shown,
        COUNT(*) FILTER (WHERE event_type = 'converted') AS converted,
        COUNT(*) FILTER (WHERE event_type = 'dismissed') AS dismissed
      FROM exit_intent_events
      WHERE created_at >= NOW() - INTERVAL '24 hours'
    `)
  ]);

  function parseRow(row) {
    const shown = parseInt(row.shown, 10) || 0;
    const converted = parseInt(row.converted, 10) || 0;
    const dismissed = parseInt(row.dismissed, 10) || 0;
    return {
      shown,
      converted,
      dismissed,
      conversion_rate: shown > 0 ? Math.round(converted / shown * 100) : 0
    };
  }

  return {
    all_time: parseRow(allTimeRows.rows[0]),
    this_week: parseRow(weekRows.rows[0]),
    today: parseRow(todayRows.rows[0])
  };
}

module.exports = { insertExitIntentEvent, getExitIntentStats };
