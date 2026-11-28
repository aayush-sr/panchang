import { describe, expect, it } from 'vitest';
import {
  AYANAMSHA_IDS,
  allAyanamshas,
  ayanamsha,
  ayanamshaDeg,
  jdUT,
  nakshatra,
  nutationLongitude,
  spicaLongitude,
  tithi,
  karana,
  longitudes,
  yoga,
} from '../index';

const J2000 = 2451545.0;
const NOW = jdUT('2026-11-28T12:00:00Z');

describe('Ayanamsha registry', () => {
  it('Lahiri (mean) at J2000 matches the 1956 Calendar Reform Committee definition carried forward', () => {
    const mean = ayanamshaDeg('lahiri', J2000) - nutationLongitude(J2000);
    // 23°15'00.658" + IAU 2006 precession over 43.78 yr = 23°51'42"
    expect(mean).toBeCloseTo(23.8617, 3);
  });

  it('precesses at ≈50.29″/yr between 2000 and 2026', () => {
    const a = ayanamshaDeg('lahiri', J2000) - nutationLongitude(J2000);
    const b = ayanamshaDeg('lahiri', jdUT('2026-01-01T12:00:00Z')) - nutationLongitude(jdUT('2026-01-01T12:00:00Z'));
    const years = (jdUT('2026-01-01T12:00:00Z') - J2000) / 365.25;
    expect(((b - a) * 3600) / years).toBeCloseTo(50.29, 1);
  });

  it('keeps the known degree offsets between models', () => {
    const L = ayanamshaDeg('lahiri', NOW);
    expect(L - ayanamshaDeg('raman', NOW)).toBeCloseTo(1.451, 2); // ≈ 1°27'
    expect(L - ayanamshaDeg('krishnamurti', NOW)).toBeCloseTo(0.1013, 3); // ≈ 6'05"
    expect(ayanamshaDeg('tropical', NOW)).toBe(0);
    // True Chitrapaksha keeps Spica at exactly 180°; Lahiri sits within ~1.5' of it today.
    expect(Math.abs(L - ayanamshaDeg('true-chitra', NOW)) * 60).toBeLessThan(1.5);
  });

  it('True Chitrapaksha places Spica at exactly 180°00′00″ sidereal', () => {
    for (const d of ['1900-01-01', '2000-01-01', '2026-11-28', '2100-06-01']) {
      const jd = jdUT(`${d}T00:00:00Z`);
      const sid = spicaLongitude(jd) - ayanamshaDeg('true-chitra', jd);
      expect(sid).toBeCloseTo(180, 10);
    }
  });

  it('Surya Siddhanta trepidation is ~0 at 499 CE, positive today, and bounded by ±27°', () => {
    expect(Math.abs(ayanamshaDeg('surya-siddhanta', 1903396.8))).toBeLessThan(1e-9);
    const now = ayanamshaDeg('surya-siddhanta', NOW);
    expect(now).toBeGreaterThan(22.5);
    expect(now).toBeLessThan(23.5);
    for (let y = -3000; y <= 9000; y += 250) {
      const v = ayanamshaDeg('surya-siddhanta', J2000 + (y - 2000) * 365.25);
      expect(Math.abs(v)).toBeLessThanOrEqual(27 + 1e-9);
    }
  });

  it('returns a populated trace and delta readout for every system', () => {
    for (const id of AYANAMSHA_IDS) {
      const r = ayanamsha(id, NOW);
      expect(r.trace.steps.length).toBeGreaterThan(0);
      expect(r.value.dms).toMatch(/°\d\d'\d\d\.\d\d"/);
      expect(r.trace.genius?.body).toContain(r.value.dms);
    }
    expect(allAyanamshas(NOW)).toHaveLength(7);
  });
});

describe('Frame invariance (Proof of Genius #3)', () => {
  const ref = tithi(NOW, 'lahiri').value;
  const refK = karana(NOW, 'lahiri').value;

  it.each(AYANAMSHA_IDS)('Tithi and Karana are identical under %s', (id) => {
    const t = tithi(NOW, id).value;
    expect(t.index).toBe(ref.index);
    expect(Math.abs(t.angleDeg - ref.angleDeg)).toBeLessThan(1e-9);
    expect(Math.abs(t.startJd - ref.startJd) * 86400).toBeLessThan(0.01);
    expect(Math.abs(t.endJd - ref.endJd) * 86400).toBeLessThan(0.01);
    const k = karana(NOW, id).value;
    expect(k.number).toBe(refK.number);
  });

  it('Nakshatra shifts by exactly the Ayanamsha delta; Yoga by twice it', () => {
    const a = longitudes(NOW, 'lahiri');
    const b = longitudes(NOW, 'tropical');
    expect(b.moonSidereal - a.moonSidereal).toBeCloseTo(a.ayanamshaDeg, 9);
    const ya = yoga(NOW, 'lahiri').value.angleDeg;
    const yb = yoga(NOW, 'tropical').value.angleDeg;
    expect((yb - ya + 360) % 360).toBeCloseTo(2 * a.ayanamshaDeg, 9);
    // ~24° shift is almost two full Nakshatras
    const na = nakshatra(NOW, 'lahiri').value.index;
    const nb = nakshatra(NOW, 'tropical').value.index;
    expect(na).not.toBe(nb);
  });
});
