/**
 * Pure derivation layer between the engine and the UI: one Snapshot per frame, with
 * interval caches so expensive sunrise / month searches only rerun when time leaves them.
 */
import {
  amantaMonth,
  ayanamshaDeg,
  AYANAMSHA_SYSTEMS,
  formatDMS,
  formatHours,
  karana,
  longitudes,
  MEAN,
  monthIn,
  nakshatra,
  NAKSHATRA_SPAN,
  NAKSHATRAS,
  orbitalTelemetry,
  RASHIS,
  tithi,
  vara,
  yoga,
  type AyanamshaId,
  type CalculationTrace,
  type GeoLocation,
  type Karana,
  type Limb,
  type Longitudes,
  type LunarMonth,
  type Nakshatra,
  type OrbitalTelemetry,
  type SchemeMonth,
  type Tithi,
  type Traced,
  type Vara,
} from '../engine';

export type Depth = 'beginner' | 'explorer' | 'scholar';
export const DEPTH_RANK: Record<Depth, number> = { beginner: 0, explorer: 1, scholar: 2 };

export interface Snapshot {
  jd: number;
  ayanamsha: AyanamshaId;
  location: GeoLocation;
  L: Longitudes;
  tel: OrbitalTelemetry;
  tithi: Traced<Tithi>;
  nakshatra: Traced<Nakshatra>;
  yoga: Traced<Limb>;
  karana: Traced<Karana>;
  vara: Traced<Vara>;
  amanta: Traced<LunarMonth>;
  purnimanta: SchemeMonth;
  amantaLabel: SchemeMonth;
}

/** Caches results that are valid over a known [start, end) interval of time. */
export class SnapshotCache {
  private varaCache?: { key: string; v: Traced<Vara> };
  private monthCache?: { key: string; v: Traced<LunarMonth> };
  private limbCache = new Map<string, { start: number; end: number; v: Traced<unknown> }>();

  private limb<T extends Limb>(name: string, ay: AyanamshaId, jd: number, fn: () => Traced<T>): Traced<T> {
    const key = `${name}|${ay}`;
    const c = this.limbCache.get(key);
    if (c && jd >= c.start && jd < c.end) return c.v as Traced<T>;
    const v = fn();
    this.limbCache.set(key, { start: v.value.startJd, end: v.value.endJd, v });
    return v;
  }

  compute(jd: number, ay: AyanamshaId, location: GeoLocation): Snapshot {
    const L = longitudes(jd, ay);
    const tel = orbitalTelemetry(jd);

    const vk = location.id;
    let v = this.varaCache?.key === vk ? this.varaCache.v : undefined;
    if (!v || jd < v.value.day.sunrise || jd >= v.value.day.nextSunrise) {
      v = vara(jd, location);
      this.varaCache = { key: vk, v };
    }

    let m = this.monthCache?.key === ay ? this.monthCache.v : undefined;
    if (!m || jd < m.value.startJd || jd >= m.value.endJd) {
      m = amantaMonth(jd, ay);
      this.monthCache = { key: ay, v: m };
    }

    return {
      jd,
      ayanamsha: ay,
      location,
      L,
      tel,
      // Limb boundaries are cached per interval; the live angle comes from L every frame.
      tithi: this.limb('tithi', ay, jd, () => tithi(jd, ay)),
      nakshatra: this.limb('nakshatra', ay, jd, () => nakshatra(jd, ay)),
      yoga: this.limb('yoga', ay, jd, () => yoga(jd, ay)),
      karana: this.limb('karana', ay, jd, () => karana(jd, ay)),
      vara: v,
      amanta: m,
      amantaLabel: monthIn(jd, 'amanta', ay, m.value),
      purnimanta: monthIn(jd, 'purnimanta', ay, m.value),
    };
  }
}

/** Live progress through a limb's arc, from the current angle rather than the cached one. */
export function liveProgress(s: Snapshot, which: 'tithi' | 'nakshatra' | 'yoga' | 'karana'): number {
  const lim = s[which].value;
  const angle =
    which === 'tithi' || which === 'karana'
      ? s.L.elongation
      : which === 'nakshatra'
        ? s.L.moonSidereal
        : (s.L.sunSidereal + s.L.moonSidereal) % 360;
  const span = lim.arcEndDeg - lim.arcStartDeg;
  let d = angle - lim.arcStartDeg;
  if (d < -180) d += 360;
  return Math.min(1, Math.max(0, d / span));
}

// ---------------------------------------------------------------------------------------------
// Frame switch: what changes and what doesn't when the Ayanamsha changes
// ---------------------------------------------------------------------------------------------

export interface FrameSwitch {
  at: number;
  from: AyanamshaId;
  to: AyanamshaId;
  deltaA: number;
  moonSidFrom: number;
  moonSidTo: number;
  nakFrom: number;
  nakTo: number;
  sunRashiFrom: number;
  sunRashiTo: number;
  elongFrom: number;
  elongTo: number;
  /** |ΔE| — the invariant; zero to floating-point precision. */
  elongError: number;
  /** Real-world wall clock time of the switch (ms), for badge expiry. */
  wallMs: number;
}

