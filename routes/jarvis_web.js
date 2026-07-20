// routes/jarvis_web.js — production Jarvis + key-setup endpoints (Express).
// Reuses the exact tested services; persistence via services/store so a Jarvis
// turn reads/writes real state (Postgres in prod, memory without a DB).
const express = require('express');
const jarvisBrain = require('../services/jarvis-brain');
const jarvisSkills = require('../services/jarvis-skills');
const geminiLive = require('../services/gemini-live');
const keycheck = require('../services/keycheck');
const store = require('../services/store');

const router = express.Router();

// keys jarvis-skills may touch in a turn
const JKEYS = ['goals', 'streaks', 'sessions_log', 'events', 'users', 'waitlist', 'presence', 'jarvis_notes', 'jarvis_memory', 'gear_ledger', 'jarvis_minutes'];

function isLocal(req) {
  const a = (req.socket && req.socket.remoteAddress) || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

// Build a synchronous ctx over a preloaded snapshot; caller persists dirty keys.
function makeCtx(snap, dirty, userId, userName, onUi) {
  return {
    userId, userName,
    read: (k) => snap[k],
    write: (k, v) => { snap[k] = v; dirty.add(k); },
    ui: (command, payload) => { if (onUi) onUi({ command, payload }); }
  };
}

router.get('/jarvis/status', (req, res) => {
  res.json({
    ai: jarvisBrain.isConfigured(),
    models: jarvisBrain.MODELS,
    tools: jarvisSkills.SCHEMAS.map((s) => s.name),
    lanes: ['discipline', 'analytics', 'tutoring', 'marketing']
  });
});

router.get('/jarvis/live-status', (req, res) => {
  const shape = geminiLive.keyShape();
  res.json({
    available: geminiLive.isConfigured() && geminiLive.hasWebSocket(),
    key: geminiLive.isConfigured(),
    key_shape_ok: shape.ok,
    key_warning: geminiLive.isConfigured() && !shape.ok ? shape.note : null,
    node_ws: geminiLive.hasWebSocket(),
    node: process.version,
    model: geminiLive.MODEL, voice: geminiLive.VOICE,
    reason: !geminiLive.isConfigured() ? 'GEMINI_API_KEY not set'
          : !geminiLive.hasWebSocket() ? 'Node 22+ required for the built-in WebSocket client' : null
  });
});

router.post('/jarvis/chat', async (req, res) => {
  const history = Array.isArray(req.body.history) ? req.body.history.slice(-20) : [];
  const userName = (req.user && (req.user.name || req.user.first_name)) || req.body.name || 'Philippe';
  const userId = (req.user && req.user.id) || 'guest';

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no'
  });
  const emit = (type, data) => res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);

  if (!jarvisBrain.isConfigured()) {
    const goals = (await store.get('goals', {})) || {};
    const goal = goals[userId] && (goals[userId].goal || goals[userId]);
    emit('meta', { ai: false, model: null });
    emit('delta', { text: goal
      ? `${userName}. I can hear you, but my brain isn't plugged in — no API key set. You said: "${goal}". That promise is still open. Start the clock.`
      : `${userName}. I can hear you, but my brain isn't plugged in yet. Add a key in Setup, then talk to me.` });
    emit('done', { ai: false, toolCalls: [] });
    return res.end();
  }

  const snap = await store.snapshot(JKEYS);
  const dirty = new Set();
  const ctx = makeCtx(snap, dirty, userId, userName, (u) => emit('ui', u));
  const skills = jarvisSkills.createSkills(ctx);

  try {
    const out = await jarvisBrain.converse({
      history,
      userName: userName + jarvisSkills.memoryPreamble(ctx),
      tools: skills.schemas, deep: !!req.body.deep,
      runTool: (name, input) => skills.run(name, input),
      onDelta: (t) => emit('delta', { text: t }),
      onTool: (t) => emit('tool', { name: t.name, input: t.input })
    });
    await store.persist(snap, [...dirty]);
    emit('done', { ai: true, model: out.model, toolCalls: out.toolCalls.map((c) => c.name) });
  } catch (e) {
    emit('error', { message: e.message });
  }
  res.end();
});

// ── keys ──────────────────────────────────────────────────
router.get('/key/status', (req, res) => {
  // The production server never writes .env — keys come from the host's env vars.
  // So dev:false, which makes the setup page show the "set an env var" path and
  // hide the one-click save (that lives in the dev server via `npm run dev`).
  res.json({
    providers: keycheck.PROVIDERS,
    present: {
      anthropic: !!(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY),
      gemini: !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)
    },
    dev: false
  });
});

router.post('/key/check', (req, res) => {
  const d = keycheck.detect(req.body.key || '');
  res.json({ ok: d.ok, provider: d.provider, label: d.label, powers: d.powers, mode: d.mode, note: d.note });
});

// Production never writes .env. Keys are set as env vars in the host dashboard.
router.post('/key/save', (req, res) => {
  res.status(403).json({ ok: false, note: 'On the live site, set the key as an environment variable in your host dashboard (Render / Railway / Fly). To use the one-click save, run the app locally with: npm run dev' });
});

// Shared by the /api/jarvis/live WebSocket (attached in server.js).
async function liveSocket(sock, req, geminiLiveMod) {
  const g = geminiLiveMod || geminiLive;
  const url = require('url');
  const q = url.parse(req.url, true).query || {};
  const userId = 'live-guest';
  const userName = q.name || 'Philippe';
  const ctrl = (type, data) => sock.send(JSON.stringify({ type, ...data }));

  if (!g.isConfigured() || !g.hasWebSocket()) {
    ctrl('error', { message: !g.isConfigured() ? 'GEMINI_API_KEY not set — live voice is off.' : 'Node 22+ required for live voice.' });
    return sock.close(1011);
  }

  const snap = await store.snapshot(JKEYS);
  const dirty = new Set();
  const ctx = makeCtx(snap, dirty, userId, userName, (u) => ctrl('ui', u));
  const skills = jarvisSkills.createSkills(ctx);

  let session;
  try {
    session = g.connect({
      systemInstruction: jarvisBrain.systemPrompt(userName) + jarvisSkills.memoryPreamble(ctx),
      toolSchemas: skills.schemas,
      runTool: async (name, args) => { const r = await skills.run(name, args); await store.persist(snap, [...dirty]); return r; },
      onAudio: (pcm24k) => sock.send(pcm24k),
      onText: (text, who) => ctrl('transcript', { text, who }),
      onEvent: (type, data) => ctrl(type, data)
    });
  } catch (e) { ctrl('error', { message: e.message }); return sock.close(1011); }

  sock.on('message', (data, isBinary) => {
    if (isBinary) return session.sendAudio(data);
    try { const m = JSON.parse(data); if (m.type === 'text' && m.text) session.sendText(m.text); if (m.type === 'bye') { session.close(); sock.close(); } } catch (e) {}
  });
  sock.on('close', () => { try { session.close(); } catch (e) {} });
}

module.exports = router;
module.exports.liveSocket = liveSocket;
