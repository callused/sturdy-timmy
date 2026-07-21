#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
 * STURDYBUDDY — LOCAL DEV SERVER
 *
 *   node dev-server.js      (that's it — no npm install, no database)
 *
 * Zero dependencies. Node built-ins only. Everything persists to
 * ./.sturdy-local/data.json so state survives restarts, which is
 * the honest bar from the manifesto (§0.2 no phantom success).
 *
 * Production deploy still uses server.js + Postgres. This file is
 * the one you run to SEE and TEST the whole product locally.
 * ───────────────────────────────────────────────────────────── */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const url = require('url');

// ── .env loader ──────────────────────────────────────────────
// Keys live in a gitignored .env file, never on a command line (shell history)
// and never in a source file. Must run BEFORE the service requires below, since
// those read process.env at module load.
(function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq < 1) continue;
      const key = t.slice(0, eq).trim();
      let val = t.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;   // real env always wins
    }
    console.log('[dev] loaded .env');
  } catch (e) { console.warn('[dev] .env unreadable:', e.message); }
})();

const jarvisBrain = require('./services/jarvis-brain');
const jarvisSkills = require('./services/jarvis-skills');
const geminiLive = require('./services/gemini-live');
const wsServer = require('./services/ws-server');
const gear = require('./services/gear');
const lore = require('./services/lore');
const keycheck = require('./services/keycheck');

// ── local-only guard ─────────────────────────────────────────
// The setup + comic-save endpoints write to disk (.env, /comic). They must ONLY
// ever run for a request coming from this machine, so a deployed server can never
// be told to write a secret by a random visitor.
function isLocalReq(req) {
  const a = (req.socket && req.socket.remoteAddress) || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

// ── safe .env writer ─────────────────────────────────────────
// Merges one key into .env without clobbering the rest. Never logs the value.
function writeEnvKey(name, value) {
  const file = path.join(ROOT, '.env');
  let lines = [];
  try { if (fs.existsSync(file)) lines = fs.readFileSync(file, 'utf8').split(/\r?\n/); } catch (e) {}
  let found = false;
  // compile regex once to avoid repeated RegExp construction in the map
  const re = new RegExp('^\\s*' + name + '\\s*=');
  lines = lines.map((l) => {
    if (re.test(l)) { found = true; return `${name}=${value}`; }
    return l;
  });
  if (!found) {
    if (lines.length && lines[lines.length - 1].trim() !== '') lines.push('');
    lines.push(`${name}=${value}`);
  }
  // set the runtime env immediately, write file asynchronously to avoid blocking
  process.env[name] = value;   // live for this run, so no restart needed for reads via process.env
  fs.writeFile(file, lines.join('\n'), (err) => {
    if (err) console.error('[dev] writeEnvKey failed', err.message);
  });
}

// comic pages live here; the drag-drop saves into it. Computed lazily because
// PUBLIC is declared further down — a plain const here would hit the temporal
// dead zone and crash at boot (which node --check does NOT catch).
function comicDir() { return path.join(PUBLIC, 'comic'); }

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, '.sturdy-local');
const DATA_FILE = path.join(DATA_DIR, 'data.json');

// ── tiny JSON store ──────────────────────────────────────────
const BLANK = {
  users: {},          // id -> user
  sessions: {},       // sid -> userId
  presence: {},       // sid -> lastSeen
  messages: [],       // study hall
  events: [],         // analytics
  waitlist: [],
  goals: {},          // userId -> daily goal
  streaks: {},        // userId -> {current,longest,last}
  timmyMemory: {}     // userId -> last check-in
};
let DB = JSON.parse(JSON.stringify(BLANK));

function loadDB() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DATA_FILE)) DB = Object.assign(JSON.parse(JSON.stringify(BLANK)), JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
  } catch (e) { console.warn('[dev] fresh store:', e.message); }
}
let saveTimer = null;
function saveDB() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.writeFile(DATA_FILE, JSON.stringify(DB, null, 2), (err) => {
        if (err) console.error('[dev] save failed', err.message);
      });
    } catch (e) { console.error('[dev] save failed', e.message); }
  }, 150);
}
loadDB();

