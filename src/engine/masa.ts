/**
 * Luni-solar month engine: New/Full Moons, Sankrantis, Amanta/Purnimanta months,
 * Adhika/Kshaya Masa, and Vriddhi/Kshaya Tithi detection.
 */
import { formatHours, norm360 } from './angles';
import { elongation, MEAN, sunLongitude } from './astro';
import { AYANAMSHA_SYSTEMS, ayanamshaDeg, type AyanamshaId } from './ayanamsha';
import { formatLocal, nextSunrise, previousSunrise, type GeoLocation } from './location';
import { MASAS, RASHIS, tithiName, type Name } from './names';
import { findCrossing } from './rootfind';
import { instant } from './time';
import { newTrace, type RootFindLog, type Traced } from './trace';

const SYNODIC_RATE = 360 / MEAN.synodicMonth;

// ---------------------------------------------------------------------------------------------
// Syzygies
// ---------------------------------------------------------------------------------------------

export interface Syzygy {
  jd: number;
  log: RootFindLog;
}

function phaseCrossing(target: 0 | 180, guess: number, label: string): Syzygy {
  const r = findCrossing(elongation, target, guess, { label, rateDegPerDay: SYNODIC_RATE });
  return { jd: r.jd, log: r.log };
}

/** Last New Moon (Amavasya end, E = 0°) at or before `jd`. */
export function previousNewMoon(jd: number): Syzygy {
  const E = elongation(jd);
  let s = phaseCrossing(0, jd - E / SYNODIC_RATE, 'New Moon (E = 0°)');
  if (s.jd > jd) s = phaseCrossing(0, s.jd - MEAN.synodicMonth, 'New Moon (E = 0°)');
  return s;
}

/** First New Moon strictly after `jd`. */
export function nextNewMoon(jd: number): Syzygy {
  const E = elongation(jd);
  let s = phaseCrossing(0, jd + (360 - E) / SYNODIC_RATE, 'New Moon (E = 0°)');
  if (s.jd <= jd) s = phaseCrossing(0, s.jd + MEAN.synodicMonth, 'New Moon (E = 0°)');
  return s;
}

/** First Full Moon (Purnima end, E = 180°) strictly after `jd`. */
export function nextFullMoon(jd: number): Syzygy {
  const E = elongation(jd);
  let s = phaseCrossing(180, jd + norm360(180 - E) / SYNODIC_RATE, 'Full Moon (E = 180°)');
  if (s.jd <= jd) s = phaseCrossing(180, s.jd + MEAN.synodicMonth, 'Full Moon (E = 180°)');
  return s;
}

export function previousFullMoon(jd: number): Syzygy {
  const E = elongation(jd);
  let s = phaseCrossing(180, jd - norm360(E - 180) / SYNODIC_RATE, 'Full Moon (E = 180°)');
  if (s.jd > jd) s = phaseCrossing(180, s.jd - MEAN.synodicMonth, 'Full Moon (E = 180°)');
  return s;
}

// ---------------------------------------------------------------------------------------------
// Sankranti
// ---------------------------------------------------------------------------------------------

export const sunSidereal = (jd: number, ay: AyanamshaId): number => norm360(sunLongitude(jd) - ayanamshaDeg(ay, jd));

export interface Sankranti {
  /** Rashi the Sun enters (0 = Mesha). */
  rashi: number;
  name: Name;
  jd: number;
  log: RootFindLog;
}

/** Moment the sidereal Sun enters `rashi`, searching near `nearJd`. */
export function sankrantiNear(rashi: number, nearJd: number, ay: AyanamshaId): Sankranti {
  const target = rashi * 30;
  const cur = sunSidereal(nearJd, ay);
  const delta = ((target - cur + 540) % 360) - 180; // nearest crossing, ±180°
  const theta = (t: number) => sunLongitude(t) - ayanamshaDeg(ay, t);
  const r = findCrossing(theta, target, nearJd + delta / MEAN.sunSpeed, {
    label: `${RASHIS[rashi].iast} Sankranti (λ☉,sid = ${target}°)`,
    rateDegPerDay: MEAN.sunSpeed,
  });
  return { rashi, name: RASHIS[rashi], jd: r.jd, log: r.log };
}

export function nextSankranti(jd: number, ay: AyanamshaId): Sankranti {
  const r = (Math.floor(sunSidereal(jd, ay) / 30) + 1) % 12;
  return sankrantiNear(r, jd + 15, ay);
}

export function previousSankranti(jd: number, ay: AyanamshaId): Sankranti {
  const r = Math.floor(sunSidereal(jd, ay) / 30);
  return sankrantiNear(r, jd - 15, ay);
}

