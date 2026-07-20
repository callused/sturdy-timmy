// Owns: /api/trigger, /api/intervention/:id/recover|override, /api/stats, /api/mood endpoints.
// Does NOT own: database connection, waitlist, analytics, settings, or SEO routes.
const router = require('express').Router();
const db = require('../db/interventions');

// ─── MESSAGE POOL ──────────────────────────────────────────
const MESSAGE_POOL = {
  rage_queue: {
    default: [
      { copy: "Hey... queue dodge your crashout.", sub: "You lost. It happens. But queueing from tilt is how one loss becomes five. Close the client. Come back tomorrow." },
      { copy: "One more game won't fix it.", sub: "You're not looking for a win. You're looking for revenge. And revenge queue is where LP goes to die." },
      { copy: "Step away from the client.", sub: "Your MMR doesn't care about your emotions. But your sleep schedule does. Walk away." }
    ],
    repeat: [
      { copy: "Again? You already beat this one today.", sub: "I know you can do it twice. You proved it earlier — prove it again." },
      { copy: "Third queue dodge today. You're getting good at this.", sub: "Seriously though. This is the pattern breaking. Keep going." },
      { copy: "You keep reaching for the queue button.", sub: "That's muscle memory, not a decision. Decisions happen when you pause. Like right now." }
    ],
    late_night: [
      { copy: "Ranked at 2 AM? Come on.", sub: "Nothing good happens in solo queue after midnight. You know this. Bed." },
      { copy: "It's late. The lobbies are toxic and you're tilted.", sub: "This is how you lose 5 in a row and hate yourself in the morning. Don't." },
      { copy: "Late-night rage queue is self-harm with extra steps.", sub: "Close the client. Open YouTube. Watch someone else lose instead." }
    ],
    post_override: [
      { copy: "Last time you overrode me, how'd that go?", sub: "Exactly. You already know the answer. Trust yourself this time." },
      { copy: "You pushed through last time. Did it help?", sub: "The answer's on your match history. Don't repeat the experiment." },
      { copy: "Remember what happened last time? I do.", sub: "I'm not judging. I'm just... saying. Maybe this time, listen." }
    ],
    streak: [
      { copy: "Look at you — no rage queues in days.", sub: "You're basically reformed. Don't throw this away for one bad game." },
      { copy: "Your streak is beautiful. Protect it.", sub: "Every time you walk away, future-you sends thanks. Keep going." },
      { copy: "You've been so strong. One more.", sub: "The old you would have queued already. This version is better." }
    ]
  },
  reactive_comment: {
    default: [
      { copy: "Don't post from the wound.", sub: "That reply feels good for 3 seconds and costs you for weeks. You're better than a screenshot on someone's timeline." },
      { copy: "That comment can wait.", sub: "If it's still worth saying tomorrow, say it then. Right now you're typing from emotion, not conviction." },
      { copy: "Put the keyboard down.", sub: "No one ever looked back at an angry reply and thought 'I'm glad I sent that.' Save yourself the regret." }
    ],
    repeat: [
      { copy: "Two angry replies in one sitting?", sub: "That's not a conversation, that's a meltdown. Close the app. You're done for today." },
      { copy: "You're going back for more.", sub: "The thread isn't getting better. You're not changing their mind. You're just feeding the algorithm your anger." },
      { copy: "Multiple reactive comments today.", sub: "Whatever triggered this — the solution isn't in the replies. Step away." }
    ],
    late_night: [
      { copy: "Writing something angry at 2 AM?", sub: "Draft it. Read it tomorrow. You'll delete it. Guaranteed." },
      { copy: "Late-night replies hit different.", sub: "And not in a good way. Your judgment is impaired by exhaustion. Sleep on it." },
      { copy: "Nothing productive gets typed at this hour.", sub: "The takes can wait until morning when you have perspective. And coffee." }
    ],
    post_override: [
      { copy: "Last time you pushed through one of these...", sub: "Did it make anything better? Did anyone change their mind? Right. Thought so." },
      { copy: "You overrode me last time. Still happy with that comment?", sub: "Most people aren't. That's why I'm here again." },
      { copy: "Heard this one before. 'I'll just post this one.'", sub: "You said that last time too. And the time before. Just saying." }
    ],
    streak: [
      { copy: "Haven't rage-posted in days.", sub: "Your timeline thanks you. Your future self thanks you. Timmy thanks you." },
      { copy: "You've been so composed lately.", sub: "Don't let one thread undo all that growth. You're bigger than this." },
      { copy: "Remember when you used to fire back instantly?", sub: "That was the old you. This version thinks first. I like this version." }
    ]
  },
  late_night: {
    default: [
      { copy: "Lonely is not a command.", sub: "Nothing good happens after 2 AM on the internet. The loneliness is real, but this won't fix it. Put the phone down." },
      { copy: "Your bed misses you.", sub: "Screens lie to your brain about tiredness. You're more exhausted than you feel. Trust the clock, not the glow." },
      { copy: "The internet doesn't need you right now.", sub: "Whatever you're looking for at this hour — it's not in the feed. Try a pillow." }
    ],
    repeat: [
      { copy: "You already caught yourself once tonight.", sub: "Twice means you need sleep, not willpower. Close everything. Now." },
      { copy: "Again? Tonight is not your night for screens.", sub: "The fact that you keep reaching for the phone is your body saying 'I can't sleep.' Try something that actually helps." },
      { copy: "Second time Timmy's popped up tonight.", sub: "Take the hint. This isn't rest. This is avoidance with a glowing rectangle." }
    ],
    late_night: [
      { copy: "It's 2 AM. Nothing good happens on the internet at 2 AM.", sub: "You know I'm right. Whatever you're about to browse — it'll still be there at 9 AM when you can handle it." },
      { copy: "The blue light is literally lying to your brain.", sub: "It's telling you you're not tired. You are. Please sleep." },
      { copy: "Another hour won't make tomorrow easier.", sub: "It'll make it harder. Every minute here is borrowed from morning-you." }
    ],
    post_override: [
      { copy: "Last time you stayed up, how'd the next morning feel?", sub: "I'm guessing 'terrible.' Let's not run that experiment again." },
      { copy: "You pushed through me last night. Was it worth it?", sub: "The bags under your eyes suggest no. Try listening this time." },
      { copy: "Same situation, same time, same you ignoring sleep.", sub: "New option: actually go to bed. Revolutionary concept, I know." }
    ],
    streak: [
      { copy: "Your sleep streak is impressive.", sub: "Don't break it for blue light. Future-you is counting on tonight." },
      { copy: "You've been going to bed on time for days.", sub: "That's not small. That's a lifestyle change. Keep it going." },
      { copy: "Timmy's proud of your sleep habits.", sub: "Early-to-bed you is a better version. Don't let late-night you make the call." }
    ]
  },
  doomscroll: {
    default: [
      { copy: "The scroll is not rest.", sub: "You told yourself 'just 5 minutes' twenty minutes ago. Your brain deserves actual downtime, not simulated it." },
      { copy: "You're not relaxing. You're numbing.", sub: "There's a difference. One charges you, the other drains you while pretending not to." },
      { copy: "What are you even looking for?", sub: "If you can't answer that in one sentence, you're scrolling to avoid something. That something is still there when you stop." }
    ],
    repeat: [
      { copy: "You just did this. The feed hasn't changed.", sub: "But you have. Every scroll costs attention you won't get back. Close it." },
      { copy: "Back again? The algorithm is thrilled.", sub: "You're not. Your dopamine receptors are running on fumes. Give them a break." },
      { copy: "Multiple doomscrolls today.", sub: "At this point it's not a habit — it's a coping mechanism. And it's a bad one." }
    ],
    late_night: [
      { copy: "Doomscrolling at this hour?", sub: "Your brain is begging for sleep, not content. The feed will be there tomorrow with the same bad news." },
      { copy: "Late-night scroll is the worst scroll.", sub: "You'll see things that make you anxious, and you won't be able to process them because you're exhausted. Lose-lose." },
      { copy: "The doomscroll-insomnia cycle is real.", sub: "And you're in it right now. Put the phone face-down. Breathe. Sleep." }
    ],
    post_override: [
      { copy: "Last time you scrolled through me, you said you wished you hadn't.", sub: "I believed you then. I believe you now. Put it down." },
      { copy: "You overrode this last time. How'd you feel after?", sub: "Worse, probably. The scroll never delivers what it promises." },
      { copy: "Remember: you always regret the scroll.", sub: "Not once in human history has someone thought 'that 45 minutes of doomscrolling really turned my day around.'" }
    ],
    streak: [
      { copy: "Days without mindless scrolling.", sub: "Your attention span is literally healing. Don't undo it for one bad moment." },
      { copy: "You've been so present lately.", sub: "That's what happens when you stop feeding the algorithm. Your life gets louder. That's a good thing." },
      { copy: "Your screen time is way down.", sub: "And somehow, everything important still happened. Almost like the feed wasn't as essential as it pretended to be." }
    ]
  },
  impulse_shop: {
    default: [
      { copy: "Cart check. Want or feeling?", sub: "If you still want it in 48 hours, buy it then. Right now this is the dopamine talking, not you." },
      { copy: "What would morning-you think of this cart?", sub: "Morning-you would close the tab. Be morning-you right now." },
      { copy: "That's not a purchase, it's a feeling.", sub: "You're not buying a thing. You're buying a 3-second hit of 'I made a choice.' It'll fade before the package arrives." }
    ],
    repeat: [
      { copy: "Another cart? You're not shopping.", sub: "You're self-soothing with checkout buttons. There's a difference, and your bank account knows it." },
      { copy: "Two shopping sprees in one session.", sub: "That's not retail therapy. That's retail panic. Close the browser." },
      { copy: "Back at the cart again.", sub: "Ask yourself: is anything in your life different now versus 20 minutes ago? No? Then the shopping isn't solving anything." }
    ],
    late_night: [
      { copy: "Late-night shopping is tomorrow-you's problem.", sub: "And tomorrow-you is tired of this. Close the tab. The sale will still exist at noon." },
      { copy: "Nothing good gets bought at 2 AM.", sub: "Except regret. Regret is on sale 24/7." },
      { copy: "Your judgment and your credit card should both be asleep right now.", sub: "Morning-you can decide if that thing is worth it. Tonight-you can't be trusted." }
    ],
    post_override: [
      { copy: "That thing you bought last time you overrode me...", sub: "Have you even opened it? Used it? Right. That's what I thought." },
      { copy: "You pushed through last time. Happy with the purchase?", sub: "Most override-purchases end up in a drawer. Or a return label. Save yourself the hassle." },
      { copy: "Last impulse buy still bringing you joy?", sub: "Marie Kondo says probably not. Timmy agrees." }
    ],
    streak: [
      { copy: "Your wallet has been thriving.", sub: "No impulse buys in days. That's real money you've saved. Don't stop now." },
      { copy: "Look at this restraint.", sub: "Past-you would have one-clicked already. Present-you is a financial genius in comparison." },
      { copy: "Every time you don't impulse buy, an angel gets its wings.", sub: "Okay not really. But your savings account definitely gets its wings." }
    ]
  },
  gambling: {
    default: [
      { copy: "Do not chase.", sub: "The house always wins, and right now you're the house's favorite customer. Walk away. The money is already gone." },
      { copy: "Stop. Count what's left.", sub: "The money you haven't bet yet is the only money that matters. Protect it." },
      { copy: "This is the moment that defines it.", sub: "Every gambling story has a moment where someone walks away or doesn't. This is yours." }
    ],
    repeat: [
      { copy: "Second time today. The math hasn't changed.", sub: "The house still wins. Your odds didn't improve because you took a break. Walk away for real this time." },
      { copy: "You keep coming back to the table.", sub: "That's not strategy. That's compulsion wearing a strategy mask. Recognize it." },
      { copy: "Multiple gambling triggers today.", sub: "This is escalating. The healthy part of your brain brought you to Sturdy. Listen to that part." }
    ],
    late_night: [
      { copy: "Gambling at this hour is desperation math.", sub: "The odds don't improve at 2 AM. Your decision-making gets worse. Close it." },
      { copy: "Late-night bets are the most regretted.", sub: "You're tired, emotional, and the house knows exactly how to exploit that. Don't let them." },
      { copy: "Nothing you win tonight will be worth what you risk.", sub: "Exhaustion makes the bets bigger and the judgment worse. Bed is the only winning move." }
    ],
    post_override: [
      { copy: "Last time you pushed through, the house won.", sub: "The house always wins. That's not pessimism — that's mathematics. Listen this time." },
      { copy: "You overrode me. How much did it cost?", sub: "I don't need to know the number. Your face when you think about it tells me enough." },
      { copy: "Remember the last time you said 'just one more bet'?", sub: "It wasn't one more bet. It never is. That's how it works." }
    ],
    streak: [
      { copy: "Days clean from the tables.", sub: "That's real money you've saved. Real mornings without regret. You're winning by not playing." },
      { copy: "Your streak is worth more than any jackpot.", sub: "Because this one is guaranteed. Every day you don't gamble, you win." },
      { copy: "The old you would have already placed a bet.", sub: "This version walks away. I like this version a lot more." }
    ]
  },
  custom: {
    default: [
      { copy: "Timmy sees you.", sub: "You set this trigger because you know yourself. Trust past-you. Step back." },
      { copy: "You made this trigger for a reason.", sub: "Right now, in this moment, remember why. That reason hasn't changed." },
      { copy: "Past-you left a note: don't do this.", sub: "That's essentially what this custom trigger is. A note from a version of you with more clarity." }
    ],
    repeat: [
      { copy: "You keep coming back to this one.", sub: "Whatever it is — it can wait. The urge will pass. It always does." },
      { copy: "This trigger keeps firing today.", sub: "That means the pattern is strong right now. But so are you. You literally built a system to catch yourself." },
      { copy: "Again? The pattern is persistent.", sub: "But so is Timmy. And so is the part of you that set this up." }
    ],
    late_night: [
      { copy: "Late-night you set this trigger for a reason.", sub: "Listen to the version of you who had the clarity to set this up. That version was smarter than 2-AM-you." },
      { copy: "Whatever this is about — it's worse at night.", sub: "Everything feels bigger and more urgent at 2 AM. It isn't. Sleep on it." },
      { copy: "The urge is lying about how urgent it is.", sub: "It'll still be here tomorrow. But tomorrow-you will be better equipped to handle it." }
    ],
    post_override: [
      { copy: "You overrode this last time. How'd that feel?", sub: "I'm guessing not great, since you're back here again. Try listening this time." },
      { copy: "Last time you pushed through this trigger...", sub: "Did it make things better? If the answer isn't an enthusiastic yes — walk away." },
      { copy: "We've been here before.", sub: "Same trigger, same choice. Different outcome this time? That's up to you." }
    ],
    streak: [
      { copy: "You've been keeping your promise to yourself.", sub: "That matters more than you think. Don't break the chain." },
      { copy: "Your streak with this trigger is impressive.", sub: "Every time you walk away, the urge gets a little weaker. Keep starving it." },
      { copy: "Look at how far you've come.", sub: "The you who set this trigger would be proud. Stay the course." }
    ]
  }
};

