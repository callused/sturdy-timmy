// services/timmy_engine.js
// Timmy AI check-in engine.
// Trigger: user drifts from their stated goal (goal set, no session logged since).
// Brain: claude-3-5-haiku-20241022 (services/claude.js).
// Delivery: Vercel SMS backend (SMS_BACKEND_URL) — every attempt logged to timmy_sms_log
// so failure states are visible even while A2P 10DLC approval is pending.

const pool = require('../db');
const claude = require('./claude');

const DRIFT_HOURS = parseFloat(process.env.TIMMY_DRIFT_HOURS || '3');
const SCAN_INTERVAL_MS = 15 * 60 * 1000; // 15 min
// UTC hours during which we do NOT text (default 04–14 UTC ≈ 10pm–8am US Central)
const QUIET_UTC = (process.env.TIMMY_SMS_QUIET_UTC || '4-14').split('-').map(Number);

function firstName(user) {
  return ((user.full_name || '').trim().split(/\s+/)[0]) || 'you';
}

// ── Persona ─────────────────────────────────────────────────
function buildSmsSystemPrompt(user, hoursDrifting) {
  return [
    'You are Timmy — a silverback gorilla guardian. Blunt, direct, zero fluff. You protect one thing: the commitment this human made to themselves.',
    'You are writing a single SMS text message. Hard rules:',
    '- Maximum 300 characters. One message. No greeting fluff, no sign-off, no emojis, no hashtags, no markdown.',
    `- Address them by name: ${firstName(user)}.`,
    '- Reference their stated goal specifically. Do not quote it back word-for-word; hold it over them.',
    '- Tone: quiet force. A silverback does not yell. It states facts and expects movement.',
    '- End with one concrete command: the smallest action that restarts the goal right now.',
    '',
    `Context: they declared this goal: "${user.current_goal}". That was ${hoursDrifting} hour(s) ago. They have not logged a single focus session since. They are drifting.`
  ].join('\n');
}

async function generateDriftMessage(user, hoursDrifting) {
  if (!claude.isConfigured()) {
    // Visible, honest fallback — never fake AI
    return {
      ai: false,
      text: `${firstName(user)}. You said: "${String(user.current_goal).slice(0, 80)}". That was ${hoursDrifting}h ago and you have done nothing. Open the timer. Start one session. Now. — Timmy`
    };
  }
  const text = await claude.complete({
    system: buildSmsSystemPrompt(user, hoursDrifting),
    userMessage: 'Write the SMS now.',
    maxTokens: 160
  });
  return { ai: true, text: text.slice(0, 320) };
}

// ── SMS delivery via Vercel backend ─────────────────────────
async function sendSMS(to, body) {
  const url = process.env.SMS_BACKEND_URL;
  if (!url) throw new Error('SMS_BACKEND_URL not set');
  const headers = { 'content-type': 'application/json' };
  if (process.env.SMS_BACKEND_SECRET) {
    headers['authorization'] = 'Bearer ' + process.env.SMS_BACKEND_SECRET;
  }
  const resp = await fetch(url, {
    method: 'POST',
    headers,
    // `to` + both `body` and `message` keys to match common SMS backend contracts
    body: JSON.stringify({ to, body, message: body })
  });
  const respText = await resp.text().catch(() => '');
  if (!resp.ok) {
    throw new Error(`SMS backend ${resp.status}: ${respText.slice(0, 300)}`);
  }
  return respText.slice(0, 500);
}

