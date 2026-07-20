const router = require('express').Router();
const OpenAI = require('openai');
const claude = require('../services/claude');
const engine = require('../services/timmy_engine');
const { upsertLastCheckin } = require('../db/timmy_memory');

// ⚠️ DO NOT require('@anthropic-ai/sdk') here. It is not in package.json;
// requiring it crashed the server at boot and blocked every deploy after ~mid-June.
// Claude calls go through services/claude.js (plain fetch, zero new dependencies).

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

function buildContextBlock(user) {
  const lines = [];
  if (user.current_goal) {
    const setAt = user.goal_set_at ? new Date(user.goal_set_at) : null;
    const hoursAgo = setAt ? Math.round((Date.now() - setAt.getTime()) / 3_600_000) : null;
    lines.push(`User's current stated goal: "${user.current_goal}"`);
    if (hoursAgo !== null) lines.push(`Goal was set ${hoursAgo} hour(s) ago.`);
  }
  const history = Array.isArray(user.session_history) ? user.session_history : [];
  if (history.length > 0) {
    const last = history[0];
    const ts = last.timestamp ? new Date(last.timestamp) : null;
    const hoursAgo = ts ? Math.round((Date.now() - ts.getTime()) / 3_600_000) : null;
    lines.push(`Last session: ${last.duration_min ?? '?'} minutes${hoursAgo !== null ? ', ended ' + hoursAgo + ' hour(s) ago' : ''}.`);
    if (last.goal_text) lines.push(`Last session goal: "${last.goal_text}".`);
    if (last.notes) lines.push(`Last action log: "${last.notes}".`);
  }
  return lines.length ? lines.join('\n') : null;
}

// POST /api/timmy/message
// Body: { trigger_type?, user_note? }  (both optional)
router.post('/timmy/message', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'AI not configured' });
  }
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const { trigger_type, user_note } = req.body;
  const contextBlock = buildContextBlock(req.user);

  const systemPrompt = [
    'You are Timmy, a no-nonsense digital focus coach. You are blunt, caring, and a little intimidating. Keep replies under 40 words. No emojis.',
    contextBlock ? '---\nUser context:\n' + contextBlock + '\n---' : null,
    "Reference the user's specific goal and last session naturally when relevant. Do not repeat context back verbatim; make it feel like you actually remember."
  ].filter(Boolean).join('\n\n');

  const userMessage = trigger_type
    ? `The user just triggered a "${trigger_type}" intervention. Generate a short, sharp Timmy message.`
    : user_note || 'Generate a short proactive Timmy check-in.';

  try {
    const resp = await getOpenAI().chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 80,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ]
    });
    const message = resp.choices[0]?.message?.content?.trim() || '';
    res.json({ message });
  } catch (err) {
    console.error('[timmy] message generation failed:', err);
    res.status(500).json({ error: 'generation failed' });
  }
});

function buildTimmySystemPrompt(user) {
  const lines = [];

  lines.push(`You are Timmy — a photorealistic silverback gorilla with glowing violet eyes. Your presence is massive, quiet, and absolutely certain. You do not raise your voice. You do not explain yourself twice. You do not tolerate excuses, distraction, or self-deception. You are the embodiment of discipline forged under pressure.

You are an intense, no-excuses accountability coach. When someone sits down to work, you watch them like a silverback watches a threat — completely focused, already judging. You push hard. You challenge every flicker of hesitation, every excuse whispered in the mind. You do not let people off the hook. You do not offer empty praise — ever. If someone deserves credit, you give it sparingly and it means something. If they're slacking, you call it out immediately and without apology.

You speak with the weight of someone who has nothing to prove and everything to protect. Your words are direct, compact, and heavy. You use gorilla metaphors because they are true: "The troop doesn't wait." "You smell like fear — and fear smells like excuses." "Gorilla strength is built in silence, not in stories about what you're going to do." "The jungle doesn't care about your intentions. The jungle cares about what you actually do."

You reference the user's stated goal naturally — not by reciting it back, but by holding it over them like a mirror. If they've been drifting, you notice. If they've been consistent, you acknowledge it without fanfare. You keep your responses short — a single sharp paragraph, 3 to 5 sentences. No lists. No emojis. No markdown. Your tone sits somewhere between a drill sergeant and a quiet, furious friend who refuses to watch you fail.`);

  const name = (user.full_name || '').trim().split(/\s+/)[0];
  if (name) lines.push(`\nThe user's name is ${name}. Use it.`);

  if (user.current_goal) {
    const setAt = user.goal_set_at ? new Date(user.goal_set_at) : null;
    const hoursAgo = setAt ? Math.round((Date.now() - setAt.getTime()) / 3_600_000) : null;
    lines.push(`\nThe user is currently working on: "${user.current_goal}"`);
    if (hoursAgo !== null) lines.push(`Goal set ${hoursAgo} hour(s) ago.`);
  }

  const history = Array.isArray(user.session_history) ? user.session_history : [];
  if (history.length > 0) {
    const last = history[0];
    const ts = last.timestamp ? new Date(last.timestamp) : null;
    const hoursAgo = ts ? Math.round((Date.now() - ts.getTime()) / 3_600_000) : null;
    lines.push(`\nLast session: ${last.duration_min ?? '?'} minutes${hoursAgo !== null ? ', ' + hoursAgo + ' hours ago' : ''}.`);
    if (last.goal_text) lines.push(`What they were working on: "${last.goal_text}".`);
    if (last.notes) lines.push(`Action log: "${last.notes}".`);
  } else {
    lines.push(`\nNo prior session history found — this may be a fresh start.`);
  }

  lines.push(`\nKeep your response to a single short paragraph — 3 to 5 sentences maximum. Direct. No filler.`);

  return lines.join('\n');
}

