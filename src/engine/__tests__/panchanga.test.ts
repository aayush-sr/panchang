import { SearchMoonPhase } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import {
  getPreset,
  jdUT,
  karanaName,
  nextFullMoon,
  nextNewMoon,
  orbitalTelemetry,
  panchanga,
  tithi,
  J2000_JD,
  localParts,
  civilDay,
} from '../index';

const DELHI = getPreset('new-delhi');
const minutes = (a: number, b: number) => Math.abs(a - b) * 1440;

describe('Exact Purnima / Amavasya timestamps', () => {
  it('New Moon of the 2024-04-08 total solar eclipse: 18:21 UTC', () => {
    const nm = nextNewMoon(jdUT('2024-04-07T00:00:00Z'));
    expect(minutes(nm.jd, jdUT('2024-04-08T18:21:00Z'))).toBeLessThan(1.5);
    expect(nm.log.converged).toBe(true);
  });

  it('Full Moon of the 2025-03-14 total lunar eclipse: 06:55 UTC', () => {
    const fm = nextFullMoon(jdUT('2025-03-13T00:00:00Z'));
    expect(minutes(fm.jd, jdUT('2025-03-14T06:55:00Z'))).toBeLessThan(1.5);
  });

  // astronomy-engine's MoonPhase uses the Sun's geometric longitude; ours is apparent (includes the
  // 20.5″ annual aberration, as almanacs do). That shifts each syzygy by 20.5″ / (dE/dt) ≈ 35–50 s.
  it('agrees with astronomy-engine SearchMoonPhase to within the solar-aberration offset (< 60 s)', () => {
    let jd = jdUT('2026-01-01T00:00:00Z');
    for (let i = 0; i < 13; i++) {
      const ours = nextNewMoon(jd).jd;
      const theirs = SearchMoonPhase(0, jd - J2000_JD, 40)!.ut + J2000_JD;
      expect(Math.abs(ours - theirs) * 86400).toBeLessThan(60);
      const fOurs = nextFullMoon(jd).jd;
      const fTheirs = SearchMoonPhase(180, jd - J2000_JD, 40)!.ut + J2000_JD;
      expect(Math.abs(fOurs - fTheirs) * 86400).toBeLessThan(60);
      jd = ours + 1;
    }
  });

  it('Tithi 15 ends exactly at Full Moon and Tithi 30 at New Moon', () => {
    const fm = nextFullMoon(jdUT('2026-11-01T00:00:00Z')).jd;
    const t15 = tithi(fm - 0.2).value;
    expect(t15.index).toBe(15);
    expect(Math.abs(t15.endJd - fm) * 86400).toBeLessThan(0.5);
    const nm = nextNewMoon(jdUT('2026-11-01T00:00:00Z')).jd;
    const t30 = tithi(nm - 0.2).value;
    expect(t30.index).toBe(30);
    expect(Math.abs(t30.endJd - nm) * 86400).toBeLessThan(0.5);
  });
});

describe('Root finder', () => {
  it('converges to sub-0.1 s with a logged iteration history', () => {
    const t = tithi(jdUT('2026-11-28T12:00:00Z'));
    for (const log of t.trace.rootFinds) {
      expect(log.converged).toBe(true);
      expect(log.errorSec).toBeLessThan(0.1);
      expect(log.iterations.length).toBeGreaterThanOrEqual(3);
      expect(log.iterations.length).toBeLessThan(20);
      expect(Math.abs(log.iterations.at(-1)!.residualDeg)).toBeLessThan(1e-5);
    }
  });
});

describe("Orbital velocity and Tithi duration swings (Kepler's 2nd law)", () => {
  const year: { hours: number; speed: number }[] = [];
  let jd = jdUT('2026-01-01T00:00:00Z');
  while (jd < jdUT('2027-01-01T00:00:00Z')) {
    const t = tithi(jd).value;
    const mid = (t.startJd + t.endJd) / 2;
    year.push({ hours: t.durationHours, speed: orbitalTelemetry(mid).moonSpeed });
    jd = t.endJd + 0.01;
  }
  const hours = year.map((y) => y.hours);
  const min = Math.min(...hours);
  const max = Math.max(...hours);

  it('2026 has ~372 Tithis averaging 23h37m (= synodic month / 30)', () => {
    expect(year.length).toBeGreaterThan(365);
    expect(year.length).toBeLessThan(380);
    const mean = hours.reduce((a, b) => a + b, 0) / hours.length;
    expect(mean).toBeCloseTo((29.530589 / 30) * 24, 1);
  });

  it('Tithis swing from ~20h to ~26h45m — a 6.5+ hour spread', () => {
    expect(min).toBeGreaterThan(19.5);
    expect(min).toBeLessThan(20.5);
    expect(max).toBeGreaterThan(26.3);
    expect(max).toBeLessThan(27.2);
    expect(max - min).toBeGreaterThan(6.5);
  });

  it('short Tithis coincide with a fast Moon and long Tithis with a slow Moon', () => {
    const fast = year.find((y) => y.hours === min)!;
    const slow = year.find((y) => y.hours === max)!;
    expect(fast.speed).toBeGreaterThan(14.5);
    expect(slow.speed).toBeLessThan(12.2);
  });

  it('flags perigee compression in the trace', () => {
    // 2026-11-28: Moon ~365,000 km, Tithi ≈ 21h17m
    const t = tithi(jdUT('2026-11-28T12:00:00Z'));
    expect(t.trace.anomalies.map((a) => a.kind)).toContain('near-perigee');
    expect(t.trace.genius?.id).toBe('kepler-tithi');
  });
});

