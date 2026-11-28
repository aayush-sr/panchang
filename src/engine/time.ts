import { MakeTime, type AstroTime } from 'astronomy-engine';

/** astronomy-engine's `ut` is days since J2000.0 (2000-01-01T12:00Z). */
export const J2000_JD = 2451545.0;

export interface Instant {
  utc: string;
  jdUT: number;
  jdTT: number;
}

export type TimeInput = Date | number | string;

/** Accepts a Date, an ISO string, or a JD (UT) number. */
export function toAstroTime(t: TimeInput): AstroTime {
  if (typeof t === 'number') return MakeTime(t - J2000_JD);
  return MakeTime(typeof t === 'string' ? new Date(t) : t);
}

export function jdUT(t: TimeInput): number {
  if (typeof t === 'number') return t;
  return toAstroTime(t).ut + J2000_JD;
}

export function instant(jd: number): Instant {
  const at = MakeTime(jd - J2000_JD);
  return { utc: at.date.toISOString(), jdUT: jd, jdTT: at.tt + J2000_JD };
}

export const jdToDate = (jd: number): Date => MakeTime(jd - J2000_JD).date;

/** Julian centuries of TT since J2000. */
export const centuriesTT = (jd: number): number => MakeTime(jd - J2000_JD).tt / 36525;

export const HOUR = 1 / 24;
export const MINUTE = 1 / 1440;
export const SECOND = 1 / 86400;
