// services/jarvis-skills.test.js — run: node services/jarvis-skills.test.js
// Proves the skills read and write REAL state and never invent a number.

const { createSkills, memoryPreamble } = require('./jarvis-skills');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  → ' + JSON.stringify(extra) : '')); }
};

function harness(seed) {
  const store = Object.assign({ goals: {}, streaks: {}, events: [], users: {}, waitlist: [], presence: {} }, seed);
  const ui = [];
  return {
    store, ui,
    ctx: {
      userId: 'u1', userName: 'Philippe',
      read: (k) => store[k],
      write: (k, v) => { store[k] = v; },
      ui: (command, payload) => ui.push({ command, payload })
    }
  };
}

(async () => {
  console.log('\nJARVIS SKILLS\n');

  // 1 — honest emptiness
  console.log('1: reports emptiness instead of inventing');
  {
    const h = harness();
    const s = createSkills(h.ctx);
    const focus = await s.run('get_focus_status', {});
    ok('no goal → goal_today is null', focus.goal_today === null, focus);
    ok('no goal → says so', /No goal set/.test(focus.note || ''), focus);
    ok('zero sessions is zero, not blank', focus.sessions_today === 0, focus);

    const traffic = await s.run('get_traffic_stats', {});
    ok('no events → total 0', traffic.total_events === 0, traffic);
    ok('no events → admits nothing to report', /Nothing to report/.test(traffic.note || ''), traffic);
  }

  // 2 — writes persist and read back
  console.log('\n2: writes are real and round-trip');
  {
    const h = harness();
    const s = createSkills(h.ctx);
    await s.run('set_daily_goal', { goal: 'Finish the mixdown', minutes: 90 });
    ok('goal landed in the store', h.store.goals.u1.goal === 'Finish the mixdown', h.store.goals);

    const focus = await s.run('get_focus_status', {});
    ok('goal reads back', focus.goal_today === 'Finish the mixdown', focus);
    ok('target minutes read back', focus.target_minutes === 90, focus);
  }

  // 3 — actions actually queue UI commands
  console.log('\n3: actions drive the real UI');
  {
    const h = harness();
    const s = createSkills(h.ctx);
    await s.run('start_focus_session', { minutes: 45, label: 'mixdown' });
    ok('timer command queued', h.ui[0] && h.ui[0].command === 'start_timer', h.ui);
    ok('minutes passed through', h.ui[0].payload.minutes === 45, h.ui);
    ok('session logged for stats', (h.store.sessions_log.u1 || []).length === 1, h.store.sessions_log);

    await s.run('start_focus_session', { minutes: 9999 });
    ok('absurd length clamped to 180', h.ui[1].payload.minutes === 180, h.ui[1]);

    await s.run('open_screen', { screen: 'protocols' });
    ok('navigate command queued', h.ui[2].command === 'navigate', h.ui[2]);
  }

  // 4 — counts match the data exactly
  console.log('\n4: numbers come from the data, not the model');
  {
    const now = Date.now();
    const h = harness({
      events: [
        { type: 'page_view', at: new Date(now - 3600e3).toISOString() },
        { type: 'page_view', at: new Date(now - 7200e3).toISOString() },
        { type: 'focus_start', at: new Date(now - 7200e3).toISOString() },
        { type: 'page_view', at: new Date(now - 40 * 86400e3).toISOString() }   // outside window
      ],
      users: { a: {}, b: {}, c: {} },
      waitlist: [1, 2, 3, 4, 5],
      presence: { s1: new Date(now - 5000).toISOString(), s2: new Date(now - 9e6).toISOString() }
    });
    const s = createSkills(h.ctx);

    const t = await s.run('get_traffic_stats', { days: 7 });
    ok('window excludes the 40-day-old event', t.total_events === 3, t);
    ok('page_view counted exactly', t.by_type.page_view === 2, t);

    const g = await s.run('get_growth_stats', {});
    ok('user count exact', g.registered_users === 3, g);
    ok('waitlist count exact', g.waitlist_size === 5, g);
    ok('only fresh presence counts as active', g.active_now === 1, g);
  }

  // 5 — memory survives and reaches the prompt
  console.log('\n5: memory persists into the system prompt');
  {
    const h = harness();
    const s = createSkills(h.ctx);
    await s.run('remember_fact', { fact: 'Ships Shorts daily; SturdyBuddy is the main product.' });
    await s.run('save_note', { lane: 'marketing', title: 'Hook', body: 'The timer that fights back.' });

    const notes = await s.run('list_notes', { lane: 'marketing' });
    ok('note recalled', notes.count === 1 && notes.notes[0].title === 'Hook', notes);

    const empty = await s.run('list_notes', { lane: 'tutoring' });
    ok('empty lane says empty', empty.count === 0 && /Nothing saved/.test(empty.note), empty);

    const pre = memoryPreamble(h.ctx);
    ok('fact reaches the prompt', /Ships Shorts daily/.test(pre), pre);
    ok('empty memory adds nothing', memoryPreamble(harness().ctx) === '');
  }

  // 6 — unknown tools fail loudly
  console.log('\n6: unknown tools fail loudly');
  {
    const s = createSkills(harness().ctx);
    const r = await s.run('delete_everything', {});
    ok('unknown tool returns an error', !!r.error, r);
  }

  console.log('\n' + '─'.repeat(52));
  console.log(fail === 0
    ? `ALL ${pass} SKILL ASSERTIONS PASSED — tools act on real state.`
    : `${fail} FAILED / ${pass} passed`);
  console.log('─'.repeat(52) + '\n');
  process.exit(fail ? 1 : 0);
})();