function selectMessage(triggerType, context) {
  const messages = MESSAGE_POOL[triggerType] || MESSAGE_POOL.custom;
  let candidates;
  let contextUsed = 'default';

  if (context.streak >= 5 && messages.streak) {
    candidates = messages.streak;
    contextUsed = 'streak';
  } else if (context.lastOutcomeForType === 'overridden' && messages.post_override) {
    candidates = messages.post_override;
    contextUsed = 'post_override';
  } else if (context.triggerCountToday > 1 && messages.repeat) {
    candidates = messages.repeat;
    contextUsed = 'repeat';
  } else if (context.isLateNight && messages.late_night) {
    candidates = messages.late_night;
    contextUsed = 'late_night';
  } else {
    candidates = messages.default;
    contextUsed = 'default';
  }

  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  return {
    copy: picked.copy,
    sub: picked.sub,
    context_used: contextUsed,
    trigger_count_today: context.triggerCountToday,
    streak: context.streak,
    is_late_night: context.isLateNight
  };
}

function computeMood(recentInterventions) {
  const hour = new Date().getUTCHours();
  const isLateNight = hour >= 23 || hour < 5;

  if (!recentInterventions || recentInterventions.length === 0) {
    return { mood: 'idle', label: 'Timmy is here for you', emoji: '😊', detail: 'No interventions yet. Try a trigger to get started.' };
  }

  const last5 = recentInterventions.slice(0, 5);
  const recoveries = last5.filter(i => i.outcome === 'recovered').length;
  const overrides = last5.filter(i => i.outcome === 'overridden').length;

  let streak = 0;
  for (const row of recentInterventions) {
    if (row.outcome === 'recovered') streak++;
    else break;
  }

  if (streak >= 7) return { mood: 'proud', label: `${streak} in a row! Timmy is beaming.`, emoji: '🌟', detail: `You're basically a monk. ${streak} consecutive recoveries.` };
  if (streak >= 5) return { mood: 'proud', label: `${streak}-streak! Timmy is so proud.`, emoji: '💪', detail: 'Consistent strength. Keep going.' };
  if (overrides >= 3) return { mood: 'worried', label: 'Timmy is really worried about you.', emoji: '😟', detail: 'Lots of overrides lately. Timmy wants you to be okay.' };
  if (isLateNight) return { mood: 'tired', label: "It's late. Timmy is sleepy but watching.", emoji: '😴', detail: 'Even Timmy needs rest. And so do you.' };
  if (overrides >= 2) return { mood: 'worried', label: 'A few overrides recently. Timmy is concerned.', emoji: '😰', detail: "Not judging — just watching. You've got this." };
  if (streak >= 3) return { mood: 'proud', label: `${streak} in a row. Nice.`, emoji: '😊', detail: 'Small streak, big momentum. Keep it going.' };
  if (recoveries >= 3) return { mood: 'proud', label: 'Great choices recently. Timmy approves.', emoji: '💚', detail: 'Your recent track record is solid.' };

  return { mood: 'idle', label: 'Timmy is watching over you.', emoji: '🛡️', detail: 'Calm and ready. Timmy has your back.' };
}

