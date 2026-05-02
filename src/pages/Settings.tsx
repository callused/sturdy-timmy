import { Eye, Shield, Wifi } from 'lucide-react';
import { useStore } from '../store';

export default function Settings() {
  const shieldActive = useStore((s) => s.shieldActive);
  const toggleShield = useStore((s) => s.toggleShield);
  const connectExtension = useStore((s) => s.connectExtension);
  const healthScore = useStore((s) => s.healthScore);

  return (
    <div className="max-w-2xl space-y-6">
      <h2 className="text-xl">Settings</h2>

      <div className="space-y-5 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield size={18} className="text-primary" />
            <div>
              <p className="text-sm">Shield Mode</p>
              <p className="text-xs text-secondary">Demo setting for Timmy's distraction shield</p>
            </div>
          </div>
          <button onClick={toggleShield} className={`relative h-6 w-12 rounded-full transition-colors ${shieldActive ? 'bg-primary' : 'bg-border'}`}>
            <div className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${shieldActive ? 'left-7' : 'left-1'}`} />
          </button>
        </div>

        <PrivacyRow title="Keystroke Logging" description="Hardcoded OFF — privacy first" />
        <PrivacyRow title="Content Capture" description="OFF — this demo does not read page content" />
      </div>

      <div className="space-y-5 rounded-xl border border-border bg-card p-5">
        <h3 className="text-sm uppercase tracking-wider text-secondary">Browser Awareness</h3>
        <p className="text-xs text-secondary">
          Current status: demo/simulated. Real Chrome tab awareness needs a future bridge between the extension and the app.
        </p>
        <div className="flex items-center gap-2">
          <Wifi size={14} className="text-secondary" />
          <span className="text-xs text-secondary">
            Extension status: <span className="text-secondary">Demo only</span>
          </span>
        </div>
        <button onClick={connectExtension} className="rounded bg-border px-4 py-2 text-sm transition-colors hover:bg-border/80">
          Test Simulated Connection
        </button>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-3 text-sm uppercase tracking-wider text-secondary">Awareness Sliders</h3>
        <div className="space-y-4">
          <AwarenessSlider label="Tab Sensitivity" value={healthScore > 50 ? 50 : Math.round(healthScore)} />
          <AwarenessSlider label="Keystroke Sensitivity" value={0} />
          <AwarenessSlider label="Tab Switch Frequency" value={35} />
        </div>
      </div>
    </div>
  );
}

function PrivacyRow({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Eye size={18} className="text-secondary" />
        <div>
          <p className="text-sm">{title}</p>
          <p className="text-xs text-secondary">{description}</p>
        </div>
      </div>
      <span className="rounded bg-border px-2 py-1 text-xs text-secondary">OFF</span>
    </div>
  );
}

function AwarenessSlider({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-secondary">{label}</span>
        <span className="text-primary">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-primary/60" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
