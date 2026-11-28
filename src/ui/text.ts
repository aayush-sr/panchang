import type { Name } from '../engine';
import type { Script } from '../state/useObservatory';

export const nm = (n: Name, script: Script) => (script === 'deva' ? n.deva : n.iast);

const pad = (n: number) => String(n).padStart(2, '0');

/** "Sat 28 Nov, 23:14" in the location's zone. */
export function localShort(jd: number, timeZone: string, withSeconds = false): string {
  const d = new Date((jd - 2440587.5) * 86400000);
  const opts: Intl.DateTimeFormatOptions = {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  };
  if (withSeconds) opts.second = '2-digit';
  return new Intl.DateTimeFormat('en-GB', opts).format(d);
}

export function localTime(jd: number, timeZone: string): string {
  const d = new Date((jd - 2440587.5) * 86400000);
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
}

/** Value for <input type="datetime-local"> in the given zone. */
export function toLocalInput(jd: number, timeZone: string): string {
  const d = new Date((jd - 2440587.5) * 86400000);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Parse a datetime-local string as wall time in `timeZone`, returning JD (UT). */
export function fromLocalInput(value: string, timeZone: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const guessMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Correct by the zone offset at the guess (twice, for DST edges).
  let ms = guessMs;
  for (let i = 0; i < 2; i++) {
    const shown = toLocalInput(ms / 86400000 + 2440587.5, timeZone);
    const [, y, mo, d, h, mi] = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(shown)!;
    const shownMs = Date.UTC(+y, +mo - 1, +d, +h, +mi);
    ms += guessMs - shownMs;
  }
  return ms / 86400000 + 2440587.5;
}

export { pad };
