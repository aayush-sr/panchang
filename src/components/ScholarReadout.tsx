import { AYANAMSHA_SYSTEMS, formatDMS, instant } from '../engine';
import type { Snapshot } from '../state/derive';

export function ScholarReadout({ s }: { s: Snapshot }) {
  const i = instant(s.jd);
  const rows: [string, string][] = [
    ['UTC', i.utc.replace('T', ' ').replace('Z', '')],
    ['JD (UT)', i.jdUT.toFixed(6)],
    ['JD (TT)', i.jdTT.toFixed(6)],
    [`A · ${AYANAMSHA_SYSTEMS[s.ayanamsha].name}`, formatDMS(s.L.ayanamshaDeg)],
    ['λ☉ tropical / sidereal', `${formatDMS(s.L.sunTropical)} / ${formatDMS(s.L.sunSidereal)}`],
    ['λ☾ tropical / sidereal', `${formatDMS(s.L.moonTropical)} / ${formatDMS(s.L.moonSidereal)}`],
    ['v☉ · v☾', `${s.tel.sunSpeed.toFixed(4)} · ${s.tel.moonSpeed.toFixed(4)} °/d`],
    ['dE/dt', `${s.tel.elongationRate.toFixed(4)} °/d`],
    ['Earth–Moon', `${Math.round(s.tel.moonDistanceKm).toLocaleString('en-US')} km`],
    ['Instantaneous Tithi', `${s.tel.instantaneousTithiHours.toFixed(3)} h (mean ${s.tel.meanTithiHours.toFixed(3)} h)`],
  ];
  return (
    <section className="rounded-xl border border-white/10 bg-obsidian/70 p-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-saffron">Siddhanta readout</h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-[11.5px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-lunar/50">{k}</dt>
            <dd className="text-right text-lunar/90">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