// ── helpers ──────────────────────────────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.zip': 'application/zip',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg'
};

function send(res, code, body, headers = {}) {
  const payload = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(code, Object.assign({
    'Content-Type': typeof body === 'object' && !Buffer.isBuffer(body) ? 'application/json; charset=utf-8' : 'text/plain',
    'Cache-Control': 'no-store'
  }, headers));
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 2e6) req.destroy(); });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { return resolve(JSON.parse(raw)); } catch (e) {}
      const out = {};
      raw.split('&').forEach((p) => {
        const [k, v] = p.split('=');
        if (k) out[decodeURIComponent(k)] = decodeURIComponent((v || '').replace(/\+/g, ' '));
      });
      resolve(out);
    });
  });
}

function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((c) => {
    const i = c.indexOf('=');
    if (i > 0) out[c.slice(0, i).trim()] = c.slice(i + 1).trim();
  });
  return out;
}

function currentUser(req) {
  const sid = cookies(req).sturdy_sid;
  const uid = sid && DB.sessions[sid];
  return uid ? DB.users[uid] || null : null;
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.full_name || '', email: u.email, avatar: u.avatar_url || null,
    country: u.country || null, show_country: u.show_country !== false,
    created_at: u.created_at, onboarded_at: u.onboarded_at || null,
    current_goal: u.current_goal || null, goal_set_at: u.goal_set_at || null
  };
}

function newSession(res, userId) {
  const sid = crypto.randomBytes(16).toString('hex');
  DB.sessions[sid] = userId;
  saveDB();
  res.setHeader('Set-Cookie', `sturdy_sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
}

// ── static files ─────────────────────────────────────────────
const PAGES = {
  '/': 'app.html', '/app': 'app.html', '/timmy': 'app.html',
  '/hero': 'hero/timmy-drift.html',
  '/account': 'account.html', '/login': 'login.html', '/download': 'download.html',
  '/demo': 'demo.html', '/demo-complete': 'demo-complete.html', '/welcome': 'welcome.html',
  '/blog': 'blog/index.html', '/admin': 'admin.html', '/boundaries': 'boundaries.html',
  '/protocols': 'protocols.html', '/action-log': 'action-log.html',
  '/accountability': 'accountability.html', '/mind-map': 'mind-map.html',
  '/reset-password': 'reset-password.html', '/landing': 'index.html',
  '/jarvis': 'jarvis.html',
  '/jungle': 'jungle.html', '/canopy': 'jungle.html', '/comic': 'comic.html',
  '/setup': 'setup.html', '/keys': 'setup.html'
};

function serveStatic(req, res, pathname) {
  let rel = PAGES[pathname] || pathname.replace(/^\/+/, '');
  if (!rel) rel = 'app.html';
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC)) return send(res, 403, 'forbidden');

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // pretty URL fallback: /foo -> foo.html
      const alt = path.join(PUBLIC, rel + '.html');
      if (fs.existsSync(alt)) return streamFile(res, alt);
      return send(res, 404, 'Not found: ' + pathname);
    }
    streamFile(res, file);
  });
}

function streamFile(res, file) {
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

// ── Timmy AI (real Claude call when key present, honest fallback when not) ──
async function timmyCheckin(user) {
  const key = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;
  const name = ((user && user.full_name) || '').trim().split(/\s+/)[0] || 'you';
  const goal = (user && user.current_goal) || null;

  if (!key) {
    return {
      ai: false,
      message: goal
        ? `${name}. You said: "${goal}". I'm still watching that promise. Open the timer. One session. Now.`
        : `${name}. No goal set. That's the problem. Name the one thing that matters today, then start the clock.`
    };
  }
  const system = `You are Timmy — a silverback gorilla guardian and accountability coach. Blunt, direct, zero fluff, never cruel, never shaming. Address the user by name: ${name}. 3-5 sentences max, one short paragraph, no emojis, no markdown, no lists. End with one concrete command.`;
  const userMsg = goal
    ? `The user has initiated a check-in. Their stated goal is: "${goal}". Drive the check-in.`
    : `The user has initiated a check-in but has not set a goal. Call that out and make them name it.`;
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-3-5-haiku-20241022', max_tokens: 200, system, messages: [{ role: 'user', content: userMsg }] })
  });
  if (!resp.ok) throw new Error('Anthropic ' + resp.status + ': ' + (await resp.text()).slice(0, 200));
  const data = await resp.json();
  return { ai: true, message: ((data.content && data.content[0] && data.content[0].text) || '').trim() };
}