// POST /api/trigger
router.post('/trigger', async (req, res) => {
  try {
    const { session_id, trigger_type, trigger_label } = req.body;
    if (!session_id || !trigger_type || !trigger_label) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const intervention = await db.createIntervention(session_id, trigger_type, trigger_label);
    const raw = await db.getTriggerContext(session_id, trigger_type);

    let streak = 0;
    for (const row of raw.recentOutcomes) {
      if (row.outcome === 'recovered') streak++;
      else break;
    }
    const hour = new Date().getUTCHours();
    const context = {
      triggerCountToday: raw.todayCount,
      lastOutcomeForType: raw.lastOutcome,
      streak,
      isLateNight: hour >= 23 || hour < 5,
      overridesToday: raw.overridesToday
    };

    res.json({ ...intervention, message: selectMessage(trigger_type, context) });
  } catch (err) {
    console.error('Trigger error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// POST /api/intervention/:id/recover
router.post('/intervention/:id/recover', async (req, res) => {
  try {
    const row = await db.resolveIntervention(req.params.id, 'recovered');
    if (!row) return res.status(404).json({ error: 'Intervention not found or already resolved' });
    res.json(row);
  } catch (err) {
    console.error('Recover error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// POST /api/intervention/:id/override
router.post('/intervention/:id/override', async (req, res) => {
  try {
    const row = await db.resolveIntervention(req.params.id, 'overridden');
    if (!row) return res.status(404).json({ error: 'Intervention not found or already resolved' });
    res.json(row);
  } catch (err) {
    console.error('Override error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// GET /api/stats/:session_id
router.get('/stats/:session_id', async (req, res) => {
  try {
    const data = await db.getSessionStats(req.params.session_id);
    let streak = 0;
    for (const row of data.recentOutcomes) {
      if (row.outcome === 'recovered') streak++;
      else break;
    }
    res.json({
      total: data.total,
      recovered: data.recovered,
      overridden: data.overridden,
      streak,
      by_type: data.byType,
      history: data.history
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// GET /api/mood/:session_id
router.get('/mood/:session_id', async (req, res) => {
  try {
    const rows = await db.getRecentInterventions(req.params.session_id, 10);
    res.json(computeMood(rows));
  } catch (err) {
    console.error('Mood error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
