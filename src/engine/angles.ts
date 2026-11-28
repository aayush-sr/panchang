/** Angle utilities. All angles in degrees unless stated otherwise. */

export const norm360 = (x: number): number => {
  const r = x % 360;
  return r < 0 ? r + 360 : r;
};

/** Wrap to (-180, 180]. */
export const wrap180 = (x: number): number => {
  const r = norm360(x);
  return r > 180 ? r - 360 : r;
};

export interface DMS {
  sign: 1 | -1;
  deg: number;
  min: number;
  sec: number;
}

export function toDMS(x: number, secDecimals = 2): DMS {
  const sign: 1 | -1 = x < 0 ? -1 : 1;
  const scale = 10 ** secDecimals;
  let totalSec = Math.round(Math.abs(x) * 3600 * scale) / scale;
  const deg = Math.floor(totalSec / 3600);
  totalSec -= deg * 3600;
  const min = Math.floor(totalSec / 60);
  const sec = Math.round((totalSec - min * 60) * scale) / scale;
  return { sign, deg, min, sec };
}

/** Format as e.g. 24°13'05.42" */
export function formatDMS(x: number, secDecimals = 2): string {
  const d = toDMS(x, secDecimals);
  const s = d.sec.toFixed(secDecimals).padStart(secDecimals > 0 ? 3 + secDecimals : 2, '0');
  return `${d.sign < 0 ? '-' : ''}${d.deg}°${String(d.min).padStart(2, '0')}'${s}"`;
}

/** Format a duration in hours as "20h 14m". */
export function formatHours(hours: number): string {
  const totalMin = Math.round(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** 13°20' — one Nakshatra / Yoga span. */
export const NAKSHATRA_SPAN = 360 / 27;
/** 3°20' — one Pada. */
export const PADA_SPAN = 360 / 108;
