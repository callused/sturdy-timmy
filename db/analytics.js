// Owns: all SQL queries against the analytics_events table.
// Does NOT own: event validation or batching logic — that lives in routes/analytics.js.
const pool = require('./index');

async function insertEventsBatch(events) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const event of events) {
      const { session_id, event: eventName, properties, timestamp } = event;
      if (!session_id || !eventName) continue;
      await client.query(
        `INSERT INTO analytics_events (session_id, event_name, properties, created_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [
          String(session_id).slice(0, 128),
          String(eventName).slice(0, 100),
          JSON.stringify(properties ?? {}),
          timestamp ? new Date(timestamp) : new Date()
        ]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { insertEventsBatch };
