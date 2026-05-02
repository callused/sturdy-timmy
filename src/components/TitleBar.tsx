import { Minus, Square, X } from 'lucide-react';

const isElectron = !!(window as any).electronAPI;

export default function TitleBar() {
  if (!isElectron) return <div className="h-8 border-b border-border bg-card" />;

  const api = (window as any).electronAPI;

  return (
    <div
      className="flex h-8 items-center justify-between border-b border-border bg-card px-3"
      style={{ WebkitAppRegion: 'drag' } as any}
    >
      <span className="text-xs uppercase tracking-widest text-secondary">STURDY</span>
      <div className="flex gap-1" style={{ WebkitAppRegion: 'no-drag' } as any}>
        <button onClick={api.minimize} className="rounded p-1 hover:bg-border">
          <Minus size={14} />
        </button>
        <button onClick={api.maximize} className="rounded p-1 hover:bg-border">
          <Square size={12} />
        </button>
        <button onClick={api.close} className="rounded p-1 hover:bg-accent">
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
