// services/jarvis-skills.js
// The four lanes Timmy can actually act in: discipline · analytics · tutoring · marketing.
//
// Every tool reads or writes REAL state through the injected `ctx`. Nothing is
// stubbed and nothing returns a made-up number — if the data isn't there the tool
// says so and Timmy is instructed to admit it rather than invent one.
//
// `ctx` is the seam that lets the same skills run on the local JSON store today
// and on PostgreSQL in production tomorrow, with no rewrite:
//   ctx.userId, ctx.userName
//   ctx.read(key)            -> any            (goals, streaks, events, users...)
//   ctx.write(key, value)    -> void
//   ctx.ui(command, payload) -> queue a UI action for the client to perform

const SCHEMAS = [
  {
    name: 'get_focus_status',
    description: 'Read the real current discipline state: streak, today\'s goal, sessions and focused minutes today. Call this before commenting on how the user is doing.',
    input_schema: { type: 'object', properties: {}, required: [] }
  },
  {
    name: 'set_daily_goal',
    description: 'Set or replace the user\'s goal for today. Use when they state an intention like "today I need to finish the mixdown".',
    input_schema: {
      type: 'object',
      properties: {
        goal: { type: 'string', description: 'The one thing that matters today, in the user\'s own words.' },
        minutes: { type: 'number', description: 'Optional target of focused minutes.' }
      },
      required: ['goal']
    }
  },
  {
    name: 'start_focus_session',
    description: 'Actually start the focus timer on screen. Use when the user agrees to begin, or asks you to start a session.',
    input_schema: {
      type: 'object',
      properties: {
        minutes: { type: 'number', description: 'Session length in minutes. Default 25.' },
        label:   { type: 'string', description: 'What this session is for.' }
      },
      required: []
    }
  },
  {
    name: 'get_traffic_stats',
    description: 'Real product analytics: event counts by type over a recent window. Use for any question about traffic, usage, or what people did on the site.',
    input_schema: {
      type: 'object',
      properties: { days: { type: 'number', description: 'Lookback window in days. Default 7.' } },
      required: []
    }
  },
  {
    name: 'get_growth_stats',
    description: 'Real growth numbers: registered users, waitlist size, active sessions. Use for questions about signups, growth, or audience size.',
    input_schema: { type: 'object', properties: {}, required: [] }
  },
  {
    name: 'save_note',
    description: 'Persist something worth remembering: a study note, an explanation the user wants kept, a marketing hook, a decision. Survives restarts.',
    input_schema: {
      type: 'object',
      properties: {
        lane: { type: 'string', enum: ['tutoring', 'marketing', 'discipline', 'general'] },
        title: { type: 'string' },
        body:  { type: 'string' }
      },
      required: ['lane', 'title', 'body']
    }
  },
  {
    name: 'list_notes',
    description: 'Recall previously saved notes, optionally filtered by lane. Call this when the user references something from before.',
    input_schema: {
      type: 'object',
      properties: {
        lane:  { type: 'string', enum: ['tutoring', 'marketing', 'discipline', 'general'] },
        limit: { type: 'number' }
      },
      required: []
    }
  },
  {
    name: 'remember_fact',
    description: 'Store a durable fact about the user — their projects, deadlines, preferences, what they are working toward. Use freely; this is how you stop asking the same question twice.',
    input_schema: {
      type: 'object',
      properties: { fact: { type: 'string' } },
      required: ['fact']
    }
  },
  {
    name: 'open_screen',
    description: 'Navigate the app to a screen for the user. Use instead of reading a URL out loud.',
    input_schema: {
      type: 'object',
      properties: {
        screen: {
          type: 'string',
          enum: ['app', 'protocols', 'boundaries', 'accountability', 'action-log', 'mind-map', 'account', 'download']
        }
      },
      required: ['screen']
    }
  }
];

function todayKey(d) { return new Date(d || Date.now()).toISOString().slice(0, 10); }

