import { AYANAMSHA_SYSTEMS, formatDMS, NAKSHATRAS, RASHIS } from '../engine';
import type { FrameSwitch } from '../state/derive';
import type { Script } from '../state/useObservatory';
import { nm } from '../ui/text';

export function WhatChanged({ sw, script, onClose }: { sw: FrameSwitch; script: Script; onClose: () => void }) {
  const rows: { label: string; from: string; to: string; changed: boolean }[] = [
    { label: 'ΔAyanamsha', from: '', to: `${sw.deltaA >= 0 ? '+' : '−'}${formatDMS(Math.abs(sw.deltaA), 1)}`, changed: true },
    { label: 'Moon sidereal λ', from: formatDMS(sw.moonSidFrom, 1), to: formatDMS(sw.moonSidTo, 1), changed: true },
    { label: 'Nakshatra', from: nm(NAKSHATRAS[sw.nakFrom], script), to: nm(NAKSHATRAS[sw.nakTo], script), changed: sw.nakFrom !== sw.nakTo },
    { label: 'Sun Rashi', from: nm(RASHIS[sw.sunRashiFrom], script), to: nm(RASHIS[sw.sunRashiTo], script), changed: sw.sunRashiFrom !== sw.sunRashiTo },
    { label: 'Elongation E', from: `${sw.elongFrom.toFixed(6)}°`, to: `${sw.elongTo.toFixed(6)}°`, changed: false },
  ];

  return (
    <div className="w-full rounded-xl border border-violet-400/40 bg-obsidian/95 p-4 shadow-2xl shadow-violet-900/40 backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300">What changed?</p>
          <p className="mt-1 text-sm text-lunar">
            {AYANAMSHA_SYSTEMS[sw.from].name} → <span className="text-solar">{AYANAMSHA_SYSTEMS[sw.to].name}</span>
          </p>
        </div>
        <button onClick={onClose} className="text-lunar/50 hover:text-lunar" aria-label="Dismiss">
          ✕
        </button>
      </div>
      <table className="mt-3 w-full font-mono text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-white/5">
              <td className="py-1 pr-2 text-lunar/60">{r.label}</td>
              <td className="py-1 pr-2 text-right text-lunar/50">{r.from}</td>
              <td className={`py-1 text-right ${r.changed ? 'text-solar' : 'text-emerald-300'}`}>{r.to}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 rounded-md bg-emerald-400/10 px-3 py-2 text-xs leading-relaxed text-emerald-200">
        🎯 Tithi &amp; Karana locked: |ΔE| = {sw.elongError === 0 ? '0.000000000° (bit-exact)' : `${sw.elongError.toExponential(1)}°`}. The star frame rotated {formatDMS(Math.abs(sw.deltaA), 0)}, but E = λ☾ − λ☉
        subtracts the Ayanamsha out of existence. Clock-like limbs and star-map limbs were engineered to live in different
        coordinate systems.
      </p>
    </div>
  );
}
