/**
 * Thin wrapper over astronomy-engine (VSOP87 / NOVAS-derived models).
 * Returns apparent geocentric ecliptic longitudes referred to the TRUE equinox of date.
 */
import { e_tilt, EclipticGeoMoon, MakeTime, SunPosition } from 'astronomy-engine';
import { norm360, wrap180 } from './angles';
import { J2000_JD } from './time';

const AU_KM = 149597870.7;

const at = (jd: number) => MakeTime(jd - J2000_JD);

/** Apparent tropical longitude of the Sun (true equinox of date, includes aberration). */
export const sunLongitude = (jd: number): number => SunPosition(at(jd)).elon;

/** Apparent tropical longitude of the Moon (true equinox of date). */
export const moonLongitude = (jd: number): number => norm360(EclipticGeoMoon(at(jd)).lon);

/** Geocentric Earth–Moon distance, km. */
export const moonDistanceKm = (jd: number): number => EclipticGeoMoon(at(jd)).dist * AU_KM;

/** Nutation in longitude Δψ, degrees (IAU 2000B, via astronomy-engine). */
export const nutationLongitude = (jd: number): number => e_tilt(at(jd)).dpsi / 3600;

/** Central-difference angular rate (deg/day) with ±1 h step. */
export function rate(f: (jd: number) => number, jd: number, h = 1 / 24): number {
  return wrap180(f(jd + h) - f(jd - h)) / (2 * h);
}

export const sunSpeed = (jd: number) => rate(sunLongitude, jd);
export const moonSpeed = (jd: number) => rate(moonLongitude, jd);

/** Elongation E = (λ☾ − λ☉) mod 360. Independent of any Ayanamsha. */
export const elongation = (jd: number): number => norm360(moonLongitude(jd) - sunLongitude(jd));

/** Mean values used as references in telemetry. */
export const MEAN = {
  /** Mean lunar motion, deg/day (360 / 27.321661 d sidereal month). */
  moonSpeed: 360 / 27.321661,
  /** Mean solar motion, deg/day (360 / 365.256363 d sidereal year). */
  sunSpeed: 360 / 365.256363,
  synodicMonth: 29.530589,
  siderealYear: 365.256363,
  tropicalYear: 365.24219,
  perigeeKm: 363300,
  apogeeKm: 405500,
} as const;

export { AU_KM };