function createSkills(ctx) {
  const uid = ctx.userId || 'local';

  const handlers = {
    get_focus_status() {
      const streaks  = ctx.read('streaks')  || {};
      const goals    = ctx.read('goals')    || {};
      const sessions = ctx.read('sessions_log') || {};
      const s = streaks[uid] || {};
      const g = goals[uid];
      const today = (sessions[uid] || []).filter((x) => todayKey(x.at) === todayKey());
      const minutes = today.reduce((a, b) => a + (b.minutes || 0), 0);

      return {
        streak_days: s.current || 0,
        longest_streak: s.longest || 0,
        goal_today: g ? (g.goal || g) : null,
        target_minutes: g && g.minutes ? g.minutes : null,
        sessions_today: today.length,
        focused_minutes_today: minutes,
        note: g ? undefined : 'No goal set for today.'
      };
    },

    set_daily_goal({ goal, minutes }) {
      const goals = ctx.read('goals') || {};
      goals[uid] = { goal, minutes: minutes || null, setAt: new Date().toISOString() };
      ctx.write('goals', goals);
      return { ok: true, goal, minutes: minutes || null };
    },

    start_focus_session({ minutes, label }) {
      const m = Math.max(1, Math.min(180, minutes || 25));
      ctx.ui('start_timer', { minutes: m, label: label || null });
      const log = ctx.read('sessions_log') || {};
      (log[uid] = log[uid] || []).push({ at: new Date().toISOString(), minutes: m, label: label || null, started: true });
      ctx.write('sessions_log', log);
      return { ok: true, started_minutes: m, label: label || null };
    },

    get_traffic_stats({ days }) {
      const window = Math.max(1, Math.min(90, days || 7));
      const since = Date.now() - window * 86400000;
      const events = (ctx.read('events') || []).filter((e) => new Date(e.at || e.ts || 0).getTime() >= since);
      if (!events.length) {
        return { window_days: window, total_events: 0, note: 'No analytics events recorded in this window. Nothing to report yet.' };
      }
      const byType = {};
      events.forEach((e) => { const t = e.type || e.name || 'unknown'; byType[t] = (byType[t] || 0) + 1; });
      const top = Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 8);
      return { window_days: window, total_events: events.length, by_type: Object.fromEntries(top) };
    },

    get_growth_stats() {
      const users = ctx.read('users') || {};
      const waitlist = ctx.read('waitlist') || [];
      const presence = ctx.read('presence') || {};
      const live = Object.values(presence).filter((t) => Date.now() - new Date(t).getTime() < 120000).length;
      return {
        registered_users: Object.keys(users).length,
        waitlist_size: waitlist.length,
        active_now: live,
        note: Object.keys(users).length === 0 ? 'Local store — these are dev numbers, not production.' : undefined
      };
    },

    save_note({ lane, title, body }) {
      const notes = ctx.read('jarvis_notes') || {};
      const list = notes[uid] = notes[uid] || [];
      const note = { id: 'n' + Date.now().toString(36), lane, title, body, at: new Date().toISOString() };
      list.push(note);
      if (list.length > 500) list.splice(0, list.length - 500);
      ctx.write('jarvis_notes', notes);
      return { ok: true, id: note.id, lane, title };
    },

    list_notes({ lane, limit }) {
      const notes = (ctx.read('jarvis_notes') || {})[uid] || [];
      const filtered = lane ? notes.filter((n) => n.lane === lane) : notes;
      const out = filtered.slice(-(limit || 10)).reverse();
      return out.length
        ? { count: out.length, notes: out.map((n) => ({ lane: n.lane, title: n.title, body: n.body.slice(0, 400), at: n.at })) }
        : { count: 0, note: 'Nothing saved yet' + (lane ? ' in ' + lane : '') + '.' };
    },

    remember_fact({ fact }) {
      const mem = ctx.read('jarvis_memory') || {};
      const list = mem[uid] = mem[uid] || [];
      list.push({ fact, at: new Date().toISOString() });
      if (list.length > 200) list.splice(0, list.length - 200);
      ctx.write('jarvis_memory', mem);
      return { ok: true, remembered: fact };
    },

    open_screen({ screen }) {
      ctx.ui('navigate', { screen });
      return { ok: true, opened: screen };
    }
  };

  return {
    schemas: SCHEMAS,
    async run(name, input) {
      const fn = handlers[name];
      if (!fn) return { error: 'unknown tool: ' + name };
      return fn(input || {});
    }
  };
}

/** Long-term memory injected as a preamble so Timmy stops re-asking. */
function memoryPreamble(ctx) {
  const uid = ctx.userId || 'local';
  const facts = ((ctx.read('jarvis_memory') || {})[uid] || []).slice(-25).map((f) => '- ' + f.fact);
  if (!facts.length) return '';
  return '\n\nWHAT YOU ALREADY KNOW ABOUT HIM (do not ask again):\n' + facts.join('\n');
}

module.exports = { createSkills, memoryPreamble, SCHEMAS };
