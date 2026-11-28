import { useMemo, useState } from 'react'
import {
  allAyanamshas,
  formatDMS,
  formatHours,
  formatLocal,
  getPreset,
  jdUT,
  monthIn,
  panchanga,
} from './engine'

/**
 * Phase 1 shell: a live readout proving the engine is wired up.
 * The Celestial Dial, telemetry strip and 👁 inspector arrive in Phases 2–3.
 */
export default function App() {
  const loc = getPreset('ujjain')
  const [jd] = useState(() => jdUT(new Date()))
  const data = useMemo(() => {
    const p = panchanga(jd, { ayanamsha: 'lahiri', location: loc })
    return { jd, p, masa: monthIn(jd, 'amanta'), ayan: allAyanamshas(jd) }
  }, [jd, loc])
  const { p } = data
  const tz = loc.timeZone

  const rows: [string, string, string][] = [
    ['Tithi', `${p.tithi.value.pakshaName.iast} ${p.tithi.value.name.iast}`, `${formatHours(p.tithi.value.durationHours)} · ends ${formatLocal(p.tithi.value.endJd, tz)}`],
    ['Nakshatra', `${p.nakshatra.value.name.iast} (Pada ${p.nakshatra.value.pada})`, `ends ${formatLocal(p.nakshatra.value.endJd, tz)}`],
    ['Yoga', p.yoga.value.name.iast, `ends ${formatLocal(p.yoga.value.endJd, tz)}`],
    ['Karana', p.karana.value.name.iast, `ends ${formatLocal(p.karana.value.endJd, tz)}`],
    ['Vara', p.vara.value.name.iast, `Suryodaya ${formatLocal(p.vara.value.day.sunrise, tz)}`],
    ['Masa', `${data.masa.isAdhika ? 'Adhika ' : ''}${data.masa.name.iast} (Amanta)`, ''],
  ]

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold text-solar">Surya-Chandra Observatory</h1>
      <p className="mt-2 text-sm text-lunar/70">
        Phase 1 engine readout · {loc.name} (Madhyarekha) · Lahiri
      </p>
      <table className="mt-8 w-full font-mono text-sm">
        <tbody>
          {rows.map(([k, v, d]) => (
            <tr key={k} className="border-b border-white/10">
              <td className="py-2 pr-4 text-saffron">{k}</td>
              <td className="py-2 pr-4">{v}</td>
              <td className="py-2 text-lunar/60">{d}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-6 rounded border border-saffron/30 bg-indigo-night p-4 text-sm leading-relaxed">
        {p.tithi.trace.genius?.body}
      </p>
      <h2 className="mt-8 text-lg text-solar">Ayanamsha registry</h2>
      <ul className="mt-2 font-mono text-sm">
        {data.ayan.map((a) => (
          <li key={a.id} className="flex justify-between border-b border-white/5 py-1">
            <span>{a.system.name}</span>
            <span>
              {a.dms} <span className="text-lunar/50">Δ {formatDMS(a.deltaFromLahiriDeg, 0)}</span>
            </span>
          </li>
        ))}
      </ul>
    </main>
  )
}
