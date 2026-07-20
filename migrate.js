// migrate.js — the build step (`npm run build` → `npm run migrate`).
//
// This file was referenced by package.json but did NOT exist, so a repo-defined
// deploy would crash at build with "Cannot find module migrate.js". Now it:
//   1. runs every migrations/*.js in name order (each exports { up: async (client) })
//   2. records applied ones in a _migrations table so re-runs are safe
//   3. ensures sturdy_kv, the table the new features (gear, Jarvis) persist to
//
// With no DATABASE_URL it exits 0 without touching anything — so local dev and
// CI never need a database.

const fs = require('fs');
const path = require('path');

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log('[migrate] no DATABASE_URL set — nothing to do (local/CI). Exiting clean.');
    return;
  }
  const pool = require('./db/index');

  await pool.query('CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, run_at timestamptz DEFAULT now())');

  const dir = path.join(__dirname, 'migrations');
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort()
    : [];

  for (const f of files) {
    const already = (await pool.query('SELECT 1 FROM _migrations WHERE name = $1', [f])).rowCount;
    if (already) { console.log('[migrate] skip (done):', f); continue; }
    const mod = require(path.join(dir, f));
    const up = mod.up || (typeof mod === 'function' ? mod : null);
    if (!up) { console.warn('[migrate] no up() in', f, '— skipping'); continue; }
    console.log('[migrate] running:', f);
    await up(pool);
    await pool.query('INSERT INTO _migrations (name) VALUES ($1) ON CONFLICT DO NOTHING', [f]);
  }

  // The one table the new Canopy features need.
  await pool.query('CREATE TABLE IF NOT EXISTS sturdy_kv (k text PRIMARY KEY, v jsonb NOT NULL, updated_at timestamptz DEFAULT now())');
  console.log('[migrate] sturdy_kv ready. Migrations complete.');
}

main()
  .then(() => process.exit(0))
  .catch((e) => { console.error('[migrate] FAILED:', e.message); process.exit(1); });
