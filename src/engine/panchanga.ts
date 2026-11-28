/**
 * The five limbs (Pañcāṅga): Tithi, Nakshatra, Yoga, Karana, Vara.
 * Every limb is an angle quantized into equal arcs; its start/end are root-found crossings.
 */
import { formatDMS, formatHours, NAKSHATRA_SPAN, norm360, PADA_SPAN } from './angles';
import {
  elongation,
  MEAN,
  moonDistanceKm,
  moonLongitude,
  moonSpeed,
  sunLongitude,
  sunSpeed,
} from './astro';
import { AYANAMSHA_SYSTEMS, ayanamshaDeg, type AyanamshaId } from './ayanamsha';
import { civilDay, formatLocal, type CivilDay, type GeoLocation } from './location';
import {
  karanaName,
  NAKSHATRAS,
  PAKSHAS,
  tithiName,
  VARAS,
  YOGAS,
  type Name,
} from './names';
import { segmentBounds } from './rootfind';
import { instant } from './time';
import { newTrace, type AnomalyFlag, type CalculationTrace, type Traced } from './trace';

// ---------------------------------------------------------------------------------------------
// Longitudes & telemetry
// ---------------------------------------------------------------------------------------------

export interface Longitudes {
  jd: number;
  ayanamshaId: AyanamshaId;
  ayanamshaDeg: number;
  sunTropical: number;
  moonTropical: number;
  sunSidereal: number;
  moonSidereal: number;
  /** E = (λ☾ − λ☉) mod 360, identical in every frame. */
  elongation: number;
}

export function longitudes(jd: number, ayanamshaId: AyanamshaId): Longitudes {
  const A = ayanamshaDeg(ayanamshaId, jd);
  const sunTropical = sunLongitude(jd);
  const moonTropical = moonLongitude(jd);
  const sunSidereal = norm360(sunTropical - A);
  const moonSidereal = norm360(moonTropical - A);
  return {
    jd,
    ayanamshaId,
    ayanamshaDeg: A,
    sunTropical,
    moonTropical,
    sunSidereal,
    moonSidereal,
    elongation: norm360(moonSidereal - sunSidereal),
  };
}

export interface OrbitalTelemetry {
  moonSpeed: number;
  sunSpeed: number;
  /** dE/dt, deg/day. */
  elongationRate: number;
  moonDistanceKm: number;
  /** Moon speed as a fraction of the mean (13.176°/day). */
  moonSpeedRatio: number;
  /** 12° / (dE/dt): how long a Tithi would last at the current instantaneous rate. */
  instantaneousTithiHours: number;
  meanTithiHours: number;
}

export function orbitalTelemetry(jd: number): OrbitalTelemetry {
  const ms = moonSpeed(jd);
  const ss = sunSpeed(jd);
  const rate = ms - ss;
  return {
    moonSpeed: ms,
    sunSpeed: ss,
    elongationRate: rate,
    moonDistanceKm: moonDistanceKm(jd),
    moonSpeedRatio: ms / MEAN.moonSpeed,
    instantaneousTithiHours: (12 / rate) * 24,
    meanTithiHours: (MEAN.synodicMonth / 30) * 24,
  };
}

// ---------------------------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------------------------

export interface Limb {
  /** 1-based index within the limb's cycle. */
  index: number;
  name: Name;
  /** Angle that defines the limb (deg) and the arc it is quantized into. */
  angleDeg: number;
  arcStartDeg: number;
  arcEndDeg: number;
  /** Fraction of the arc already traversed, 0..1. */
  progress: number;
  startJd: number;
  endJd: number;
  durationHours: number;
}

function baseTrace(kind: CalculationTrace['kind'], label: string, L: Longitudes): CalculationTrace {
  const t = newTrace(kind, label, instant(L.jd));
  t.inputs.push(
    { key: 'jd', label: 'Julian Day (UT)', value: L.jd },
    { key: 'lamS', label: 'λ☉ tropical (VSOP87, apparent)', value: L.sunTropical, unit: '°', display: formatDMS(L.sunTropical) },
    { key: 'lamM', label: 'λ☾ tropical (apparent)', value: L.moonTropical, unit: '°', display: formatDMS(L.moonTropical) },
    {
      key: 'A',
      label: `Ayanamsha (${AYANAMSHA_SYSTEMS[L.ayanamshaId].name})`,
      value: L.ayanamshaDeg,
      unit: '°',
      display: formatDMS(L.ayanamshaDeg),
    },
  );
  return t;
}

