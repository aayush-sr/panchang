import type { ReactNode } from 'react';
import { formatDMS, formatHours, MASAS, type RootFindLog } from '../engine';
import { liveProgress, type Depth, type Snapshot } from '../state/derive';
import type { Script } from '../state/useObservatory';
import { illuminatedFraction, moonLitPath } from '../ui/geometry';
import { localShort, localTime, nm } from '../ui/text';
import type { DialHighlight } from './CelestialDial';

interface Props {
  s: Snapshot;
  depth: Depth;
  script: Script;
  onHighlight: (h: DialHighlight) => void;
}

function Bar({ value, tone = 'solar' }: { value: number; tone?: 'solar' | 'lunar' | 'violet' }) {
  const color = tone === 'solar' ? 'bg-solar' : tone === 'lunar' ? 'bg-lunar' : 'bg-violet-300';
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full ${color}`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

/** Duration compared with a 24h day: the bar overflows its marker when longer. */
function DurationBar({ hours }: { hours: number }) {
  const max = 28;
  return (
    <div className="relative mt-1 h-2 w-full rounded-full bg-white/10">
      <div className={`h-full rounded-full ${hours < 23.62 ? 'bg-amber-300' : 'bg-sky-300'}`} style={{ width: `${(hours / max) * 100}%` }} />
      <div className="absolute top-[-3px] h-[14px] w-px bg-lunar/70" style={{ left: `${(24 / max) * 100}%` }} title="24h" />
    </div>
  );
}

function RootLog({ logs }: { logs: RootFindLog[] }) {
  return (
    <div className="mt-2 space-y-0.5 font-mono text-[10.5px] text-lunar/55">
      {logs.map((l) => (
        <div key={l.target}>
          ⟲ {l.target}: {l.iterations.length} iter, ±{l.errorSec < 0.001 ? '<0.001' : l.errorSec.toFixed(3)} s
        </div>
      ))}
    </div>
  );
}

function Card(props: {
  title: string;
  sanskrit: string;
  highlight: DialHighlight;
  onHighlight: (h: DialHighlight) => void;
  value: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
  script: Script;
}) {
  return (
    <article
      onMouseEnter={() => props.onHighlight(props.highlight)}
      onMouseLeave={() => props.onHighlight(null)}
      onFocus={() => props.onHighlight(props.highlight)}
      onBlur={() => props.onHighlight(null)}
      tabIndex={0}
      className="rounded-xl border border-white/10 bg-indigo-night/70 p-4 outline-none transition-colors hover:border-saffron/40 focus-visible:border-saffron/70"
    >
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-saffron">{props.title}</h3>
        <span className={`text-xs text-lunar/40 ${props.script === 'deva' ? 'font-deva' : 'italic'}`}>{props.sanskrit}</span>
      </header>
      <div className={`mt-1.5 text-xl text-lunar ${props.script === 'deva' ? 'font-deva' : 'font-display'}`}>{props.value}</div>
      {props.sub && <div className="mt-0.5 text-sm text-lunar/60">{props.sub}</div>}
      {props.children}
    </article>
  );
}

function Times({ start, end, tz }: { start: number; end: number; tz: string }) {
  return (
    <div className="mt-2 flex justify-between font-mono text-[11px] text-lunar/55">
      <span>{localShort(start, tz)}</span>
      <span>→ {localShort(end, tz)}</span>
    </div>
  );
}

export function LimbPanel({ s, depth, script, onHighlight }: Props) {
  const tz = s.location.timeZone;
  const explorer = depth !== 'beginner';
  const scholar = depth === 'scholar';
  const t = s.tithi.value;
  const n = s.nakshatra.value;
  const y = s.yoga.value;
  const k = s.karana.value;
  const v = s.vara.value;
  const am = s.amanta.value;
  const pct = (s.tel.moonSpeedRatio - 1) * 100;
  const deva = script === 'deva';
  const tr = (iast: string, d: string) => (deva ? d : iast);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Card title="Tithi" sanskrit={tr('Tithi', 'तिथि')} highlight="tithi" onHighlight={onHighlight} script={script}
        value={<>{nm(t.pakshaName, script)} {nm(t.name, script)}</>}
        sub={depth === 'beginner' ? `Lunar day ${t.index} of 30` : `#${t.index} · ${t.pakshaTithi} of 15`}
      >
        {depth === 'beginner' ? (
          <p className="mt-2 text-sm leading-relaxed text-lunar/75">
            The Moon is <b className="text-solar">{s.L.elongation.toFixed(1)}°</b> ahead of the Sun. Every 12° of separation is one Tithi.
            This one lasts <b className="text-solar">{formatHours(t.durationHours)}</b>, not 24 hours: the Moon is moving {pct >= 0 ? 'faster' : 'slower'} than
            average on its oval orbit.
          </p>
        ) : (
          <>
            <div className="mt-2"><Bar value={liveProgress(s, 'tithi')} /></div>
            <Times start={t.startJd} end={t.endJd} tz={tz} />
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-lunar/70">
              <span>{formatHours(t.durationHours)}</span>
              <span className="text-lunar/40">24h marker │</span>
            </div>
            <DurationBar hours={t.durationHours} />
          </>
        )}
        {scholar && (
          <>
            <p className="mt-2 font-mono text-[11px] text-lunar/60">
              E = {formatDMS(s.L.elongation)} ∈ [{t.arcStartDeg}°, {t.arcEndDeg}°) · ⌊E/12°⌋+1 = {t.index}
            </p>
            <RootLog logs={s.tithi.trace.rootFinds} />
          </>
        )}
      </Card>

      <Card title="Nakshatra" sanskrit={tr('Nakṣatra', 'नक्षत्र')} highlight="nakshatra" onHighlight={onHighlight} script={script}
        value={nm(n.name, script)}
        sub={depth === 'beginner' ? `Star mansion ${n.index} of 27` : `#${n.index} · Pada ${n.pada} of 4`}
      >
        {depth === 'beginner' ? (
          <p className="mt-2 text-sm leading-relaxed text-lunar/75">
            The sky is cut into 27 equal slices of 13°20′, one for each day of the Moon's 27.3-day lap around the stars. Tonight the Moon sits in slice {n.index}.
          </p>
        ) : (
          <>
            <div className="mt-2"><Bar value={liveProgress(s, 'nakshatra')} tone="lunar" /></div>
            <Times start={n.startJd} end={n.endJd} tz={tz} />
            <p className="mt-1 font-mono text-[11px] text-lunar/60">{formatHours(n.durationHours)} for 13°20′</p>
          </>
        )}
        {scholar && (
          <>
            <p className="mt-2 font-mono text-[11px] text-lunar/60">
              λ☾,sid = {formatDMS(s.L.moonSidereal)} · Pada span 3°20′
            </p>
            <RootLog logs={s.nakshatra.trace.rootFinds} />
          </>
        )}
      </Card>

      <Card title="Yoga" sanskrit={tr('Yoga', 'योग')} highlight="yoga" onHighlight={onHighlight} script={script}
        value={nm(y.name, script)}
        sub={`#${y.index} of 27`}
      >
        {depth === 'beginner' ? (
          <p className="mt-2 text-sm leading-relaxed text-lunar/75">
            Add the Sun's and Moon's star positions. Every 13°20′ of that sum is one Yoga, so it runs at the Sun's and Moon's combined speed.
          </p>
        ) : (
          <>
            <div className="mt-2"><Bar value={liveProgress(s, 'yoga')} tone="violet" /></div>
            <Times start={y.startJd} end={y.endJd} tz={tz} />
          </>
        )}
        {scholar && (
          <p className="mt-2 font-mono text-[11px] text-lunar/60">
            λ☉,sid + λ☾,sid = {formatDMS((s.L.sunSidereal + s.L.moonSidereal) % 360)} · rate {(s.tel.moonSpeed + s.tel.sunSpeed).toFixed(3)}°/d
          </p>
        )}
      </Card>

      <Card title="Karana" sanskrit={tr('Karaṇa', 'करण')} highlight="karana" onHighlight={onHighlight} script={script}
        value={nm(k.name, script)}
        sub={`${k.number} of 60 · ${k.fixed ? 'fixed' : 'movable'}`}
      >
        {depth === 'beginner' ? (
          <p className="mt-2 text-sm leading-relaxed text-lunar/75">Half a Tithi: every 6° of Sun–Moon separation gets its own name.</p>
        ) : (
          <>
            <div className="mt-2"><Bar value={liveProgress(s, 'karana')} /></div>
            <Times start={k.startJd} end={k.endJd} tz={tz} />
          </>
        )}
        {scholar && <p className="mt-2 font-mono text-[11px] text-lunar/60">⌊E/6°⌋+1 = {k.number}{k.fixed ? '' : ` · (k−2) mod 7 = ${(k.number - 2) % 7}`}</p>}
      </Card>

      <Card title="Vara" sanskrit={tr('Vāra', 'वार')} highlight={null} onHighlight={onHighlight} script={script}
        value={nm(v.name, script)}
        sub={`ruled by ${nm(v.graha, script)}${deva ? '' : ` (${v.graha.en})`}`}
      >
        <p className="mt-2 text-sm leading-relaxed text-lunar/75">
          {depth === 'beginner'
            ? `This day began at sunrise (${localTime(v.day.sunrise, tz)}) in ${s.location.name}, not at midnight, and ends at the next sunrise.`
            : `☀ ${localTime(v.day.sunrise, tz)} → ☾ ${localTime(v.day.sunset, tz)} → ☀ ${localTime(v.day.nextSunrise, tz)}`}
        </p>
        {explorer && <p className="mt-1 font-mono text-[11px] text-lunar/60">day {v.day.lengthHours.toFixed(3)} h · daylight {formatHours(v.day.daylightHours)}</p>}
      </Card>

      <Card title="Masa" sanskrit={tr('Māsa', 'मास')} highlight="rashi" onHighlight={onHighlight} script={script}
        value={<>{am.isAdhika ? (deva ? 'अधिक ' : 'Adhika ') : ''}{nm(am.name, script)}</>}
        sub={explorer ? `Amanta · Purnimanta: ${s.purnimanta.isAdhika ? 'Adhika ' : ''}${nm(s.purnimanta.name, script)}` : 'Lunar month (New Moon to New Moon)'}
      >
        <div className="mt-2 flex items-center gap-3">
          <MoonDisk E={s.L.elongation} />
          <p className="text-sm leading-relaxed text-lunar/75">
            {(illuminatedFraction(s.L.elongation) * 100).toFixed(1)}% lit · {t.paksha === 'shukla' ? 'waxing' : 'waning'}
            {explorer && (
              <>
                <br />
                <span className="font-mono text-[11px] text-lunar/55">
                  {am.sankrantis.length} Sankranti{am.sankrantis.length === 1 ? '' : 's'} this lunation
                  {am.isKshaya && am.skippedMasa !== undefined ? ` · absorbs ${nm(MASAS[am.skippedMasa], script)}` : ''}
                </span>
              </>
            )}
          </p>
        </div>
        {scholar && (
          <p className="mt-2 font-mono text-[11px] text-lunar/55">
            NM {localShort(am.startJd, tz)} → NM {localShort(am.endJd, tz)} ({am.lengthDays.toFixed(3)} d)
          </p>
        )}
      </Card>
    </div>
  );
}

function MoonDisk({ E }: { E: number }) {
  // Seen from Earth the lit limb is to the right while waxing and to the left while waning.
  const flip = E > 180 ? 'scale(-1,1)' : '';
  return (
    <svg viewBox="-24 -24 48 48" className="h-12 w-12 shrink-0" aria-hidden>
      <circle r={22} fill="#1e1f38" stroke="#e8e6f0" strokeOpacity={0.35} />
      <path d={moonLitPath(E, 22)} fill="#ece9f6" transform={flip} />
    </svg>
  );
}
