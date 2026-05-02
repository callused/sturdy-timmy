import { motion } from 'framer-motion';
import { Flame, Target, Trophy, Zap } from 'lucide-react';
import { useStore } from '../store';

export default function Stats() {
  const sturdyPoints = useStore((s) => s.sturdyPoints);
  const focusBlocks = useStore((s) => s.focusBlocks);
  const interventions = useStore((s) => s.interventions);
  const tasks = useStore((s) => s.tasks);

  const totalBlocks = focusBlocks.length;
  const completedBlocks = focusBlocks.filter((b) => b.completed).length;
  const completionRate = totalBlocks ? Math.round((completedBlocks / totalBlocks) * 100) : 0;
  const totalInterventions = interventions.length;
  const dismissedInterventions = interventions.filter((i) => i.dismissed).length;
  const recoveryRate = totalInterventions ? Math.round((dismissedInterventions / totalInterventions) * 100) : 0;

  const statCards = [
    { icon: Trophy, label: 'Sturdy Points', value: sturdyPoints, color: '#b8ff57' },
    { icon: Target, label: 'Completion Rate', value: `${completionRate}%`, color: '#57ffb8' },
    { icon: Flame, label: 'Total Blocks', value: totalBlocks, color: '#ffbe57' },
    { icon: Zap, label: 'Recovery Rate', value: `${recoveryRate}%`, color: '#ff8b57' }
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <h2 className="text-xl">Stats</h2>

      <div className="grid grid-cols-2 gap-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0, transition: { delay: i * 0.1 } }}
            className="rounded-xl border border-border bg-card p-5"
          >
            <card.icon size={18} style={{ color: card.color }} />
            <p className="mt-2 text-xs uppercase tracking-wider text-secondary">{card.label}</p>
            <p className="mt-1 text-3xl" style={{ color: card.color }}>
              {card.value}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm uppercase tracking-wider text-secondary">Focus Block History</h3>
        <div className="space-y-2">
          {focusBlocks.slice(-10).reverse().map((b) => {
            const task = tasks.find((t) => t.id === b.taskId);
            return (
              <div key={b.id} className="flex items-center justify-between text-sm">
                <span className="text-secondary">{task?.title || 'Unknown task'}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-secondary">{b.duration}m</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${b.completed ? 'bg-primary/20 text-primary' : 'bg-accent/20 text-accent'}`}>
                    {b.completed ? `+${b.points} SP` : 'Abandoned'}
                  </span>
                </div>
              </div>
            );
          })}
          {focusBlocks.length === 0 && <p className="text-sm text-secondary/40">No focus blocks yet.</p>}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm uppercase tracking-wider text-secondary">Interventions</h3>
        <div className="space-y-2">
          {interventions.slice(-10).reverse().map((i) => (
            <div key={i.id} className="flex items-center justify-between text-sm">
              <span className="text-secondary">{i.trigger}</span>
              <div className="flex items-center gap-2">
                {i.ruthlessness && <span className="text-xs text-accent">RUTHLESS</span>}
                <span className="text-xs text-secondary/60">{new Date(i.timestamp).toLocaleTimeString()}</span>
              </div>
            </div>
          ))}
          {interventions.length === 0 && <p className="text-sm text-secondary/40">No interventions yet.</p>}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm uppercase tracking-wider text-secondary">Points Breakdown</h3>
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-secondary">Completed focus blocks</span>
            <span className="text-primary">{completedBlocks * 10} SP</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-secondary">Ruthless kills</span>
            <span className="text-primary">{interventions.filter((i) => i.ruthlessness).length * 15} SP</span>
          </div>
          <div className="h-px bg-border" />
          <div className="flex justify-between text-sm">
            <span className="text-white">Total</span>
            <span className="font-bold text-primary">{sturdyPoints} SP</span>
          </div>
        </div>
      </div>
    </div>
  );
}
