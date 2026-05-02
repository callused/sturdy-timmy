import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Coffee, Play, Square } from 'lucide-react';
import { useStore } from '../store';

export default function FocusTimer() {
  const focusBlock = useStore((s) => s.focusBlock);
  const timerSeconds = useStore((s) => s.timerSeconds);
  const tickTimer = useStore((s) => s.tickTimer);
  const stopFocusBlock = useStore((s) => s.stopFocusBlock);
  const timmyState = useStore((s) => s.timmyState);
  const tasks = useStore((s) => s.tasks);
  const activeTaskId = useStore((s) => s.activeTaskId);
  const startFocusBlock = useStore((s) => s.startFocusBlock);

  useEffect(() => {
    if (!focusBlock || timerSeconds <= 0) return;
    const iv = setInterval(tickTimer, 1000);
    return () => clearInterval(iv);
  }, [focusBlock, timerSeconds, tickTimer]);

  if (!focusBlock) {
    if (!activeTaskId) return null;
    const task = tasks.find((t) => t.id === activeTaskId);
    if (!task) return null;

    return (
      <div className="col-span-3 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">Focus Block Ready</p>
            <p className="text-white">{task.title}</p>
            <p className="mt-1 text-xs text-secondary">{task.workBlock} minutes</p>
          </div>
          <button
            onClick={() => startFocusBlock(task.id, task.workBlock)}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-bg hover:bg-primary/90"
          >
            <Play size={16} /> Start
          </button>
        </div>
      </div>
    );
  }

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const total = focusBlock.duration * 60;
  const progress = ((total - timerSeconds) / total) * 100;
  const task = tasks.find((t) => t.id === focusBlock.taskId);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="col-span-3 rounded-xl border border-primary/30 bg-card p-6"
    >
      <div className="flex items-center gap-8">
        <div className="relative h-28 w-28 flex-shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#1e1e28" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#b8ff57"
              strokeWidth="8"
              strokeDasharray={`${2 * Math.PI * 42}`}
              strokeDashoffset={`${2 * Math.PI * 42 * (1 - progress / 100)}`}
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 0 8px #b8ff5750)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-primary">
              {mins}:{secs.toString().padStart(2, '0')}
            </span>
          </div>
        </div>

        <div className="flex-1">
          <p className="mb-1 text-sm text-secondary">Focus Block Active</p>
          <p className="text-lg text-white">{task?.title || 'Unknown task'}</p>
          <p className="mt-1 text-xs text-secondary">
            {Math.round(progress)}% complete — {timmyState} state
          </p>
        </div>

        <div className="flex gap-2">
          <button onClick={() => stopFocusBlock(false)} className="rounded-lg bg-border p-3 hover:bg-accent/20" title="Abandon">
            <Square size={18} className="text-accent" />
          </button>
          <button onClick={() => stopFocusBlock(true)} className="rounded-lg bg-border p-3 hover:bg-primary/20" title="Complete early">
            <Coffee size={18} className="text-secondary" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
