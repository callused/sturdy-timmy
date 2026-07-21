// Owns: all SQL queries against the analytics_events table.
// Does NOT own: event validation or batching logic — that lives in routes/analytics.js.
const pool = require('./index');

async function insertEventsBatch(events) {
  const client = await pool.connect();
  try {
    const validEvents = events.filter(e => e.session_id && e.event);
    if (validEvents.length === 0) return;

    const values = [];
    const params = [];
    let paramIndex = 1;

    for (const event of validEvents) {
      const { session_id, event: eventName, properties, timestamp } = event;
      values.push(`($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`);
      params.push(
        String(session_id).slice(0, 128),
        String(eventName).slice(0, 100),
        JSON.stringify(properties ?? {}),
        timestamp ? new Date(timestamp) : new Date()
      );
    }

    await client.query('BEGIN');
    await client.query(
      `INSERT INTO analytics_events (session_id, event_name, properties, created_at)
       VALUES ${values.join(',')}
       ON CONFLICT DO NOTHING`,
      params
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { insertEventsBatch };
