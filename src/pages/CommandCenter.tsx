import { motion } from 'framer-motion';
import { Activity, Shield, Zap } from 'lucide-react';
import FocusTimer from '../components/FocusTimer';
import Timmy from '../components/Timmy';
import { useStore } from '../store';

const MESSAGES: Record<string, string[]> = {
  rageQueueing: ['Hey. Breathe.', 'Queue patience, my friend.', "The ranked queue isn't going anywhere."],
  tooManyTabs: ['Too many tabs. Close the noise.', "I'm watching the clutter.", 'Your workflow is leaking.'],
  doomScrolling: ["You're doomscrolling. You know it. I know it.", 'Put it down.', "This isn't a hobby."],
  impulseShopping: ['Your cart is getting spicy.', 'Cool it with the impulse buys.', 'Your bank account remembers everything.'],
  gambling: ['Not today.', 'Walk away. I mean it.', "The house always wins. You don't."],
  lateNightBrowsing: ["It's late. Your brain is tired.", 'Sleep mode activated.', "Go to bed. I'll be here in the morning."]
};

export default function CommandCenter() {
  const shieldActive = useStore((s) => s.shieldActive);
  const toggleShield = useStore((s) => s.toggleShield);
  const ruthlessMode = useStore((s) => s.ruthlessMode);
  const toggleRuthless = useStore((s) => s.toggleRuthless);
  const healthScore = useStore((s) => s.healthScore);
  const clutterScore = useStore((s) => s.clutterScore);
  const sturdyPoints = useStore((s) => s.sturdyPoints);
  const recentEvents = useStore((s) => s.recentEvents);
  const interventions = useStore((s) => s.interventions);
  const dismissIntervention = useStore((s) => s.dismissIntervention);
  const tasks = useStore((s) => s.tasks);
  const activeTaskId = useStore((s) => s.activeTaskId);
  const setActiveTask = useStore((s) => s.setActiveTask);

  const activeTask = tasks.find((t) => t.id === activeTaskId);
  const activeIntervention = interventions.find((i) => !i.dismissed);

  return (
    <div className="grid max-w-5xl grid-cols-3 gap-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="col-span-2 flex flex-col items-center gap-6 rounded-xl border border-border bg-card p-8"
      >
        <Timmy />
        <div className="flex items-center gap-4">
          <button
            onClick={toggleShield}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-all ${
              shieldActive ? 'border border-primary/40 bg-primary/20 text-primary' : 'bg-border text-secondary'
            }`}
          >
            <Shield size={16} /> Shield {shieldActive ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={toggleRuthless}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-all ${
              ruthlessMode ? 'border border-accent/40 bg-accent/20 text-accent' : 'bg-border text-secondary'
            }`}
          >
            <Zap size={16} /> Ruthless {ruthlessMode ? 'ON' : 'OFF'}
          </button>
        </div>
        {activeTask && (
          <p className="text-sm text-secondary">
            Working on: <span className="text-primary">{activeTask.title}</span>
          </p>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.1 } }} className="space-y-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-2 flex items-center gap-2">
            <Activity size={14} className="text-primary" />
            <span className="text-xs uppercase text-secondary">Health Score</span>
          </div>
          <div
            className="text-3xl"
            style={{ color: healthScore > 65 ? '#b8ff57' : healthScore > 35 ? '#ffbe57' : '#ff5757' }}
          >
            {Math.round(healthScore)}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
            <motion.div
              animate={{ width: `${healthScore}%` }}
              className="h-full rounded-full"
              style={{ background: healthScore > 65 ? '#b8ff57' : healthScore > 35 ? '#ffbe57' : '#ff5757' }}
            />
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <span className="text-xs uppercase text-secondary">Clutter Score</span>
          <div className="text-3xl text-accent">{Math.round(clutterScore)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <span className="text-xs uppercase text-secondary">Sturdy Points</span>
          <div className="text-3xl text-primary">{sturdyPoints}</div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.2 } }} className="col-span-3 rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm uppercase tracking-wider text-secondary">Active Task</h3>
        <div className="flex flex-wrap gap-2">
          {tasks.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTask(t.id === activeTaskId ? null : t.id)}
              className={`rounded px-3 py-1 text-sm transition-all ${t.id === activeTaskId ? 'bg-primary text-bg' : 'bg-border text-secondary hover:text-white'}`}
            >
              {t.title}
            </button>
          ))}
          {tasks.length === 0 && <span className="text-sm text-secondary">No tasks. Add some in the Task Board.</span>}
        </div>
      </motion.div>

      <FocusTimer />

      {activeIntervention && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="col-span-3 rounded-xl border border-accent/40 bg-accent/10 p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg text-accent">TIMMY INTERVENES</p>
              <p className="mt-1 text-sm text-secondary">
                {MESSAGES[activeIntervention.trigger]?.[0] || "Hey. Something's off. Time to pause."}
              </p>
              <p className="mt-1 text-xs text-secondary/60">Trigger: {activeIntervention.trigger}</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => dismissIntervention(activeIntervention.id)} className="rounded bg-primary px-4 py-2 text-sm text-bg hover:bg-primary/90">
                Recover
              </button>
              <button onClick={() => dismissIntervention(activeIntervention.id)} className="rounded bg-border px-4 py-2 text-sm hover:bg-border/80">
                Override
              </button>
            </div>
          </div>
        </motion.div>
      )}

      <div className="col-span-3 rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm uppercase tracking-wider text-secondary">Recent Events</h3>
        <div className="space-y-1">
          {recentEvents.map((ev, i) => (
            <p key={i} className="text-sm text-secondary/80">
              {ev}
            </p>
          ))}
          {recentEvents.length === 0 && <p className="text-sm text-secondary/40">Nothing yet.</p>}
        </div>
      </div>
    </div>
  );
}