const sid = (lam: (jd: number) => number, ay: AyanamshaId) => (jd: number) => lam(jd) - ayanamshaDeg(ay, jd);

function keplerFlags(tel: OrbitalTelemetry, durationHours: number, what: string): AnomalyFlag[] {
  const flags: AnomalyFlag[] = [];
  if (tel.moonDistanceKm < 367000)
    flags.push({
      kind: 'near-perigee',
      message: `⚡ Near perigee: Moon at ${Math.round(tel.moonDistanceKm).toLocaleString('en-US')} km moving ${tel.moonSpeed.toFixed(2)}°/day`,
      data: { distanceKm: tel.moonDistanceKm, moonSpeed: tel.moonSpeed },
    });
  if (tel.moonDistanceKm > 402000)
    flags.push({
      kind: 'near-apogee',
      message: `🐢 Near apogee: Moon at ${Math.round(tel.moonDistanceKm).toLocaleString('en-US')} km crawling at ${tel.moonSpeed.toFixed(2)}°/day`,
      data: { distanceKm: tel.moonDistanceKm, moonSpeed: tel.moonSpeed },
    });
  if (durationHours < 21)
    flags.push({
      kind: 'tithi-compressed',
      message: `⚡ Kepler's 2nd Law in action: Moon moving at ${tel.moonSpeed.toFixed(2)}°/day — ${what} compressed to ${formatHours(durationHours)}`,
      data: { durationHours, moonSpeed: tel.moonSpeed },
    });
  if (durationHours > 25.5)
    flags.push({
      kind: 'tithi-stretched',
      message: `🐢 Kepler's 2nd Law in action: Moon slowed to ${tel.moonSpeed.toFixed(2)}°/day — ${what} stretched to ${formatHours(durationHours)}`,
      data: { durationHours, moonSpeed: tel.moonSpeed },
    });
  return flags;
}

// ---------------------------------------------------------------------------------------------
// Tithi
// ---------------------------------------------------------------------------------------------

export interface Tithi extends Limb {
  /** 1..15 within the fortnight. */
  pakshaTithi: number;
  paksha: 'shukla' | 'krishna';
  pakshaName: Name;
  telemetry: OrbitalTelemetry;
}

