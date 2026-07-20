// services/store.js
// One persistence seam for the new features (gear, Jarvis memory, lore art index)
// so they run identically on the local dev server and in production.
//
//   DATABASE_URL set  → a single `sturdy_kv` table (key text, value jsonb)
//   no DATABASE_URL   → in-memory Map (dev, tests, and graceful boot without a DB)
//
// This is why server.js can boot and serve the whole new site even before a
// database is attached — the read APIs (lore, gear vitrine, key status) never
// touch Postgres, and the write paths degrade to memory instead of crashing.

const hasDb = !!process.env.DATABASE_URL;
let pool = null;
if (hasDb) { try { pool = require('../db/index'); } catch (e) { pool = null; } }

const mem = new Map();
let ensured = false;

async function ensure() {
  if (!pool || ensured) return;
  await pool.query(
    'CREATE TABLE IF NOT EXISTS sturdy_kv (k text PRIMARY KEY, v jsonb NOT NULL, updated_at timestamptz DEFAULT now())'
  );
  ensured = true;
}

async function get(key, dflt) {
  const fallback = dflt === undefined ? null : dflt;
  if (!pool) return mem.has(key) ? mem.get(key) : fallback;
  try {
    await ensure();
    const r = await pool.query('SELECT v FROM sturdy_kv WHERE k = $1', [key]);
    return r.rows[0] ? r.rows[0].v : fallback;
  } catch (e) { return fallback; }
}

async function set(key, val) {
  if (!pool) { mem.set(key, val); return; }
  try {
    await ensure();
    await pool.query(
      'INSERT INTO sturdy_kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = $2, updated_at = now()',
      [key, val]
    );
  } catch (e) { /* never crash a request over a write */ }
}

// Preload a set of keys into a plain object, for use as a SYNCHRONOUS ctx by
// jarvis-skills (whose tool handlers call ctx.read/ctx.write synchronously).
// Persist the dirty keys back afterward.
async function snapshot(keys) {
  // Parallelize gets to avoid serial awaits — faster when multiple keys exist.
  const entries = await Promise.all(keys.map(k => get(k, null).then(v => [k, v])));
  const o = {};
  for (const [k, v] of entries) o[k] = v;
  return o;
}
async function persist(obj, keys) {
  // Parallelize sets to speed writes when multiple keys need persistence.
  await Promise.all(keys.map(k => set(k, obj[k])));
}

module.exports = { get, set, snapshot, persist, hasDb: () => hasDb, usingMemory: () => !pool };