/** All Sankrantis in [startJd, endJd). */
export function sankrantisBetween(startJd: number, endJd: number, ay: AyanamshaId): Sankranti[] {
  const out: Sankranti[] = [];
  let t = startJd;
  for (;;) {
    const s = nextSankranti(t, ay);
    if (s.jd >= endJd) break;
    out.push(s);
    t = s.jd + 1e-4;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Lunar month (Amanta)
// ---------------------------------------------------------------------------------------------

export interface LunarMonth {
  /** New Moon that opens the month. */
  startJd: number;
  /** New Moon that closes it. */
  endJd: number;
  fullMoonJd: number;
  lengthDays: number;
  /** Masa index (0 = Chaitra). */
  masa: number;
  name: Name;
  isAdhika: boolean;
  isKshaya: boolean;
  /** For a Kshaya month, the month name that is absorbed. */
  skippedMasa?: number;
  sunRashiAtStart: number;
  sunRashiAtEnd: number;
  sankrantis: Sankranti[];
}

function buildMonth(startJd: number, endJd: number, ay: AyanamshaId): LunarMonth {
  const rs = Math.floor(sunSidereal(startJd, ay) / 30);
  const re = Math.floor(sunSidereal(endJd, ay) / 30);
  const sankrantis = sankrantisBetween(startJd, endJd, ay);
  const count = sankrantis.length;
  // Month is named for the Rashi the Sun occupies at the opening New Moon: Sun in Mīna → Chaitra.
  const masa = (rs + 1) % 12;
  return {
    startJd,
    endJd,
    fullMoonJd: nextFullMoon(startJd).jd,
    lengthDays: endJd - startJd,
    masa,
    name: MASAS[masa],
    isAdhika: count === 0,
    isKshaya: count >= 2,
    skippedMasa: count >= 2 ? (rs + 2) % 12 : undefined,
    sunRashiAtStart: rs,
    sunRashiAtEnd: re,
    sankrantis,
  };
}

/** Amanta (New Moon to New Moon) month containing `jd`. */
export function amantaMonth(jd: number, ay: AyanamshaId = 'lahiri'): Traced<LunarMonth> {
  const start = previousNewMoon(jd);
  const end = nextNewMoon(jd);
  const m = buildMonth(start.jd, end.jd, ay);
  const trace = newTrace('masa', 'Masa (Amanta lunar month)', instant(jd));
  trace.inputs.push({ key: 'A', label: `Ayanamsha (${AYANAMSHA_SYSTEMS[ay].name})`, value: ayanamshaDeg(ay, jd), unit: '°' });
  trace.steps.push(
    { id: 'nm1', label: 'Opening New Moon (E = 0°)', value: start.jd, display: instant(start.jd).utc },
    { id: 'nm2', label: 'Closing New Moon (E = 0°)', value: end.jd, display: instant(end.jd).utc },
    { id: 'len', label: 'Lunation length', value: m.lengthDays, unit: 'd' },
    { id: 'rs', label: 'Sun Rashi at opening New Moon', formula: '⌊λ☉,sid / 30°⌋', value: RASHIS[m.sunRashiAtStart].iast },
    { id: 'count', label: 'Sankrantis inside the lunation', value: m.sankrantis.length, display: m.sankrantis.map((s) => `${s.name.iast} ${instant(s.jd).utc}`).join(', ') || 'none' },
    {
      id: 'rule',
      label: 'Rule',
      formula: '0 Sankrantis → Adhika · 1 → normal · 2 → Kshaya',
      value: m.isAdhika ? 'Adhika' : m.isKshaya ? 'Kshaya' : 'Nija (normal)',
      display: `${m.isAdhika ? 'Adhika ' : ''}${m.name.iast}${m.isKshaya ? ` (Kshaya, absorbs ${MASAS[m.skippedMasa!].iast})` : ''}`,
    },
  );
  trace.rootFinds.push(start.log, end.log, ...m.sankrantis.map((s) => s.log));

  // Solar dwell time in the current Rashi: the reason Adhika months cluster in mid-year.
  const enter = previousSankranti(m.startJd, ay);
  const exit = nextSankranti(m.startJd, ay);
  const dwell = exit.jd - enter.jd;
  if (m.isAdhika) {
    trace.anomalies.push({
      kind: 'adhika-masa',
      message: `✨ Zero-Committee Auto-Patch: 0 Sankrantis in this lunar cycle → Adhika ${m.name.iast} triggered automatically`,
      data: { lunationDays: m.lengthDays, rashiDwellDays: dwell, rashi: RASHIS[m.sunRashiAtStart].iast },
    });
  }
  if (m.isKshaya) {
    trace.anomalies.push({
      kind: 'kshaya-masa',
      message: `💥 Kshaya Masa: 2 Sankrantis in one lunation (${m.lengthDays.toFixed(2)} d) — ${MASAS[m.skippedMasa!].iast} is absorbed`,
      data: { lunationDays: m.lengthDays },
    });
  }
  trace.genius = {
    id: 'self-healing-intercalation',
    title: 'The leap month that schedules itself',
    body: `12 lunations = ${(12 * MEAN.synodicMonth).toFixed(2)} d vs. ${MEAN.siderealYear.toFixed(2)} d sidereal year: a ${(MEAN.siderealYear - 12 * MEAN.synodicMonth).toFixed(2)} d/yr drift. No table fixes it. The Sun spends ${dwell.toFixed(2)} d in ${RASHIS[enter.rashi].iast}; this lunation lasts ${m.lengthDays.toFixed(2)} d. Only when a whole lunation fits inside one Rashi does a month see 0 Sankrantis and repeat as Adhika. Kepler again: the Sun dwells longest (≈31.5 d) near aphelion, so Adhika months cluster around Jyeshtha–Shravana.`,
  };
  return { value: m, trace };
}

/** Amanta months whose opening New Moon falls in [startJd, endJd). */
export function lunarMonthsBetween(startJd: number, endJd: number, ay: AyanamshaId = 'lahiri'): LunarMonth[] {
  const out: LunarMonth[] = [];
  let nm = nextNewMoon(startJd - 1e-6).jd;
  while (nm < endJd) {
    const next = nextNewMoon(nm + 1).jd;
    out.push(buildMonth(nm, next, ay));
    nm = next;
  }
  return out;
}

/** Next Adhika Masa whose opening New Moon is after `jd` (searches up to `maxYears`). */
export function findNextAdhikaMasa(jd: number, ay: AyanamshaId = 'lahiri', maxYears = 6): LunarMonth | null {
  let nm = nextNewMoon(jd).jd;
  const limit = jd + maxYears * 365.25;
  while (nm < limit) {
    const next = nextNewMoon(nm + 1).jd;
    const rs = Math.floor(sunSidereal(nm, ay) / 30);
    const re = Math.floor(sunSidereal(next, ay) / 30);
    if (rs === re) return buildMonth(nm, next, ay);
    nm = next;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Purnimanta
// ---------------------------------------------------------------------------------------------

export type MonthScheme = 'amanta' | 'purnimanta';

export interface SchemeMonth {
  scheme: MonthScheme;
  masa: number;
  name: Name;
  isAdhika: boolean;
  startJd: number;
  endJd: number;
  paksha: 'shukla' | 'krishna';
  amanta: LunarMonth;
}

/**
 * Month label under either tradition. Shukla Paksha carries the same name in both;
 * in Purnimanta the Krishna Paksha belongs to the NEXT month (the month ends at Purnima).
 * An Adhika month keeps its New-Moon-to-New-Moon span in both systems.
 */
export function monthIn(
  jd: number,
  scheme: MonthScheme,
  ay: AyanamshaId = 'lahiri',
  /** Pass a precomputed Amanta month containing `jd` to skip recomputing it. */
  amanta?: LunarMonth,
): SchemeMonth {
  const m = amanta && jd >= amanta.startJd && jd < amanta.endJd ? amanta : amantaMonth(jd, ay).value;
  const paksha = elongation(jd) < 180 ? 'shukla' : 'krishna';
  if (scheme === 'amanta' || m.isAdhika) {
    return { scheme, masa: m.masa, name: m.name, isAdhika: m.isAdhika, startJd: m.startJd, endJd: m.endJd, paksha, amanta: m };
  }
  if (paksha === 'shukla') {
    return { scheme, masa: m.masa, name: m.name, isAdhika: false, startJd: previousFullMoon(m.startJd).jd, endJd: m.fullMoonJd, paksha, amanta: m };
  }
  const nextMasa = (m.sunRashiAtEnd + 1) % 12;
  return { scheme, masa: nextMasa, name: MASAS[nextMasa], isAdhika: false, startJd: m.fullMoonJd, endJd: nextFullMoon(m.endJd).jd, paksha, amanta: m };
}

// ---------------------------------------------------------------------------------------------
// Vriddhi / Kshaya Tithi (sunrise-based)
// ---------------------------------------------------------------------------------------------

export interface TithiDay {
  sunrise: number;
  nextSunrise: number;
  /** Tithi prevailing at sunrise (Udaya Tithi), 1..30. */
  udayaTithi: number;
  /** Same Tithi also prevails at the next sunrise. */
  vriddhi: boolean;
  /** Tithi that begins and ends inside this day without touching a sunrise. */
  kshayaTithi?: number;
}

const tithiAt = (jd: number) => Math.floor(elongation(jd) / 12) + 1;

/** Sunrise-to-sunrise Tithi table for `days` civil days starting with the day containing `jd`. */
export function tithiDays(jd: number, days: number, loc: GeoLocation): TithiDay[] {
  const out: TithiDay[] = [];
  let sr = previousSunrise(loc, jd);
  let t = tithiAt(sr);
  for (let i = 0; i < days; i++) {
    const nsr = nextSunrise(loc, sr + 0.01);
    const nt = tithiAt(nsr);
    const step = (nt - t + 30) % 30;
    out.push({
      sunrise: sr,
      nextSunrise: nsr,
      udayaTithi: t,
      vriddhi: step === 0,
      kshayaTithi: step === 2 ? (t % 30) + 1 : undefined,
    });
    sr = nsr;
    t = nt;
  }
  return out;
}

export interface TithiEvent {
  kind: 'kshaya' | 'vriddhi';
  tithi: number;
  name: Name;
  day: TithiDay;
  /** Root-found span of the Tithi. */
  startJd: number;
  endJd: number;
  durationHours: number;
}

function tithiSpan(tithiIdx: number, nearJd: number) {
  const startDeg = (tithiIdx - 1) * 12;
  const s = findCrossing(elongation, startDeg, nearJd, { label: `Tithi ${tithiIdx} start`, rateDegPerDay: SYNODIC_RATE });
  const e = findCrossing(elongation, startDeg + 12, s.jd + 1, { label: `Tithi ${tithiIdx} end`, rateDegPerDay: SYNODIC_RATE });
  return { s, e };
}

/** Scan forward day by day for the next Kshaya or Vriddhi Tithi at `loc`. */
export function findNextTithiEvent(
  jd: number,
  kind: 'kshaya' | 'vriddhi',
  loc: GeoLocation,
  maxDays = 120,
): Traced<TithiEvent> | null {
  const days = tithiDays(jd, maxDays, loc);
  for (const d of days) {
    const hit = kind === 'kshaya' ? d.kshayaTithi : d.vriddhi ? d.udayaTithi : undefined;
    if (hit === undefined || d.sunrise < jd - 1) continue;
    const { s, e } = tithiSpan(hit, kind === 'kshaya' ? d.sunrise + 0.3 : d.sunrise - 0.3);
    const durationHours = (e.jd - s.jd) * 24;
    const value: TithiEvent = { kind, tithi: hit, name: tithiName(hit), day: d, startJd: s.jd, endJd: e.jd, durationHours };
    const trace = newTrace('tithi', kind === 'kshaya' ? 'Kshaya Tithi (skipped)' : 'Vriddhi Tithi (repeated)', instant(d.sunrise));
    trace.inputs.push({ key: 'loc', label: 'Location', value: loc.name });
    trace.steps.push(
      { id: 'sr1', label: 'Suryodaya', value: d.sunrise, display: formatLocal(d.sunrise, loc.timeZone) },
      { id: 'start', label: `Tithi ${hit} begins`, value: s.jd, display: formatLocal(s.jd, loc.timeZone) },
      { id: 'end', label: `Tithi ${hit} ends`, value: e.jd, display: formatLocal(e.jd, loc.timeZone) },
      { id: 'sr2', label: 'Next Suryodaya', value: d.nextSunrise, display: formatLocal(d.nextSunrise, loc.timeZone) },
      { id: 'dur', label: 'Tithi duration vs civil day', value: durationHours, unit: 'h', display: `${formatHours(durationHours)} vs ${formatHours((d.nextSunrise - d.sunrise) * 24)}` },
    );
    trace.rootFinds.push(s.log, e.log);
    trace.anomalies.push({
      kind: kind === 'kshaya' ? 'kshaya-tithi' : 'vriddhi-tithi',
      message:
        kind === 'kshaya'
          ? `⚡ Kshaya Tithi: ${tithiName(hit).iast} lasts only ${formatHours(durationHours)}, born after sunrise and gone before the next. No day is named for it.`
          : `🐢 Vriddhi Tithi: ${tithiName(hit).iast} lasts ${formatHours(durationHours)} and greets two consecutive sunrises.`,
      data: { durationHours, tithi: hit },
    });
    return { value, trace };
  }
  return null;
}
