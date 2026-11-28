import { describe, expect, it } from 'vitest';
import { jdUT } from '../../engine';
import { fromLocalInput, toLocalInput } from '../text';

describe('datetime-local round trip', () => {
  it('round-trips in IST and across a New York DST boundary', () => {
    const jd = jdUT('2026-11-28T17:45:00Z');
    expect(toLocalInput(jd, 'Asia/Kolkata')).toBe('2026-11-28T23:15');
    expect(fromLocalInput('2026-11-28T23:15', 'Asia/Kolkata')!).toBeCloseTo(jd, 6);
    const ny = fromLocalInput('2026-11-01T12:00', 'America/New_York')!; // EST after the switch
    expect(toLocalInput(ny, 'America/New_York')).toBe('2026-11-01T12:00');
    expect(ny).toBeCloseTo(jdUT('2026-11-01T17:00:00Z'), 6);
  });
});
