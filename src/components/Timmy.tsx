import { motion } from 'framer-motion';
import { TimmyState, useStore } from '../store';

const stateConfig: Record<TimmyState, { color: string; label: string; anim: any }> = {
  Idle: { color: '#8b8ba3', label: 'Idle', anim: { y: [0, -4, 0], transition: { duration: 3, repeat: Infinity } } },
  Focused: { color: '#b8ff57', label: 'Focused', anim: { scale: [1, 1.05, 1], transition: { duration: 2, repeat: Infinity } } },
  Suspicious: { color: '#ffbe57', label: 'Suspicious', anim: { rotate: [-5, 5, -5], transition: { duration: 0.5, repeat: Infinity } } },
  Agitated: { color: '#ff8b57', label: 'Agitated', anim: { scale: [1, 1.1, 1], transition: { duration: 0.3, repeat: Infinity } } },
  Intervention: { color: '#ff5757', label: 'Intervening', anim: { x: [-8, 8, -8], transition: { duration: 0.2, repeat: Infinity } } },
  Proud: { color: '#57ffb8', label: 'Proud', anim: { y: [0, -20, 0], transition: { duration: 0.5, repeat: 3 } } }
};

export default function Timmy() {
  const timmyState = useStore((s) => s.timmyState);
  const cfg = stateConfig[timmyState];

  return (
    <div className="flex flex-col items-center gap-3">
      <motion.div
        animate={cfg.anim}
        className="select-none text-8xl"
        style={{ filter: `drop-shadow(0 0 20px ${cfg.color}80)` }}
      >
        🦍
      </motion.div>
      <div
        className="rounded-full px-3 py-1 text-xs uppercase tracking-wider"
        style={{ background: `${cfg.color}20`, color: cfg.color, border: `1px solid ${cfg.color}40` }}
      >
        {cfg.label}
      </div>
    </div>
  );
}