export function tithi(jd: number, ayanamshaId: AyanamshaId = 'lahiri'): Traced<Tithi> {
  const L = longitudes(jd, ayanamshaId);
  const tel = orbitalTelemetry(jd);
  // E computed explicitly from sidereal longitudes: the Ayanamsha cancels.
  const theta = (t: number) => sid(moonLongitude, ayanamshaId)(t) - sid(sunLongitude, ayanamshaId)(t);
  const seg = segmentBounds(theta, jd, 12, tel.elongationRate, (i, e) => `Tithi ${i + 1} ${e} (E = ${(e === 'start' ? i : i + 1) * 12}°)`);
  const index = seg.idx + 1;
  const paksha = index <= 15 ? 'shukla' : 'krishna';
  const durationHours = (seg.end.jd - seg.start.jd) * 24;
  const value: Tithi = {
    index,
    name: tithiName(index),
    angleDeg: L.elongation,
    arcStartDeg: seg.startDeg,
    arcEndDeg: seg.endDeg,
    progress: (L.elongation - seg.startDeg) / 12,
    startJd: seg.start.jd,
    endJd: seg.end.jd,
    durationHours,
    pakshaTithi: ((index - 1) % 15) + 1,
    paksha,
    pakshaName: PAKSHAS[paksha],
    telemetry: tel,
  };

  const trace = baseTrace('tithi', 'Tithi (lunar day)', L);
  trace.steps.push(
    { id: 'sidM', label: 'Sidereal λ☾', formula: 'λ☾ − A', substituted: `${L.moonTropical.toFixed(6)}° − ${L.ayanamshaDeg.toFixed(6)}°`, value: L.moonSidereal, unit: '°', display: formatDMS(L.moonSidereal) },
    { id: 'sidS', label: 'Sidereal λ☉', formula: 'λ☉ − A', substituted: `${L.sunTropical.toFixed(6)}° − ${L.ayanamshaDeg.toFixed(6)}°`, value: L.sunSidereal, unit: '°', display: formatDMS(L.sunSidereal) },
    { id: 'E', label: 'Elongation E (Ayanamsha cancels)', formula: 'E = (λ☾ − λ☉) mod 360°', substituted: `(${L.moonSidereal.toFixed(6)}° − ${L.sunSidereal.toFixed(6)}°) mod 360°`, value: L.elongation, unit: '°', display: formatDMS(L.elongation) },
    { id: 'idx', label: 'Tithi index', formula: '⌊E / 12°⌋ + 1', substituted: `⌊${L.elongation.toFixed(4)} / 12⌋ + 1`, value: index, display: `${index} · ${PAKSHAS[paksha].iast} ${value.name.iast}` },
    { id: 'rate', label: 'dE/dt = v☾ − v☉', substituted: `${tel.moonSpeed.toFixed(4)} − ${tel.sunSpeed.toFixed(4)}`, value: tel.elongationRate, unit: '°/day' },
    { id: 'start', label: 'Start (root-found)', value: seg.start.jd, display: instant(seg.start.jd).utc },
    { id: 'end', label: 'End (root-found)', value: seg.end.jd, display: instant(seg.end.jd).utc },
    { id: 'dur', label: 'Duration', value: durationHours, unit: 'h', display: formatHours(durationHours) },
  );
  trace.rootFinds.push(seg.start.log, seg.end.log);
  trace.anomalies.push(...keplerFlags(tel, durationHours, 'Tithi'));
  const pct = ((tel.moonSpeedRatio - 1) * 100).toFixed(1);
  trace.genius = {
    id: 'kepler-tithi',
    title: "Kepler's Second Law in ancient clothes",
    body: `A Tithi is 12° of Sun–Moon separation, not 24 hours. This one takes ${formatHours(durationHours)} because the Moon is moving ${tel.moonSpeed.toFixed(3)}°/day (${Number(pct) >= 0 ? '+' : ''}${pct}% vs mean) at ${Math.round(tel.moonDistanceKm).toLocaleString('en-US')} km. At mean motion it would be ${formatHours(tel.meanTithiHours)}. The calendar measures the Moon's elliptical orbit without ever writing an ellipse down.`,
  };
  return { value, trace };
}

// ---------------------------------------------------------------------------------------------
// Nakshatra
// ---------------------------------------------------------------------------------------------

export interface Nakshatra extends Limb {
  pada: number;
}

export function nakshatra(jd: number, ayanamshaId: AyanamshaId = 'lahiri'): Traced<Nakshatra> {
  const L = longitudes(jd, ayanamshaId);
  const tel = orbitalTelemetry(jd);
  const seg = segmentBounds(sid(moonLongitude, ayanamshaId), jd, NAKSHATRA_SPAN, tel.moonSpeed, (i, e) => `${NAKSHATRAS[i].iast} ${e}`);
  const index = seg.idx + 1;
  const within = L.moonSidereal - seg.startDeg;
  const pada = Math.floor(within / PADA_SPAN) + 1;
  const durationHours = (seg.end.jd - seg.start.jd) * 24;
  const value: Nakshatra = {
    index,
    name: NAKSHATRAS[seg.idx],
    angleDeg: L.moonSidereal,
    arcStartDeg: seg.startDeg,
    arcEndDeg: seg.endDeg,
    progress: within / NAKSHATRA_SPAN,
    startJd: seg.start.jd,
    endJd: seg.end.jd,
    durationHours,
    pada,
  };
  const trace = baseTrace('nakshatra', 'Nakshatra (lunar mansion)', L);
  trace.steps.push(
    { id: 'sidM', label: 'Sidereal λ☾', formula: 'λ☾ − A', substituted: `${L.moonTropical.toFixed(6)}° − ${L.ayanamshaDeg.toFixed(6)}°`, value: L.moonSidereal, unit: '°', display: formatDMS(L.moonSidereal) },
    { id: 'idx', label: 'Nakshatra index', formula: "⌊λ☾,sid / 13°20′⌋ + 1", substituted: `⌊${L.moonSidereal.toFixed(4)} / 13.3333⌋ + 1`, value: index, display: `${index} · ${value.name.iast}` },
    { id: 'pada', label: 'Pada', formula: "⌊(λ☾,sid mod 13°20′) / 3°20′⌋ + 1", substituted: `⌊${within.toFixed(4)} / 3.3333⌋ + 1`, value: pada },
    { id: 'dur', label: 'Duration', value: durationHours, unit: 'h', display: formatHours(durationHours) },
  );
  trace.rootFinds.push(seg.start.log, seg.end.log);
  trace.genius = {
    id: 'nakshatra-grid',
    title: 'A 27-cell star grid matched to the Moon',
    body: `27 × 13°20′ = 360°, and 27 days ≈ the 27.32-day sidereal month, so the Moon moves through about one mansion per day. Right now it is covering 13°20′ in ${formatHours(durationHours)} at ${tel.moonSpeed.toFixed(3)}°/day. The 108 Padas (3°20′) are the same grid as the 12 Rashis: 108 = 12 × 9.`,
  };
  return { value, trace };
}