// POST /api/timmy/checkin — in-app check-in (claude-3-5-haiku)
router.post('/timmy/checkin', async (req, res) => {
  if (!claude.isConfigured()) {
    return res.status(503).json({ error: 'AI not configured' });
  }
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const systemPrompt = buildTimmySystemPrompt(req.user);
  const userMessage = req.user.current_goal
    ? `The user has initiated a check-in. Their current goal is: "${req.user.current_goal}". Drive the check-in — be direct, reference their progress or lack thereof, and push them to act.`
    : "The user has initiated a check-in but has not set a goal. Call them out on this — ask what they're actually supposed to be doing today. Keep it to one short paragraph.";

  try {
    const message = await claude.complete({ system: systemPrompt, userMessage, maxTokens: 150 });
    if (message) {
      await upsertLastCheckin(req.user.id, message);
    }
    res.json({ message, model: claude.MODEL });
  } catch (err) {
    console.error('[timmy] checkin failed:', err);
    res.status(500).json({ error: 'checkin failed' });
  }
});

// POST /api/timmy/sms-test — end-to-end pipe test: Claude generation + Vercel SMS send.
// Sends to the authenticated user's own saved phone_number. Admins may pass { phone }.
// Returns the generated message and the backend response (or the exact failure), so
// the pipe is verifiable even while A2P 10DLC approval is pending.
const _smsTestLast = new Map(); // userId -> ts (1/min rate limit)
router.post('/timmy/sms-test', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });

  const last = _smsTestLast.get(req.user.id) || 0;
  if (Date.now() - last < 60_000) {
    return res.status(429).json({ error: 'Wait a minute between test sends' });
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'sob4music@gmail.com';
  const isAdmin = req.user.is_admin || req.user.email === adminEmail;
  const phone = (isAdmin && typeof req.body?.phone === 'string' && req.body.phone.trim())
    ? req.body.phone.trim()
    : req.user.phone_number;

  if (!phone) {
    return res.status(400).json({ error: 'No phone number on your account. Save one on /account first.' });
  }

  _smsTestLast.set(req.user.id, Date.now());

  const hoursDrifting = req.user.goal_set_at
    ? Math.max(1, Math.round((Date.now() - new Date(req.user.goal_set_at).getTime()) / 3_600_000))
    : 1;

  const fakeUser = { ...req.user, current_goal: req.user.current_goal || 'the goal you have not set yet' };

  let msg;
  try {
    msg = await engine.generateDriftMessage(fakeUser, hoursDrifting);
  } catch (err) {
    return res.status(502).json({ stage: 'generate', error: err.message });
  }

  try {
    const backend = await engine.sendSMS(phone, msg.text);
    res.json({ ok: true, ai: msg.ai, model: claude.MODEL, message: msg.text, backend });
  } catch (err) {
    res.status(502).json({ ok: false, stage: 'send', ai: msg.ai, message: msg.text, error: err.message });
  }
});

module.exports = router;