export function compareFrames(jd: number, from: AyanamshaId, to: AyanamshaId, wallMs = 0): FrameSwitch {
  const a = longitudes(jd, from);
  const b = longitudes(jd, to);
  let dE = Math.abs(a.elongation - b.elongation);
  if (dE > 180) dE = 360 - dE;
  return {
    at: jd,
    from,
    to,
    deltaA: b.ayanamshaDeg - a.ayanamshaDeg,
    moonSidFrom: a.moonSidereal,
    moonSidTo: b.moonSidereal,
    nakFrom: Math.floor(a.moonSidereal / NAKSHATRA_SPAN),
    nakTo: Math.floor(b.moonSidereal / NAKSHATRA_SPAN),
    sunRashiFrom: Math.floor(a.sunSidereal / 30),
    sunRashiTo: Math.floor(b.sunSidereal / 30),
    elongFrom: a.elongation,
    elongTo: b.elongation,
    elongError: dE,
    wallMs,
  };
}

// ---------------------------------------------------------------------------------------------
// Genius Telemetry events
// ---------------------------------------------------------------------------------------------

export interface TelemetryEvent {
  id: string;
  tone: 'solar' | 'lunar' | 'genius' | 'alert';
  text: string;
  /** Lowest depth mode at which this event shows. */
  minDepth: Depth;
}

const fmtKm = (km: number) => `${Math.round(km).toLocaleString('en-US')} km`;

function fromTrace(trace: CalculationTrace): TelemetryEvent[] {
  return trace.anomalies.map((a) => ({
    id: `${trace.kind}-${a.kind}`,
    tone: a.kind.includes('adhika') || a.kind.includes('kshaya') ? 'genius' : a.kind.includes('apogee') || a.kind.includes('stretched') ? 'lunar' : 'alert',
    text: a.message,
    minDepth: 'beginner',
  }));
}

export function buildTelemetry(s: Snapshot, sw?: FrameSwitch): TelemetryEvent[] {
  const ev: TelemetryEvent[] = [];
  if (sw) {
    const shifted = sw.nakFrom !== sw.nakTo;
    ev.push({
      id: 'invariance',
      tone: 'genius',
      text: `🎯 Geometric Invariance: switched Ayanamsha by ${formatDMS(Math.abs(sw.deltaA), 0)} — ${shifted ? `Nakshatra moved ${NAKSHATRAS[sw.nakFrom].iast} → ${NAKSHATRAS[sw.nakTo].iast}` : `Moon's sidereal λ moved ${formatDMS(Math.abs(sw.deltaA), 0)}`}, but Tithi stayed locked: ΔE = ${sw.elongError.toFixed(6)}°`,
      minDepth: 'beginner',
    });
  }
  ev.push(...fromTrace(s.tithi.trace), ...fromTrace(s.amanta.trace));

  const t = s.tithi.value;
  const pct = (s.tel.moonSpeedRatio - 1) * 100;
  ev.push({
    id: 'kepler-live',
    tone: pct >= 0 ? 'alert' : 'lunar',
    text: `Moon ${s.tel.moonSpeed.toFixed(3)}°/day (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% vs mean) at ${fmtKm(s.tel.moonDistanceKm)} → this Tithi runs ${formatHours(t.durationHours)} vs ${formatHours(s.tel.meanTithiHours)} mean`,
    minDepth: 'explorer',
  });
  ev.push({
    id: 'elongation-rate',
    tone: 'genius',
    text: `dE/dt = ${s.tel.moonSpeed.toFixed(4)} − ${s.tel.sunSpeed.toFixed(4)} = ${s.tel.elongationRate.toFixed(4)}°/day · instantaneous Tithi ${formatHours(s.tel.instantaneousTithiHours)}`,
    minDepth: 'scholar',
  });
  ev.push({
    id: 'drift',
    tone: 'solar',
    text: `Luni-solar drift: 12 × ${MEAN.synodicMonth.toFixed(4)} d = ${(12 * MEAN.synodicMonth).toFixed(2)} d vs ${MEAN.siderealYear.toFixed(2)} d sidereal year → ${(MEAN.siderealYear - 12 * MEAN.synodicMonth).toFixed(2)} d/yr, patched only when a lunation sees 0 Sankrantis`,
    minDepth: 'explorer',
  });
  ev.push({
    id: 'ayanamsha',
    tone: 'solar',
    text: `${AYANAMSHA_SYSTEMS[s.ayanamsha].name}: ${formatDMS(s.L.ayanamshaDeg)} — the equinox has slid ${(s.L.ayanamshaDeg / NAKSHATRA_SPAN).toFixed(3)} Nakshatras along the stars; Sun at sidereal ${formatDMS(s.L.sunSidereal, 0)} in ${RASHIS[Math.floor(s.L.sunSidereal / 30)].iast}`,
    minDepth: 'scholar',
  });
  return ev;
}

export const visibleEvents = (ev: TelemetryEvent[], depth: Depth) =>
  ev.filter((e) => DEPTH_RANK[e.minDepth] <= DEPTH_RANK[depth]);

/** Playback speeds in days of sky time per real second. */
export const SPEEDS = {
  live: { label: '1×', daysPerSec: 1 / 86400 },
  hour: { label: '1 h/s', daysPerSec: 1 / 24 },
  day: { label: '1 d/s', daysPerSec: 1 },
  month: { label: '1 mo/s', daysPerSec: MEAN.synodicMonth },
} as const;
export type SpeedId = keyof typeof SPEEDS;

/** Ayanamsha displayed on the dial during a switch animation (eases the gap to zero). */
export function animatedAyanamsha(jd: number, current: AyanamshaId, sw: FrameSwitch | undefined, nowMs: number, durationMs = 1100): number {
  const A = ayanamshaDeg(current, jd);
  if (!sw || sw.to !== current) return A;
  const p = Math.min(1, Math.max(0, (nowMs - sw.wallMs) / durationMs));
  const ease = 1 - (1 - p) ** 3;
  return A - sw.deltaA * (1 - ease);
}