// ── API ──────────────────────────────────────────────────────
// ── Jarvis: streaming conversation over SSE ──────────────────
// Streams token-by-token so the gorilla can light up in real time rather than
// popping in after a silent pause.
async function jarvisChat(req, res, me, body) {
  const history = Array.isArray(body.history) ? body.history.slice(-20) : [];
  const userName = (me && (me.name || me.first_name)) || body.name || 'Philippe';
  const userId = (me && me.id) || 'local';

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  const emit = (type, data) => res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);

  // Honest fallback: no key means no AI, and we say so — we never fake a brain.
  if (!jarvisBrain.isConfigured()) {
    const goal = (DB.goals[userId] && (DB.goals[userId].goal || DB.goals[userId])) || null;
    emit('meta', { ai: false, model: null });
    emit('delta', {
      text: goal
        ? `${userName}. I can hear you, but my brain isn't plugged in — no API key set. You said: "${goal}". That promise is still open. Start the clock.`
        : `${userName}. I can hear you, but my brain isn't plugged in yet. Set ANTHROPIC_API_KEY and restart me. Until then: name the one thing that matters today.`
    });
    emit('done', { ai: false, toolCalls: [] });
    return res.end();
  }

  const uiQueue = [];
  const ctx = {
    userId, userName,
    read: (k) => DB[k],
    write: (k, v) => { DB[k] = v; saveDB(); },
    ui: (command, payload) => uiQueue.push({ command, payload })
  };
  const skills = jarvisSkills.createSkills(ctx);

  try {
    const out = await jarvisBrain.converse({
      history,
      userName: userName + jarvisSkills.memoryPreamble(ctx),
      tools: skills.schemas,
      deep: !!body.deep,
      runTool: (name, input) => skills.run(name, input),
      onDelta: (t) => emit('delta', { text: t }),
      onTool: (t) => emit('tool', { name: t.name, input: t.input })
    });
    uiQueue.forEach((u) => emit('ui', u));
    emit('done', { ai: true, model: out.model, toolCalls: out.toolCalls.map((c) => c.name) });
  } catch (e) {
    console.error('[jarvis]', e.message);
    emit('error', { message: e.message });
  }
  res.end();
}