describe('Five limbs on a reference day (2026-11-28, New Delhi, Lahiri)', () => {
  const p = panchanga(jdUT('2026-11-28T06:30:00Z'), { ayanamsha: 'lahiri', location: DELHI });

  it('Krishna Panchami, Punarvasu (turning Pushya later that day), Shanivara', () => {
    expect(p.tithi.value.index).toBe(20);
    expect(p.tithi.value.paksha).toBe('krishna');
    expect(p.tithi.value.pakshaTithi).toBe(5);
    expect(p.nakshatra.value.name.iast).toBe('Punarvasu');
    expect(p.nakshatra.value.endJd - p.jd).toBeLessThan(1);
    expect(p.vara.value.name.en).toBe('Saturday');
  });

  it('limb arithmetic matches the defining formulas', () => {
    const L = p.longitudes;
    expect(p.tithi.value.index).toBe(Math.floor(L.elongation / 12) + 1);
    expect(p.nakshatra.value.index).toBe(Math.floor(L.moonSidereal / (40 / 3)) + 1);
    expect(p.yoga.value.index).toBe(Math.floor(((L.sunSidereal + L.moonSidereal) % 360) / (40 / 3)) + 1);
    expect(p.karana.value.number).toBe(Math.floor(L.elongation / 6) + 1);
    expect(p.nakshatra.value.pada).toBeGreaterThanOrEqual(1);
    expect(p.nakshatra.value.pada).toBeLessThanOrEqual(4);
  });

  it('every limb carries a start ≤ now < end and a trace', () => {
    for (const limb of [p.tithi, p.nakshatra, p.yoga, p.karana]) {
      expect(limb.value.startJd).toBeLessThanOrEqual(p.jd);
      expect(limb.value.endJd).toBeGreaterThan(p.jd);
      expect(limb.trace.steps.length).toBeGreaterThan(1);
      expect(limb.trace.rootFinds).toHaveLength(2);
    }
  });
});

describe('Karana mapping', () => {
  it('1 Kimstughna, 8×7 movable, then Shakuni, Chatushpada, Naga', () => {
    expect(karanaName(1).name.iast).toBe('Kiṃstughna');
    expect(karanaName(2).name.iast).toBe('Bava');
    expect(karanaName(8).name.iast).toBe('Viṣṭi (Bhadrā)');
    expect(karanaName(9).name.iast).toBe('Bava');
    expect(karanaName(57).name.iast).toBe('Viṣṭi (Bhadrā)');
    expect(karanaName(58).name.iast).toBe('Śakuni');
    expect(karanaName(59).name.iast).toBe('Catuṣpāda');
    expect(karanaName(60).name.iast).toBe('Nāga');
  });
});

describe('Sunrise and the civil day', () => {
  it('New Delhi sunrise on 2026-01-01 is ≈07:14 IST and on 2026-06-21 ≈05:24 IST', () => {
    const jan = civilDay(DELHI, jdUT('2026-01-01T06:00:00Z')).value.sunrise;
    let p = localParts(jan, DELHI.timeZone);
    expect(p.hour * 60 + p.minute).toBeGreaterThanOrEqual(7 * 60 + 12);
    expect(p.hour * 60 + p.minute).toBeLessThanOrEqual(7 * 60 + 16);
    const jun = civilDay(DELHI, jdUT('2026-06-21T06:00:00Z')).value.sunrise;
    p = localParts(jun, DELHI.timeZone);
    expect(p.hour * 60 + p.minute).toBeGreaterThanOrEqual(5 * 60 + 22);
    expect(p.hour * 60 + p.minute).toBeLessThanOrEqual(5 * 60 + 26);
  });

  it('before sunrise the Vara is still the previous day', () => {
    // 2026-11-28 05:00 IST (Saturday on the wall clock) is still Shukravara until Suryodaya.
    const p = panchanga(jdUT('2026-11-27T23:30:00Z'), { ayanamsha: 'lahiri', location: DELHI });
    expect(p.vara.value.name.en).toBe('Friday');
  });
});
