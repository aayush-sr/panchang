import { buildTelemetry, visibleEvents, type Depth, type FrameSwitch, type Snapshot, type TelemetryEvent } from '../state/derive';

const TONE: Record<TelemetryEvent['tone'], string> = {
  solar: 'border-saffron/40 text-solar',
  lunar: 'border-slate-300/30 text-lunar',
  genius: 'border-violet-400/50 text-violet-200',
  alert: 'border-amber-300/60 text-amber-100',
};

export function TelemetryStrip({ s, depth, sw }: { s: Snapshot; depth: Depth; sw?: FrameSwitch }) {
  const events = visibleEvents(buildTelemetry(s, sw), depth);
  return (
    <section aria-label="Genius Telemetry" aria-live="polite" className="border-b border-white/5 bg-indigo-night/60">
      <div className="mx-auto flex max-w-[1400px] items-center gap-3 overflow-x-auto px-4 py-2 [scrollbar-width:thin]">
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.2em] text-saffron">Genius Telemetry</span>
        {events.map((e) => (
          <span key={e.id} className={`shrink-0 rounded-full border bg-obsidian/60 px-3 py-1 font-mono text-xs whitespace-nowrap ${TONE[e.tone]}`}>
            {e.text}
          </span>
        ))}
      </div>
    </section>
  );
}