// ── Logging (failure states must be visible) ────────────────
async function logSms(userId, phone, message, status, detail) {
  try {
    await pool.query(
      `INSERT INTO timmy_sms_log (user_id, phone, message, status, detail)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, phone, message, status, (detail || '').slice(0, 1000)]
    );
  } catch (err) {
    console.error('[timmy-engine] failed to write timmy_sms_log:', err.message);
  }
}

// ── Drift detection ──────────────────────────────────────────
function hasSessionSince(sessionHistory, since) {
  const history = Array.isArray(sessionHistory) ? sessionHistory : [];
  const sinceTs = new Date(since).getTime();
  return history.some(s => {
    const t = s && s.timestamp ? new Date(s.timestamp).getTime() : 0;
    return t >= sinceTs;
  });
}

function inQuietHours(now = new Date()) {
  const h = now.getUTCHours();
  const [start, end] = QUIET_UTC;
  if (isNaN(start) || isNaN(end)) return false;
  return start <= end ? (h >= start && h < end) : (h >= start || h < end);
}

async function findDriftingUsers() {
  const result = await pool.query(
    `SELECT id, full_name, email, phone_number, current_goal, goal_set_at,
            session_history, last_drift_sms_at
     FROM users
     WHERE sms_opt_in = TRUE
       AND phone_number IS NOT NULL
       AND current_goal IS NOT NULL
       AND goal_set_at > NOW() - interval '24 hours'
       AND goal_set_at < NOW() - ($1 * interval '1 hour')
       AND (last_drift_sms_at IS NULL OR last_drift_sms_at < NOW() - interval '20 hours')`,
    [DRIFT_HOURS]
  );
  // Final filter in JS: any focus session since the goal was set = not drifting
  return result.rows.filter(u => !hasSessionSince(u.session_history, u.goal_set_at));
}

async function checkInUser(user) {
  const hoursDrifting = Math.max(1, Math.round((Date.now() - new Date(user.goal_set_at).getTime()) / 3_600_000));
  let msg;
  try {
    msg = await generateDriftMessage(user, hoursDrifting);
  } catch (err) {
    await logSms(user.id, user.phone_number, '', 'failed', 'claude: ' + err.message);
    return { ok: false, stage: 'generate', error: err.message };
  }
  try {
    const backendResp = await sendSMS(user.phone_number, msg.text);
    await pool.query(`UPDATE users SET last_drift_sms_at = NOW() WHERE id = $1`, [user.id]);
    await logSms(user.id, user.phone_number, msg.text, 'sent', (msg.ai ? 'ai' : 'fallback') + ' | ' + backendResp);
    return { ok: true, message: msg.text, ai: msg.ai, backend: backendResp };
  } catch (err) {
    // still stamp last_drift_sms_at? No — leave unset so it retries next scan,
    // but the failed attempt is in the log for visibility.
    await logSms(user.id, user.phone_number, msg.text, 'failed', 'send: ' + err.message);
    return { ok: false, stage: 'send', message: msg.text, error: err.message };
  }
}

async function scanForDrift() {
  if (inQuietHours()) return { skipped: 'quiet_hours' };
  let users;
  try {
    users = await findDriftingUsers();
  } catch (err) {
    // Most likely: migration not yet applied. Loud but non-fatal.
    console.error('[timmy-engine] drift scan query failed (migration applied?):', err.message);
    return { error: err.message };
  }
  const results = [];
  for (const u of users) {
    results.push({ user_id: u.id, ...(await checkInUser(u)) });
  }
  if (results.length) console.log('[timmy-engine] drift scan:', JSON.stringify(results));
  return { checked: users.length, results };
}

function startDriftScheduler() {
  if (process.env.TIMMY_DRIFT_ENABLED === '0') {
    console.log('[timmy-engine] drift scheduler disabled via TIMMY_DRIFT_ENABLED=0');
    return;
  }
  console.log(`[timmy-engine] drift scheduler started (threshold ${DRIFT_HOURS}h, every 15m, quiet UTC ${QUIET_UTC.join('-')})`);
  setInterval(() => { scanForDrift().catch(err => console.error('[timmy-engine] scan error:', err)); }, SCAN_INTERVAL_MS);
  // First scan 60s after boot so migrations/DB are settled
  setTimeout(() => { scanForDrift().catch(err => console.error('[timmy-engine] scan error:', err)); }, 60 * 1000);
}

module.exports = { startDriftScheduler, scanForDrift, checkInUser, generateDriftMessage, sendSMS, buildSmsSystemPrompt };