// ---------------------------------------------------------------------------------------------
// Yoga
// ---------------------------------------------------------------------------------------------

export function yoga(jd: number, ayanamshaId: AyanamshaId = 'lahiri'): Traced<Limb> {
  const L = longitudes(jd, ayanamshaId);
  const tel = orbitalTelemetry(jd);
  const theta = (t: number) => sid(sunLongitude, ayanamshaId)(t) + sid(moonLongitude, ayanamshaId)(t);
  const seg = segmentBounds(theta, jd, NAKSHATRA_SPAN, tel.moonSpeed + tel.sunSpeed, (i, e) => `${YOGAS[i].iast} ${e}`);
  const sum = norm360(L.sunSidereal + L.moonSidereal);
  const durationHours = (seg.end.jd - seg.start.jd) * 24;
  const value: Limb = {
    index: seg.idx + 1,
    name: YOGAS[seg.idx],
    angleDeg: sum,
    arcStartDeg: seg.startDeg,
    arcEndDeg: seg.endDeg,
    progress: (sum - seg.startDeg) / NAKSHATRA_SPAN,
    startJd: seg.start.jd,
    endJd: seg.end.jd,
    durationHours,
  };
  const trace = baseTrace('yoga', 'Yoga (luni-solar sum)', L);
  trace.steps.push(
    { id: 'sum', label: 'Sidereal sum', formula: '(λ☉,sid + λ☾,sid) mod 360°', substituted: `(${L.sunSidereal.toFixed(6)}° + ${L.moonSidereal.toFixed(6)}°) mod 360°`, value: sum, unit: '°', display: formatDMS(sum) },
    { id: 'idx', label: 'Yoga index', formula: '⌊sum / 13°20′⌋ + 1', value: value.index, display: `${value.index} · ${value.name.iast}` },
    { id: 'dur', label: 'Duration', value: durationHours, unit: 'h', display: formatHours(durationHours) },
  );
  trace.rootFinds.push(seg.start.log, seg.end.log);
  trace.genius = {
    id: 'yoga-sum',
    title: 'The limb that adds instead of subtracts',
    body: `Tithi uses λ☾ − λ☉ and is frame-free. Yoga uses λ☾ + λ☉, so the Ayanamsha counts twice (2 × ${L.ayanamshaDeg.toFixed(3)}°). Its rate is v☾ + v☉ = ${(tel.moonSpeed + tel.sunSpeed).toFixed(3)}°/day, which is why a Yoga is shorter than a Nakshatra (${formatHours(durationHours)} here).`,
  };
  return { value, trace };
}

// ---------------------------------------------------------------------------------------------
// Karana
// ---------------------------------------------------------------------------------------------

export interface Karana extends Limb {
  /** 1..60 position in the lunar month. */
  number: number;
  fixed: boolean;
}

