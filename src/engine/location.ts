/**
 * Observer location, sunrise/sunset, and the sunrise-to-sunrise civil day (Vara / Udaya).
 */
import { Body, Observer, SearchRiseSet } from 'astronomy-engine';
import { J2000_JD, instant, jdToDate } from './time';
import { newTrace, type Traced } from './trace';

export interface GeoLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  /** IANA time zone, e.g. "Asia/Kolkata". */
  timeZone: string;
  note?: string;
}

export const LOCATION_PRESETS: GeoLocation[] = [
  {
    id: 'ujjain',
    name: 'Ujjain',
    latitude: 23.1765,
    longitude: 75.7885,
    elevationM: 494,
    timeZone: 'Asia/Kolkata',
    note: 'Madhyarekha: the prime meridian of classical Indian astronomy (Lanka–Ujjain–Meru line).',
  },
  { id: 'varanasi', name: 'Varanasi', latitude: 25.3176, longitude: 82.9739, elevationM: 80, timeZone: 'Asia/Kolkata' },
  { id: 'prayagraj', name: 'Prayagraj', latitude: 25.4358, longitude: 81.8463, elevationM: 98, timeZone: 'Asia/Kolkata' },
  { id: 'new-delhi', name: 'New Delhi', latitude: 28.6139, longitude: 77.209, elevationM: 216, timeZone: 'Asia/Kolkata' },
  { id: 'mumbai', name: 'Mumbai', latitude: 19.076, longitude: 72.8777, elevationM: 14, timeZone: 'Asia/Kolkata' },
  { id: 'new-york', name: 'New York', latitude: 40.7128, longitude: -74.006, elevationM: 10, timeZone: 'America/New_York' },
  { id: 'london', name: 'London', latitude: 51.5074, longitude: -0.1278, elevationM: 11, timeZone: 'Europe/London' },
];

export const getPreset = (id: string): GeoLocation => {
  const p = LOCATION_PRESETS.find((l) => l.id === id);
  if (!p) throw new Error(`Unknown location preset: ${id}`);
  return p;
};

const observer = (loc: GeoLocation) => new Observer(loc.latitude, loc.longitude, loc.elevationM);

/**
 * Next rise (+1) or set (−1) of the Sun after `jd`, within `limitDays`.
 * astronomy-engine uses the upper limb with standard refraction (34′), the modern almanac convention.
 */
export function nextSunEvent(loc: GeoLocation, jd: number, direction: 1 | -1, limitDays = 2): number | null {
  const t = SearchRiseSet(Body.Sun, observer(loc), direction, jd - J2000_JD, limitDays);
  return t ? t.ut + J2000_JD : null;
}

/** Most recent sunrise at or before `jd`. */
export function previousSunrise(loc: GeoLocation, jd: number): number {
  let r = nextSunEvent(loc, jd - 1.05, 1, 1.1);
  if (r === null || r > jd) r = nextSunEvent(loc, jd - 2.1, 1, 1.2);
  if (r === null) throw new Error('No sunrise found (polar day/night?)');
  // Step forward if a later sunrise is still ≤ jd.
  for (let k = 0; k < 3; k++) {
    const n = nextSunEvent(loc, r + 0.01, 1, 1.5);
    if (n === null || n > jd) break;
    r = n;
  }
  return r;
}

export function nextSunrise(loc: GeoLocation, jd: number): number {
  const r = nextSunEvent(loc, jd, 1, 2);
  if (r === null) throw new Error('No sunrise found (polar day/night?)');
  return r;
}

export interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
  /** Offset from UTC in minutes at that instant. */
  offsetMinutes: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtCache = new Map<string, Intl.DateTimeFormat>();

/** Wall-clock parts of `jd` in the location's time zone. */
export function localParts(jd: number, timeZone: string): LocalParts {
  let fmt = fmtCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    });
    fmtCache.set(timeZone, fmt);
  }
  const date = jdToDate(jd);
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);
  const second = Number(parts.second);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMinutes = Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  return { year, month, day, hour, minute, second, weekday: WEEKDAYS.indexOf(parts.weekday), offsetMinutes };
}

/** "2026-01-14 15:13:02 (UTC+05:30)" */
export function formatLocal(jd: number, timeZone: string): string {
  const p = localParts(jd, timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  const sign = p.offsetMinutes < 0 ? '-' : '+';
  const off = Math.abs(p.offsetMinutes);
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)} (UTC${sign}${pad(Math.floor(off / 60))}:${pad(off % 60)})`;
}

export interface CivilDay {
  /** Sunrise that opens this Hindu day. */
  sunrise: number;
  sunset: number;
  /** Next sunrise, which closes it. */
  nextSunrise: number;
  lengthHours: number;
  daylightHours: number;
  /** Weekday index of the local date of `sunrise` (0 = Ravivara/Sunday). */
  weekday: number;
}

/** The sunrise-to-sunrise civil day containing `jd`. */
export function civilDay(loc: GeoLocation, jd: number): Traced<CivilDay> {
  const sunrise = previousSunrise(loc, jd);
  const sunset = nextSunEvent(loc, sunrise, -1, 1.1);
  const next = nextSunrise(loc, sunrise + 0.01);
  if (sunset === null) throw new Error('No sunset found');
  const weekday = localParts(sunrise, loc.timeZone).weekday;
  const trace = newTrace('sunrise', `Suryodaya · ${loc.name}`, instant(jd));
  trace.inputs.push(
    { key: 'lat', label: 'Latitude φ', value: loc.latitude, unit: '°' },
    { key: 'lon', label: 'Longitude', value: loc.longitude, unit: '°' },
    { key: 'tz', label: 'Time zone', value: loc.timeZone },
  );
  trace.steps.push(
    {
      id: 'sunrise',
      label: 'Suryodaya (upper limb + 34′ refraction crosses horizon)',
      formula: 'altitude(☉ upper limb) = −0.833°',
      value: sunrise,
      display: formatLocal(sunrise, loc.timeZone),
    },
    { id: 'sunset', label: 'Suryasta', value: sunset, display: formatLocal(sunset, loc.timeZone) },
    { id: 'next', label: 'Next Suryodaya (day ends)', value: next, display: formatLocal(next, loc.timeZone) },
    { id: 'len', label: 'Civil day length', value: (next - sunrise) * 24, unit: 'h' },
  );
  trace.genius = {
    id: 'sunrise-civil-day',
    title: 'A day defined by the horizon, not a clock',
    body: `This Hindu day runs ${((next - sunrise) * 24).toFixed(4)} h, sunrise to sunrise, at φ = ${loc.latitude.toFixed(2)}°. Every limb is read at Suryodaya, so the date is a local, observable event instead of an arbitrary midnight.`,
  };
  return {
    value: {
      sunrise,
      sunset,
      nextSunrise: next,
      lengthHours: (next - sunrise) * 24,
      daylightHours: (sunset - sunrise) * 24,
      weekday,
    },
    trace,
  };
}
