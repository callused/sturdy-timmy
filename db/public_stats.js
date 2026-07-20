// Owns: public-facing stats queries (waitlist count, demo completion rate).
// Does NOT own: admin stats, auth, or cache invalidation policies — admin stats live in db/admin.js.
const pool = require('./index');

// In-memory cache: { data, expires }
let cache = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function getPublicStats() {
  if (cache && Date.now() < cache.expires) {
    return cache.data;
  }

  const [waitlistResult, demoResult] = await Promise.all([
    pool.query('SELECT COUNT(*) AS total FROM waitlist_signups'),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE event_type = 'demo_started') AS starts,
        COUNT(*) FILTER (WHERE event_type = 'demo_completed') AS completions
      FROM demo_events
    `)
  ]);

  const waitlistCount = parseInt(waitlistResult.rows[0].total, 10) || 0;
  const starts = parseInt(demoResult.rows[0].starts, 10) || 0;
  const completions = parseInt(demoResult.rows[0].completions, 10) || 0;

  // Walk-away rate: completions with choice = 'walk_away' / total completions
  let walkAwayRate = 0;
  if (completions > 0) {
    const walkAwayResult = await pool.query(`
      SELECT COUNT(*) AS walk_aways
      FROM demo_events
      WHERE event_type = 'demo_completed' AND choice = 'walk_away'
    `);
    const walkAways = parseInt(walkAwayResult.rows[0].walk_aways, 10) || 0;
    walkAwayRate = Math.round(walkAways / completions * 100);
  }

  const data = {
    waitlist_count: waitlistCount,
    demo_starts: starts,
    demo_completions: completions,
    demo_completion_rate: starts > 0 ? Math.round(completions / starts * 100) : 0,
    demo_walk_away_rate: walkAwayRate
  };

  cache = { data, expires: Date.now() + CACHE_TTL_MS };
  return data;
}

module.exports = { getPublicStats };
