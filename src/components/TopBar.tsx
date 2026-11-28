import { AYANAMSHA_IDS, AYANAMSHA_SYSTEMS, LOCATION_PRESETS, type AyanamshaId } from '../engine';
import type { Depth } from '../state/derive';
import type { Observatory } from '../state/useObservatory';

const DEPTHS: { id: Depth; label: string; sub: string }[] = [
  { id: 'beginner', label: 'First Light', sub: 'Beginner' },
  { id: 'explorer', label: 'Observatory', sub: 'Explorer' },
  { id: 'scholar', label: 'Siddhanta', sub: 'Scholar' },
];

export function TopBar({ o }: { o: Observatory }) {
  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 border-b border-white/10 bg-obsidian/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="mr-auto">
          <h1 className="font-display text-2xl leading-none tracking-wide text-solar">
            Surya<span className="text-lunar/60">·</span>Chandra
          </h1>
          <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-lunar/50">Panchanga Observatory</p>
        </div>

        <div role="radiogroup" aria-label="Depth mode" className="flex rounded-full border border-white/10 bg-indigo-night p-1">
          {DEPTHS.map((d) => (
            <button
              key={d.id}
              role="radio"
              aria-checked={o.depth === d.id}
              onClick={() => o.setDepth(d.id)}
              className={`rounded-full px-3 py-1.5 text-left leading-tight transition-colors ${
                o.depth === d.id ? 'bg-saffron text-obsidian' : 'text-lunar/70 hover:text-lunar'
              }`}
            >
              <span className="block text-sm font-medium">{d.label}</span>
              <span className="block text-[10px] uppercase tracking-wider opacity-70">{d.sub}</span>
            </button>
          ))}
        </div>

        <label className="flex flex-col text-[10px] uppercase tracking-wider text-lunar/50">
          Ayanamsha
          <select
            value={o.ayanamsha}
            onChange={(e) => o.setAyanamsha(e.target.value as AyanamshaId)}
            className="mt-1 rounded-md border border-white/10 bg-indigo-night px-2 py-1.5 text-sm normal-case tracking-normal text-lunar"
          >
            {AYANAMSHA_IDS.map((id) => (
              <option key={id} value={id}>
                {AYANAMSHA_SYSTEMS[id].name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col text-[10px] uppercase tracking-wider text-lunar/50">
          Observer
          <select
            value={o.location.id}
            onChange={(e) => o.setLocation(e.target.value)}
            className="mt-1 rounded-md border border-white/10 bg-indigo-night px-2 py-1.5 text-sm normal-case tracking-normal text-lunar"
          >
            {LOCATION_PRESETS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
                {l.id === 'ujjain' ? ' (Madhyarekha)' : ''}
              </option>
            ))}
          </select>
        </label>

        <button
          onClick={() => o.setScript(o.script === 'iast' ? 'deva' : 'iast')}
          className="rounded-md border border-white/10 bg-indigo-night px-3 py-2 text-sm text-lunar hover:border-saffron/60"
          aria-label="Toggle Devanagari"
          title="Toggle IAST / Devanagari labels"
        >
          {o.script === 'iast' ? 'देवनागरी' : 'IAST'}
        </button>
      </div>
    </header>
  );
}