async function api(req, res, pathname, query) {
  const me = currentUser(req);
  const body = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) ? await readBody(req) : {};
  const need = () => { send(res, 401, { error: 'Not authenticated' }); return null; };

  switch (pathname) {
    // ── health ──
    case '/health':
    case '/api/health':
      return send(res, 200, { status: 'healthy', mode: 'local-dev', users: Object.keys(DB.users).length });

    // ── auth ──
    case '/auth/me':
      return send(res, 200, { user: publicUser(me) });

    case '/auth/signup': {
      const { fullName, email, password } = body;
      if (!fullName || !email || !password || String(password).length < 8)
        return send(res, 400, { error: 'Full name, email, and an 8+ character password are required' });
      const mail = String(email).trim().toLowerCase();
      if (Object.values(DB.users).some((u) => u.email === mail)) return send(res, 409, { error: 'Email already in use' });
      const id = Object.keys(DB.users).length + 1;
      DB.users[id] = {
        id, full_name: String(fullName).trim(), email: mail,
        password_hash: crypto.createHash('sha256').update(String(password)).digest('hex'), // local dev only
        created_at: new Date().toISOString(), links: []
      };
      DB.streaks[id] = { current_streak: 0, longest_streak: 0, last_activity_date: null };
      newSession(res, id);
      saveDB();
      return send(res, 302, '', { Location: '/app' });
    }

    case '/auth/signin': {
      const mail = String(body.email || '').trim().toLowerCase();
      const hash = crypto.createHash('sha256').update(String(body.password || '')).digest('hex');
      const u = Object.values(DB.users).find((x) => x.email === mail && x.password_hash === hash);
      if (!u) return send(res, 401, { error: 'Invalid email or password' });
      newSession(res, u.id);
      return send(res, 302, '', { Location: '/app' });
    }

    case '/auth/logout': {
      const sid = cookies(req).sturdy_sid;
      if (sid) delete DB.sessions[sid];
      saveDB();
      return send(res, 200, { ok: true });
    }

    case '/auth/forgot-password':
      return send(res, 200, { ok: true, note: 'local dev: no email sent' });

    // ── account ──
    case '/api/account': {
      if (!me) return need();
      const safe = (u) => { const { password_hash, ...rest } = u; return rest; }; // never leak the hash
      if (req.method === 'GET') return send(res, 200, safe(me));
      Object.assign(me, {
        bio: body.bio ?? me.bio, country: body.country ?? me.country,
        show_country: body.show_country ?? me.show_country,
        phone_number: body.phone_number !== undefined ? body.phone_number : me.phone_number,
        sms_opt_in: typeof body.sms_opt_in === 'boolean' ? body.sms_opt_in : me.sms_opt_in
      });
      saveDB();
      return send(res, 200, safe(me));
    }

    case '/api/account/streak': {
      if (!me) return need();
      return send(res, 200, DB.streaks[me.id] || { current_streak: 0, longest_streak: 0, last_activity_date: null });
    }

    case '/api/account/profiles': {
      const ids = String(query.ids || '').split(',').map(Number).filter(Boolean);
      return send(res, 200, ids.map((id) => DB.users[id]).filter(Boolean).map((u) => ({
        id: u.id, country: u.country || null, avatar_url: u.avatar_url || null,
        show_country: u.show_country !== false, current_streak: (DB.streaks[u.id] || {}).current_streak || 0
      })));
    }

    // ── onboarding + goals ──
    case '/api/onboarding/complete': {
      if (!me) return need();
      me.onboarded_at = new Date().toISOString();
      me.focus_killer = body.focus_killer || null;
      if (body.goal) { me.current_goal = body.goal; me.goal_set_at = new Date().toISOString(); }
      saveDB();
      return send(res, 200, { success: true, onboarded_at: me.onboarded_at });
    }

    case '/api/daily-goal': {
      if (!me) return send(res, 200, { goal: null });
      if (req.method === 'GET') return send(res, 200, DB.goals[me.id] || { goal: null });
      DB.goals[me.id] = { goal: body.goal || null, set_at: new Date().toISOString() };
      me.current_goal = body.goal || me.current_goal;
      me.goal_set_at = new Date().toISOString();
      saveDB();
      return send(res, 200, DB.goals[me.id]);
    }

    // ── study hall / presence (drives the Monkey Room) ──
    case '/api/study-hall/heartbeat':
    case '/api/presence/heartbeat': {
      const sid = body.sessionId || cookies(req).sturdy_sid || req.socket.remoteAddress;
      DB.presence[sid] = Date.now();
      saveDB();
      return send(res, 200, { ok: true });
    }

    case '/api/study-hall/presence':
    case '/api/presence/study-hall': {
      const now = Date.now();
      Object.keys(DB.presence).forEach((k) => { if (now - DB.presence[k] > 90000) delete DB.presence[k]; });
      return send(res, 200, { count: Object.keys(DB.presence).length });
    }

    case '/api/study-hall/messages': {
      if (req.method === 'GET') return send(res, 200, { messages: DB.messages.slice(-50) });
      const text = String(body.text || body.message || '').slice(0, 240);
      if (!text) return send(res, 400, { error: 'empty' });
      DB.messages.push({
        id: DB.messages.length + 1, text,
        user_id: me ? me.id : null,
        name: me ? me.full_name : 'guest',
        created_at: new Date().toISOString()
      });
      saveDB();
      return send(res, 200, { ok: true });
    }

    // ── Timmy AI ──
    case '/api/timmy/checkin': {
      try {
        const out = await timmyCheckin(me);
        if (me) { DB.timmyMemory[me.id] = { message: out.message, at: new Date().toISOString() }; saveDB(); }
        return send(res, 200, { message: out.message, ai: out.ai, model: out.ai ? 'claude-3-5-haiku-20241022' : 'local-fallback' });
      } catch (e) {
        return send(res, 502, { error: 'checkin failed', detail: e.message });
      }
    }

    case '/api/timmy/sms-test': {
      const backend = process.env.SMS_BACKEND_URL;
      if (!backend) return send(res, 503, { ok: false, stage: 'config', error: 'SMS_BACKEND_URL not set (expected in local dev)' });
      try {
        const out = await timmyCheckin(me);
        const r = await fetch(backend, {
          method: 'POST',
          headers: Object.assign({ 'content-type': 'application/json' },
            process.env.SMS_BACKEND_SECRET ? { authorization: 'Bearer ' + process.env.SMS_BACKEND_SECRET } : {}),
          body: JSON.stringify({ to: (me && me.phone_number) || body.phone, body: out.message, message: out.message })
        });
        return send(res, r.ok ? 200 : 502, { ok: r.ok, message: out.message, backend: (await r.text()).slice(0, 300) });
      } catch (e) {
        return send(res, 502, { ok: false, stage: 'send', error: e.message });
      }
    }

    // ── social / stats (kept simple + honest in local mode) ──
    case '/api/friends':
    case '/api/friends/requests':
    case '/api/friends/sent':
      return send(res, 200, []);
    case '/api/friends/request':
    case '/api/friends/accept':
    case '/api/friends/decline':
    case '/api/friends/remove':
      return send(res, 200, { ok: true });

    case '/api/leaderboard/weekly':
      return send(res, 200, { leaders: [] });

    case '/api/stats/public':
      return send(res, 200, {
        waitlist_count: DB.waitlist.length,
        sessions_today: DB.events.filter((e) => e.name === 'focus_complete').length,
        active_now: Object.keys(DB.presence).length
      });

    case '/api/waitlist': {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email.includes('@')) return send(res, 400, { error: 'valid email required' });
      const code = crypto.randomBytes(4).toString('hex');
      DB.waitlist.push({ email, code, at: new Date().toISOString() });
      saveDB();
      return send(res, 200, { ok: true, share_url: '/share/' + code });
    }

    case '/api/analytics/events':
    case '/api/analytics/demo':
    case '/api/analytics/exit-intent': {
      DB.events.push({ name: body.event_name || body.event_type || 'event', props: body, at: Date.now() });
      if (DB.events.length > 5000) DB.events = DB.events.slice(-2000);
      saveDB();
      return send(res, 200, { ok: true });
    }

    // ── admin (local only, no auth wall in dev) ──
    case '/api/admin/stats':
    case '/api/admin/dashboard':
      return send(res, 200, {
        users: Object.keys(DB.users).length, waitlist: DB.waitlist.length,
        messages: DB.messages.length, events: DB.events.length,
        active_now: Object.keys(DB.presence).length
      });
    case '/api/admin/health':
      return send(res, 200, { status: 'healthy', mode: 'local-dev' });
    case '/api/admin/messages':
      return send(res, 200, { messages: DB.messages.slice(-100) });

    // ── JARVIS ──────────────────────────────────────────────
    case '/api/jarvis/status':
      return send(res, 200, {
        ai: jarvisBrain.isConfigured(),
        models: jarvisBrain.MODELS,
        tools: jarvisSkills.SCHEMAS.map((s) => s.name),
        lanes: ['discipline', 'analytics', 'tutoring', 'marketing']
      });

    case '/api/jarvis/chat':
      return jarvisChat(req, res, me, body);

    // ── GEAR + LORE ─────────────────────────────────────────
    case '/api/gear/vitrine':
      return send(res, 200, { gear: gear.vitrine(DB.gear_ledger || {}) });

    case '/api/gear/tiers': {
      const claimed = ((DB.gear_ledger || {})['jersey-firstgen'] || []).length;
      return send(res, 200, {
        tiers: gear.TIERS,
        founding_claimed: claimed,
        founding_remaining: Math.max(0, gear.TIERS.founding.capped - claimed)
      });
    }

    case '/api/gear/mine': {
      if (!me) return send(res, 200, { owned: [], tier: 'free', credits: gear.credits('free', 0) });
      const tier = me.tier || 'free';
      return send(res, 200, {
        owned: gear.ownedBy(DB.gear_ledger || {}, me.id),
        tier,
        slots: gear.TIERS[tier].gear_slots,
        credits: gear.credits(tier, (DB.jarvis_minutes || {})[me.id] || 0)
      });
    }

    case '/api/gear/claim': {
      if (!me) return need();
      const ledger = DB.gear_ledger = DB.gear_ledger || {};
      const result = gear.claim(ledger, { gearId: body.gearId, userId: me.id, tier: me.tier || 'free' });
      if (result.ok) saveDB();
      return send(res, result.ok ? 200 : 409, result);
    }

    case '/api/lore/pages':
    case '/api/lore/chapters': {
      // art index = which page images actually exist on disk right now
      const art = {};
      try {
        for (const p of lore.PAGES) {
          if (fs.existsSync(path.join(comicDir(), p.image))) art[p.image] = true;
        }
      } catch (e) {}
      const pages = lore.pages(art);
      return send(res, 200, { canon: lore.CANON, family: lore.FAMILY, pages, chapters: pages, dev: isLocalReq(req) });
    }

    case '/api/lore/chapter':
    case '/api/lore/page': {
      const c = lore.page(query.id);
      return c ? send(res, 200, c) : send(res, 404, { error: 'no such page' });
    }

    // dev-only: save a dropped comic page image into public/comic/
    case '/api/comic/save': {
      if (!isLocalReq(req)) return send(res, 403, { ok: false, note: 'comic save is local-only' });
      const n = Math.max(1, Math.min(lore.PAGES.length, parseInt(body.page, 10) || 0));
      const m = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl || '');
      if (!n || !m) return send(res, 400, { ok: false, note: 'need {page, dataUrl}' });
      try {
        fs.mkdirSync(comicDir(), { recursive: true });
        // normalise every page to origin-N.png so lore.js image names line up
        const buf = Buffer.from(m[2], 'base64');
        if (buf.length > 12 * 1024 * 1024) return send(res, 413, { ok: false, note: 'image over 12MB' });
        fs.writeFileSync(path.join(comicDir(), `origin-${n}.png`), buf);
        return send(res, 200, { ok: true, page: n, saved: `origin-${n}.png` });
      } catch (e) { return send(res, 500, { ok: false, note: e.message }); }
    }

    // ── API KEYS (multi-provider) ───────────────────────────
    case '/api/key/status':
      return send(res, 200, {
        providers: keycheck.PROVIDERS,
        present: {
          anthropic: !!(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY),
          gemini: !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)
        },
        dev: isLocalReq(req)
      });

    case '/api/key/check': {
      // recognises the key; never stores or echoes it
      const d = keycheck.detect(body.key || '');
      return send(res, 200, {
        ok: d.ok, provider: d.provider, label: d.label, powers: d.powers,
        mode: d.mode, note: d.note
      });
    }

    case '/api/key/save': {
      if (!isLocalReq(req)) return send(res, 403, { ok: false, note: 'Key save is local-only. On a hosted server, set the key as an environment variable instead.' });
      const key = String(body.key || '').trim();
      const d = keycheck.detect(key);
      const envName = keycheck.envFor(key, body.provider);
      if (!key || !envName || (!d.ok && d.provider !== 'openai')) {
        return send(res, 400, { ok: false, note: d.note || 'Unrecognized key.' });
      }
      if (d.provider === 'openai') return send(res, 400, { ok: false, note: 'OpenAI isn\'t wired into Timmy yet.' });
      try {
        writeEnvKey(envName, key);
        console.log(`[setup] wrote ${envName} = ${keycheck.mask(key)}`);   // masked — never the real value
        return send(res, 200, { ok: true, provider: d.provider, label: d.label, env: envName, restart: envName === 'GEMINI_API_KEY' });
      } catch (e) { return send(res, 500, { ok: false, note: e.message }); }
    }

    case '/api/jarvis/live-status': {
      const shape = geminiLive.keyShape();
      return send(res, 200, {
        available: geminiLive.isConfigured() && geminiLive.hasWebSocket(),
        key: geminiLive.isConfigured(),
        key_shape_ok: shape.ok,
        key_warning: geminiLive.isConfigured() && !shape.ok ? shape.note : null,
        node_ws: geminiLive.hasWebSocket(),
        node: process.version,
        model: geminiLive.MODEL,
        voice: geminiLive.VOICE,
        reason: !geminiLive.isConfigured() ? 'GEMINI_API_KEY not set'
              : !geminiLive.hasWebSocket() ? 'Node 22+ required for the built-in WebSocket client'
              : null
      });
    }

    default:
      console.log('[dev] unhandled API:', req.method, pathname);
      return send(res, 200, {});
  }
}