export function karana(jd: number, ayanamshaId: AyanamshaId = 'lahiri'): Traced<Karana> {
  const L = longitudes(jd, ayanamshaId);
  const tel = orbitalTelemetry(jd);
  const theta = (t: number) => sid(moonLongitude, ayanamshaId)(t) - sid(sunLongitude, ayanamshaId)(t);
  const seg = segmentBounds(theta, jd, 6, tel.elongationRate, (i, e) => `Karana ${i + 1} ${e} (E = ${(e === 'start' ? i : i + 1) * 6}°)`);
  const number = seg.idx + 1;
  const { name, fixed } = karanaName(number);
  const durationHours = (seg.end.jd - seg.start.jd) * 24;
  const value: Karana = {
    index: number,
    number,
    name,
    fixed,
    angleDeg: L.elongation,
    arcStartDeg: seg.startDeg,
    arcEndDeg: seg.endDeg,
    progress: (L.elongation - seg.startDeg) / 6,
    startJd: seg.start.jd,
    endJd: seg.end.jd,
    durationHours,
  };
  const trace = baseTrace('karana', 'Karana (half-Tithi)', L);
  trace.steps.push(
    { id: 'E', label: 'Elongation E', formula: 'E = (λ☾ − λ☉) mod 360°', value: L.elongation, unit: '°', display: formatDMS(L.elongation) },
    { id: 'k', label: 'Karana number (1–60)', formula: '⌊E / 6°⌋ + 1', substituted: `⌊${L.elongation.toFixed(4)} / 6⌋ + 1`, value: number },
    {
      id: 'map',
      label: fixed ? 'Fixed Karana' : 'Movable Karana: (k − 2) mod 7',
      substituted: fixed ? `k = ${number}` : `(${number} − 2) mod 7 = ${(number - 2) % 7}`,
      value: name.iast,
    },
    { id: 'dur', label: 'Duration', value: durationHours, unit: 'h', display: formatHours(durationHours) },
  );
  trace.rootFinds.push(seg.start.log, seg.end.log);
  trace.genius = {
    id: 'karana-half-phase',
    title: '60 half-steps, 11 names, zero leftovers',
    body: '60 Karanas = 1 fixed (Kimstughna) + 8 × 7 movable + 3 fixed (Shakuni, Chatushpada, Naga). The 7-name cycle fits exactly 8 times between the two New Moon anchors, so the sequence closes perfectly every lunation.',
  };
  return { value, trace };
}

// ---------------------------------------------------------------------------------------------
// Vara
// ---------------------------------------------------------------------------------------------

export interface Vara {
  index: number;
  name: Name;
  graha: Name;
  day: CivilDay;
}

export function vara(jd: number, location: GeoLocation): Traced<Vara> {
  const cd = civilDay(location, jd);
  const v = VARAS[cd.value.weekday];
  const trace = cd.trace;
  trace.kind = 'vara';
  trace.label = 'Vara (sunrise-to-sunrise weekday)';
  trace.steps.push({
    id: 'vara',
    label: 'Weekday of the local date at Suryodaya',
    substituted: `sunrise ${formatLocal(cd.value.sunrise, location.timeZone)}`,
    value: v.iast,
    display: `${v.iast} (ruled by ${v.graha.iast})`,
  });
  return { value: { index: cd.value.weekday, name: v, graha: v.graha, day: cd.value }, trace };
}

// ---------------------------------------------------------------------------------------------
// Full Panchanga
// ---------------------------------------------------------------------------------------------

export interface PanchangaOptions {
  ayanamsha: AyanamshaId;
  location: GeoLocation;
}

export interface Panchanga {
  jd: number;
  longitudes: Longitudes;
  telemetry: OrbitalTelemetry;
  tithi: Traced<Tithi>;
  nakshatra: Traced<Nakshatra>;
  yoga: Traced<Limb>;
  karana: Traced<Karana>;
  vara: Traced<Vara>;
  /** Limbs prevailing at Suryodaya (the traditional "Udaya" reading for the day). */
  udaya: { tithi: number; nakshatra: number; yoga: number; karana: number };
}

export function panchanga(jd: number, opts: PanchangaOptions): Panchanga {
  const v = vara(jd, opts.location);
  const sr = v.value.day.sunrise;
  const Ls = longitudes(sr, opts.ayanamsha);
  return {
    jd,
    longitudes: longitudes(jd, opts.ayanamsha),
    telemetry: orbitalTelemetry(jd),
    tithi: tithi(jd, opts.ayanamsha),
    nakshatra: nakshatra(jd, opts.ayanamsha),
    yoga: yoga(jd, opts.ayanamsha),
    karana: karana(jd, opts.ayanamsha),
    vara: v,
    udaya: {
      tithi: Math.floor(Ls.elongation / 12) + 1,
      nakshatra: Math.floor(Ls.moonSidereal / NAKSHATRA_SPAN) + 1,
      yoga: Math.floor(norm360(Ls.sunSidereal + Ls.moonSidereal) / NAKSHATRA_SPAN) + 1,
      karana: Math.floor(Ls.elongation / 6) + 1,
    },
  };
}

/** Fast Tithi index (1..30) at an instant, no root finding. */
export const tithiIndexAt = (jd: number): number => Math.floor(elongation(jd) / 12) + 1;
