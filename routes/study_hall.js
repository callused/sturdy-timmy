// Owns: /api/study-hall/* — heartbeat, presence, and message endpoints for the live Study Hall feature.
const router = require('express').Router();
const pool = require('../db');
const { upsertPresence, getActiveCount, insertMessage, getRecentMessages, getMessagesAfter, getTotalMessageCount } = require('../db/study_hall');
const Filter = require('bad-words');
const OpenAI = require('openai');

function looksLikeGoal(text) {
  const lower = text.toLowerCase().trim();
  const goalPatterns = [
    /^(i'm|im|i am|gonna|going to|working on|need to|gotta|have to|will|plan to|starting|finishing|completing)\b/,
    /\b(working|building|fixing|creating|writing|studying|learning|finishing|tackling|solving|implementing)\b/,
    /^(today|this session|right now|next|asap)[\s:,].*\b(finish|complete|work|build|create|fix|solve)/i,
  ];
  return goalPatterns.some(p => p.test(lower));
}

async function detectAndStoreGoal(userId, text) {
  if (!process.env.OPENAI_API_KEY) return;
  
  if (!looksLikeGoal(text)) {
    return;
  }
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const resp = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    max_tokens: 20,
    messages: [
      {
        role: 'system',
        content: 'Classify the message. Reply with exactly one word: GOAL if the message is a clear work/study goal declaration ("I\'m going to...", "Working on...", "Need to finish..."), or SKIP for anything else (questions, status updates, greetings, chit-chat).'
      },
      { role: 'user', content: text.slice(0, 300) }
    ]
  });
  const label = resp.choices[0]?.message?.content?.trim().toUpperCase();
  if (label === 'GOAL') {
    const { setUserGoal } = require('../db/users');
    await setUserGoal(userId, text);
  }
}

const URL_PATTERN = /(https?:\/\/|www\")/i;

// In-memory rate limit store — TODO: replace with Redis when scaling
const rateLimitMap = new Map();

function checkRateLimit(sessionId) {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerWindow = 20;
  const minIntervalMs = 3_000;

  let state = rateLimitMap.get(sessionId);
  if (!state) {
    state = { messages: [], lastSentAt: 0 };
    rateLimitMap.set(sessionId, state);
  }

  state.messages = state.messages.filter(t => now - t < windowMs);

  if (state.messages.length >= maxPerWindow) {
    return { allowed: false, message: "You're sending a lot. Take a breath." };
  }

  if (now - state.lastSentAt < minIntervalMs) {
    return { allowed: false, message: "Slow down a bit." };
  }

  state.lastSentAt = now;
  state.messages.push(now);
  return { allowed: true };
}

router.post('/study-hall/heartbeat', async (req, res) => {
  const { session_id, guest_id, display_name, page } = req.body;

  if (!session_id || typeof session_id !== 'string') {
    return res.status(400).json({ error: 'session_id required' });
  }

  try {
    await upsertPresence({ sessionId: session_id, guestId: guest_id, displayName: display_name || 'Anonymous', page });
    const count = await getActiveCount();
    res.json({ count });
  } catch (err) {
    console.error('[study_hall] heartbeat failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

router.get('/study-hall/presence', async (req, res) => {
  try {
    const [count, total] = await Promise.all([getActiveCount(), getTotalMessageCount()]);
    res.json({ count, total });
  } catch (err) {
    console.error('[study_hall] presence failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

router.post('/study-hall/messages', async (req, res) => {
  const { guest_id, display_name, body, session_id } = req.body;

  if (!session_id || typeof session_id !== 'string') {
    return res.status(400).json({ error: 'session_id required' });
  }
  if (!display_name || typeof display_name !== 'string') {
    return res.status(400).json({ error: 'display_name required' });
  }
  if (!body || typeof body !== 'string') {
    return res.status(400).json({ error: 'body required' });
  }
  if (body.length > 240) {
    return res.status(400).json({ error: 'body exceeds 240 characters' });
  }

  const rateCheck = checkRateLimit(session_id);
  if (!rateCheck.allowed) {
    return res.status(429).json({ error: rateCheck.message });
  }

  if (URL_PATTERN.test(body)) {
    return res.status(400).json({ error: "Links aren't allowed in Study Hall." });
  }

  const filter = new Filter();
  if (filter.isProfane(body)) {
    return res.status(400).json({ error: "Keep it encouraging — Timmy's watching." });
  }

  const cleanedBody = body.trim();
  const cleanedName = display_name.trim();

  if (req.user) {
    detectAndStoreGoal(req.user.id, cleanedBody).catch(() => {});
    const { logDailyActivity, calculateAndUpdateStreak } = require('../db/streaks');
    logDailyActivity(req.user.id)
      .then(() => calculateAndUpdateStreak(req.user.id))
      .catch(() => {});
  }

  try {
    const message = await insertMessage({
      guestId: guest_id,
      displayName: cleanedName,
      body: cleanedBody,
      sessionId: session_id,
      userId: req.user ? req.user.id : null
    });
    res.json(message);
  } catch (err) {
    console.error('[study_hall] insert message failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

router.post('/study-hall/session-save', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });

  const { duration_min, goal_text, notes } = req.body;
  if (typeof duration_min !== 'number' || duration_min < 0) {
    return res.status(400).json({ error: 'duration_min must be a non-negative number' });
  }

  const { appendSessionHistory } = require('../db/users');
  const entry = {
    timestamp: new Date().toISOString(),
    duration_min: Math.round(duration_min),
    goal_text: typeof goal_text === 'string' ? goal_text.slice(0, 500) : null,
    notes: typeof notes === 'string' ? notes.slice(0, 500) : null
  };
  try {
    const history = await appendSessionHistory(req.user.id, entry);
    res.json({ ok: true, session_history: history });
  } catch (err) {
    console.error('[study_hall] session-save failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

router.get('/study-hall/messages', async (req, res) => {
  try {
    const messages = await getRecentMessages(50);
    res.json({ messages });
  } catch (err) {
    console.error('[study_hall] get messages failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

router.get('/study-hall/messages/after/:sinceId', async (req, res) => {
  const sinceId = parseInt(req.params.sinceId, 10);
  if (isNaN(sinceId) || sinceId < 0) {
    const messages = await getRecentMessages(50);
    return res.json({ messages });
  }
  try {
    const messages = await getMessagesAfter(sinceId);
    res.json({ messages });
  } catch (err) {
    console.error('[study_hall] get messages after failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

// Admin-only: soft-delete a message
router.delete('/study-hall/messages/:id', async (req, res) => {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) return res.status(503).json({ error: 'Admin key not configured' });
  const provided = req.query.key || req.headers['x-admin-key'];
  if (provided !== adminKey) return res.status(401).json({ error: 'Unauthorized' });

  const messageId = parseInt(req.params.id, 10);
  if (isNaN(messageId)) return res.status(400).json({ error: 'invalid id' });

  try {
    await pool.query(
      `UPDATE study_hall_messages SET deleted_at = NOW(), moderation_status = 'removed' WHERE id = $1`,
      [messageId]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('[study_hall] delete message failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

// Public: report a message (no auth required — logs for future moderation tooling)
router.post('/study-hall/messages/:id/report', async (req, res) => {
  const messageId = parseInt(req.params.id, 10);
  if (isNaN(messageId)) return res.status(400).json({ error: 'invalid id' });

  try {
    await pool.query(
      `UPDATE study_hall_messages SET moderation_status = 'reported' WHERE id = $1 AND moderation_status = 'visible'`,
      [messageId]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('[study_hall] report message failed:', err);
    res.status(500).json({ error: 'storage failed' });
  }
});

module.exports = router;