// ── server ───────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = decodeURIComponent(parsed.pathname);

  if (pathname === '/health' || pathname.startsWith('/api/') || pathname.startsWith('/auth/')) {
    api(req, res, pathname, parsed.query).catch((e) => {
      console.error('[dev] api error', e);
      send(res, 500, { error: 'server error', detail: e.message });
    });
    return;
  }
  serveStatic(req, res, pathname);
});

// ── Jarvis Live: browser  <—PCM—>  this server  <—PCM—>  Gemini Live ──
// The browser never sees the API key. Tools are the same jarvis-skills the
// Claude path uses, so both brains act on the same real data.
wsServer.attach(server, '/api/jarvis/live', (sock, req) => {
  const me = currentUser(req);
  const userId = (me && me.id) || 'local';
  const userName = (me && (me.name || me.first_name)) || 'Philippe';

  const ctrl = (type, data) => sock.send(JSON.stringify({ type, ...data }));

  if (!geminiLive.isConfigured() || !geminiLive.hasWebSocket()) {
    ctrl('error', {
      message: !geminiLive.isConfigured()
        ? 'GEMINI_API_KEY not set — live voice is off. Text and browser voice still work.'
        : `Node ${process.version} has no built-in WebSocket client. Node 22+ required.`
    });
    return sock.close(1011);
  }

  const uiQueue = [];
  const ctx = {
    userId, userName,
    read: (k) => DB[k],
    write: (k, v) => { DB[k] = v; saveDB(); },
    ui: (command, payload) => { uiQueue.push({ command, payload }); ctrl('ui', { command, payload }); }
  };
  const skills = jarvisSkills.createSkills(ctx);

  let session;
  try {
    session = geminiLive.connect({
      systemInstruction: jarvisBrain.systemPrompt(userName) + jarvisSkills.memoryPreamble(ctx),
      toolSchemas: skills.schemas,
      runTool: (name, args) => skills.run(name, args),
      onAudio: (pcm24k) => sock.send(pcm24k),                     // binary frame
      onText:  (text, who) => ctrl('transcript', { text, who }),
      onEvent: (type, data) => ctrl(type, data)
    });
  } catch (e) {
    ctrl('error', { message: e.message });
    return sock.close(1011);
  }

  sock.on('message', (data, isBinary) => {
    if (isBinary) return session.sendAudio(data);                 // raw 16 kHz PCM up
    try {
      const msg = JSON.parse(data);
      if (msg.type === 'text' && msg.text) session.sendText(msg.text);
      if (msg.type === 'bye') { session.close(); sock.close(); }
    } catch (e) { /* ignore malformed control frames */ }
  });

  sock.on('close', () => { try { session.close(); } catch (e) {} });
  console.log(`[live] session open for ${userName} (${geminiLive.MODEL})`);
});

server.listen(PORT, () => {
  const line = '─'.repeat(58);
  console.log(`\n${line}
  🦍  STURDYBUDDY — running locally
${line}
  App          http://localhost:${PORT}/
  Hero loop    http://localhost:${PORT}/hero
  Download     http://localhost:${PORT}/download
  Account      http://localhost:${PORT}/account
  Health       http://localhost:${PORT}/health

  Mode         local dev · no database required
  Data         ./.sturdy-local/data.json  (survives restarts)
  Timmy AI     ${process.env.ANTHROPIC_API_KEY ? 'LIVE (claude-3-5-haiku)' : 'fallback lines (set ANTHROPIC_API_KEY for real AI)'}

  Ctrl+C to stop.
${line}\n`);
});
