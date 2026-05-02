import { useState } from 'react';
import { motion } from 'framer-motion';
import Timmy from '../components/Timmy';
import { useStore } from '../store';

const TRIGGERS = [
  'rageQueueing',
  'tooManyTabs',
  'reactiveComments',
  'doomScrolling',
  'adultContent',
  'impulseShopping',
  'gambling',
  'lateNightBrowsing',
  'custom',
  'overdueTask'
];

export default function DemoLab() {
  const triggerIntervention = useStore((s) => s.triggerIntervention);
  const interventions = useStore((s) => s.interventions);
  const [holdProgress, setHoldProgress] = useState(0);

  return (
    <div className="max-w-4xl space-y-6">
      <h2 className="text-xl">Demo Lab</h2>

      <div className="rounded-xl border border-border bg-card p-4 text-xs text-secondary">
        Demo mode means Timmy is not actually watching your computer yet. This screen lets you test how the app will feel.
      </div>

      <div className="flex flex-col items-center gap-6 rounded-xl border border-border bg-card p-8">
        <Timmy />
        <p className="text-center text-sm text-secondary">This is Timmy. Poke him with different triggers below.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm uppercase tracking-wider text-secondary">Trigger Timmy</h3>
        <div className="grid grid-cols-2 gap-2">
          {TRIGGERS.map((trigger) => (
            <button
              key={trigger}
              onClick={() => triggerIntervention(trigger)}
              className="rounded bg-border px-3 py-2 text-left text-sm text-secondary transition-colors hover:bg-border/80 hover:text-white"
            >
              {trigger}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm uppercase tracking-wider text-secondary">Override Demo</h3>
        <div className="relative h-3 overflow-hidden rounded-full bg-border">
          <motion.div animate={{ width: `${holdProgress}%` }} className="h-full rounded-full bg-primary" />
        </div>
        <button
          onMouseDown={() => {
            let p = 0;
            const iv = setInterval(() => {
              p += 2;
              setHoldProgress(p);
              if (p >= 100) clearInterval(iv);
            }, 100);
            setTimeout(() => clearInterval(iv), 5100);
          }}
          onMouseUp={() => setHoldProgress(0)}
          className="mt-3 rounded bg-border px-4 py-2 text-sm transition-colors hover:bg-border/80"
        >
          Hold to Override
        </button>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm uppercase tracking-wider text-secondary">Intervention History</h3>
        <div className="space-y-2">
          {interventions.map((i) => (
            <div key={i.id} className="flex justify-between text-sm">
              <span className="text-secondary">{i.trigger}</span>
              <span className="text-xs text-secondary/60">{new Date(i.timestamp).toLocaleTimeString()}</span>
            </div>
          ))}
          {interventions.length === 0 && <p className="text-sm text-secondary/40">No interventions yet.</p>}
        </div>
      </div>
    </div>
  );
}
