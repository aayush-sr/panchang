import { describe, expect, it } from 'vitest';
import { AYANAMSHA_IDS, getPreset, jdUT, panchanga } from '../../engine';
import { animatedAyanamsha, buildTelemetry, compareFrames, liveProgress, SnapshotCache, visibleEvents } from '../derive';

const JD = jdUT('2026-11-28T12:00:00Z');
const loc = getPreset('ujjain');

describe('SnapshotCache', () => {
  it('matches the uncached engine', () => {
    const s = new SnapshotCache().compute(JD, 'lahiri', loc);
    const p = panchanga(JD, { ayanamsha: 'lahiri', location: loc });
    expect(s.tithi.value.index).toBe(p.tithi.value.index);
    expect(s.nakshatra.value.index).toBe(p.nakshatra.value.index);
    expect(s.yoga.value.index).toBe(p.yoga.value.index);
    expect(s.karana.value.number).toBe(p.karana.value.number);
    expect(s.vara.value.index).toBe(p.vara.value.index);
  });

  it('stays correct while scrubbing across limb boundaries', () => {
    const cache = new SnapshotCache();
    for (let i = 0; i < 200; i++) {
      const jd = JD + i * 0.11;
      const s = cache.compute(jd, 'lahiri', loc);
      expect(s.tithi.value.index).toBe(Math.floor(s.L.elongation / 12) + 1);
      expect(s.nakshatra.value.index).toBe(Math.floor(s.L.moonSidereal / (40 / 3)) + 1);
      expect(jd).toBeGreaterThanOrEqual(s.vara.value.day.sunrise);
      expect(jd).toBeLessThan(s.vara.value.day.nextSunrise);
      expect(liveProgress(s, 'tithi')).toBeGreaterThanOrEqual(0);
      expect(liveProgress(s, 'tithi')).toBeLessThanOrEqual(1);
    }
  });

  it('recomputes Ayanamsha-dependent limbs when the frame changes', () => {
    const cache = new SnapshotCache();
    const a = cache.compute(JD, 'lahiri', loc);
    const b = cache.compute(JD, 'tropical', loc);
    expect(b.nakshatra.value.index).not.toBe(a.nakshatra.value.index);
    expect(b.tithi.value.index).toBe(a.tithi.value.index);
  });
});

describe('Frame switch', () => {
  it.each(AYANAMSHA_IDS)('Lahiri → %s keeps elongation invariant', (to) => {
    const sw = compareFrames(JD, 'lahiri', to);
    expect(sw.elongError).toBeLessThan(1e-9);
    expect(sw.moonSidFrom - sw.moonSidTo).toBeCloseTo(sw.deltaA, 6);
  });

  it('dial animation eases from the old Ayanamsha to the new one', () => {
    const sw = compareFrames(JD, 'lahiri', 'tropical', 1000);
    expect(animatedAyanamsha(JD, 'tropical', sw, 1000)).toBeCloseTo(sw.deltaA * -1, 9);
    expect(animatedAyanamsha(JD, 'tropical', sw, 5000)).toBe(0);
  });

  it('produces an invariance telemetry badge', () => {
    const s = new SnapshotCache().compute(JD, 'tropical', loc);
    const ev = buildTelemetry(s, compareFrames(JD, 'lahiri', 'tropical'));
    expect(ev[0].id).toBe('invariance');
    expect(ev[0].text).toContain('ΔE = 0.000000°');
  });

  it('depth mode filters telemetry', () => {
    const s = new SnapshotCache().compute(JD, 'lahiri', loc);
    const ev = buildTelemetry(s);
    expect(visibleEvents(ev, 'beginner').length).toBeLessThan(visibleEvents(ev, 'scholar').length);
  });
});
