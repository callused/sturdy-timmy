// Owns: all SQL queries against the interventions and timmy_memory tables.
// Does NOT own: message selection logic, mood computation — those are domain logic in routes/.
const pool = require('./index');

async function createIntervention(session_id, trigger_type, trigger_label) {
  const result = await pool.query(
    `INSERT INTO interventions (session_id, trigger_type, trigger_label, outcome)
     VALUES ($1, $2, $3, 'pending') RETURNING *`,
    [session_id, trigger_type, trigger_label]
  );
  return result.rows[0];
}

async function resolveIntervention(id, outcome) {
  const result = await pool.query(
    `UPDATE interventions SET outcome = $2, resolved_at = NOW()
     WHERE id = $1 AND outcome = 'pending' RETURNING *`,
    [id, outcome]
  );
  return result.rows[0] || null;
}

async function getTriggerContext(session_id, trigger_type) {
  const [todayCountRes, lastOutcomeRes, recentRes, overridesTodayRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) as count FROM interventions
       WHERE session_id = $1 AND trigger_type = $2
       AND created_at > NOW() - interval '24 hours'`,
      [session_id, trigger_type]
    ),
    pool.query(
      `SELECT outcome FROM interventions
       WHERE session_id = $1 AND trigger_type = $2 AND outcome != 'pending'
       ORDER BY created_at DESC LIMIT 1`,
      [session_id, trigger_type]
    ),
    pool.query(
      `SELECT outcome FROM interventions
       WHERE session_id = $1 AND outcome != 'pending'
       ORDER BY resolved_at DESC LIMIT 20`,
      [session_id]
    ),
    pool.query(
      `SELECT COUNT(*) as count FROM interventions
       WHERE session_id = $1 AND outcome = 'overridden'
       AND created_at > NOW() - interval '24 hours'`,
      [session_id]
    )
  ]);

  return {
    todayCount: parseInt(todayCountRes.rows[0].count),
    lastOutcome: lastOutcomeRes.rows[0]?.outcome || null,
    recentOutcomes: recentRes.rows,
    overridesToday: parseInt(overridesTodayRes.rows[0].count)
  };
}

async function getSessionStats(session_id) {
  const [total, recovered, overridden, recent, byType, history] = await Promise.all([
    pool.query(`SELECT COUNT(*) as count FROM interventions WHERE session_id = $1`, [session_id]),
    pool.query(`SELECT COUNT(*) as count FROM interventions WHERE session_id = $1 AND outcome = 'recovered'`, [session_id]),
    pool.query(`SELECT COUNT(*) as count FROM interventions WHERE session_id = $1 AND outcome = 'overridden'`, [session_id]),
    pool.query(
      `SELECT outcome FROM interventions WHERE session_id = $1 AND outcome != 'pending' ORDER BY resolved_at DESC`,
      [session_id]
    ),
    pool.query(
      `SELECT trigger_type, outcome, COUNT(*) as count
       FROM interventions WHERE session_id = $1 AND outcome != 'pending'
       GROUP BY trigger_type, outcome ORDER BY trigger_type`,
      [session_id]
    ),
    pool.query(
      `SELECT id, trigger_type, trigger_label, outcome, created_at, resolved_at
       FROM interventions WHERE session_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [session_id]
    )
  ]);

  return {
    total: parseInt(total.rows[0].count),
    recovered: parseInt(recovered.rows[0].count),
    overridden: parseInt(overridden.rows[0].count),
    recentOutcomes: recent.rows,
    byType: byType.rows,
    history: history.rows
  };
}

async function getRecentInterventions(session_id, limit = 10) {
  const result = await pool.query(
    `SELECT outcome, created_at FROM interventions
     WHERE session_id = $1 AND outcome != 'pending'
     ORDER BY created_at DESC LIMIT $2`,
    [session_id, limit]
  );
  return result.rows;
}

module.exports = {
  createIntervention,
  resolveIntervention,
  getTriggerContext,
  getSessionStats,
  getRecentInterventions
};
