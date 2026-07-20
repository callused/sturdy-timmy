// Owns: all SQL queries against the demo_events table.
// Does NOT own: IP hashing, request extraction, or admin auth — those live in routes/.
const pool = require('./index');

async function insertDemoEvent({ sessionId, eventType, choice, referrer, userAgent, ipHash }) {
  await pool.query(
    `INSERT INTO demo_events (session_id, event_type, choice, referrer, user_agent, ip_hash, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
    [
      String(sessionId).slice(0, 64),
      String(eventType).slice(0, 50),
      choice ? String(choice).slice(0, 20) : null,
      referrer || null,
      userAgent || null,
      ipHash || null
    ]
  );
}

async function getDemoFunnelStats() {
  const [todayRows, weekRows, allTimeRows, dropoffRows, choiceRows] = await Promise.all([
    // Starts today / this week / all-time
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'demo_started') AS starts,
        COUNT(*) FILTER (WHERE event_type = 'demo_phase_2') AS phase2,
        COUNT(*) FILTER (WHERE event_type = 'demo_phase_3') AS phase3,
        COUNT(*) FILTER (WHERE event_type = 'demo_completed') AS completions,
        COUNT(*) FILTER (WHERE event_type = 'demo_email_captured') AS emails
      FROM demo_events
      WHERE created_at >= NOW() - INTERVAL '24 hours'
    `),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'demo_started') AS starts,
        COUNT(*) FILTER (WHERE event_type = 'demo_phase_2') AS phase2,
        COUNT(*) FILTER (WHERE event_type = 'demo_phase_3') AS phase3,
        COUNT(*) FILTER (WHERE event_type = 'demo_completed') AS completions,
        COUNT(*) FILTER (WHERE event_type = 'demo_email_captured') AS emails
      FROM demo_events
      WHERE created_at >= NOW() - INTERVAL '7 days'
    `),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'demo_started') AS starts,
        COUNT(*) FILTER (WHERE event_type = 'demo_phase_2') AS phase2,
        COUNT(*) FILTER (WHERE event_type = 'demo_phase_3') AS phase3,
        COUNT(*) FILTER (WHERE event_type = 'demo_completed') AS completions,
        COUNT(*) FILTER (WHERE event_type = 'demo_email_captured') AS emails,
        COUNT(*) FILTER (WHERE event_type = 'demo_abandoned') AS abandoned
      FROM demo_events
    `),
    // Unique sessions per phase (for drop-off)
    pool.query(`
      SELECT event_type, COUNT(DISTINCT session_id) AS sessions
      FROM demo_events
      WHERE event_type IN ('demo_started','demo_phase_2','demo_phase_3','demo_abandoned')
      GROUP BY event_type
    `),
    // Choice split from demo_completed events
    pool.query(`
      SELECT choice, COUNT(*) AS cnt
      FROM demo_events
      WHERE event_type = 'demo_completed' AND choice IS NOT NULL
      GROUP BY choice
    `)
  ]);

  // Build phase sessions map
  const phases = {};
  dropoffRows.rows.forEach(r => { phases[r.event_type] = parseInt(r.sessions, 10); });

  // Build choice split
  const choices = {};
  choiceRows.rows.forEach(r => { choices[r.choice] = parseInt(r.cnt, 10); });

  const at = allTimeRows.rows[0];
  const starts = parseInt(at.starts, 10) || 0;
  const phase3 = parseInt(at.phase3, 10) || 0;
  const emails = parseInt(at.emails, 10) || 0;

  return {
    today: parseRow(todayRows.rows[0]),
    this_week: parseRow(weekRows.rows[0]),
    all_time: {
      ...parseRow(at),
      abandoned: parseInt(at.abandoned, 10) || 0
    },
    completion_rate: starts > 0 ? Math.round(phase3 / starts * 100) : 0,
    email_capture_rate: phase3 > 0 ? Math.round(emails / phase3 * 100) : 0,
    drop_off: {
      phase_1: phases['demo_started'] || 0,
      phase_2: phases['demo_phase_2'] || 0,
      phase_3: phases['demo_phase_3'] || 0,
      abandoned: phases['demo_abandoned'] || 0
    },
    choice_split: {
      walk_away: choices['walk_away'] || 0,
      push_through: choices['push_through'] || 0
    }
  };
}

function parseRow(row) {
  return {
    starts: parseInt(row.starts, 10) || 0,
    phase2: parseInt(row.phase2, 10) || 0,
    phase3: parseInt(row.phase3, 10) || 0,
    completions: parseInt(row.completions, 10) || 0,
    emails: parseInt(row.emails, 10) || 0
  };
}

module.exports = { insertDemoEvent, getDemoFunnelStats };
