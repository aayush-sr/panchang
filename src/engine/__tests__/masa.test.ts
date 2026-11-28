import { describe, expect, it } from 'vitest';
import {
  amantaMonth,
  findNextAdhikaMasa,
  findNextTithiEvent,
  formatLocal,
  getPreset,
  jdUT,
  localParts,
  lunarMonthsBetween,
  monthIn,
  sankrantiNear,
  tithiDays,
} from '../index';

const DELHI = getPreset('new-delhi');
const istDate = (jd: number) => formatLocal(jd, 'Asia/Kolkata').slice(0, 10);

describe('Sankranti', () => {
  it('Makar Sankranti 2026 at 15:13 IST (matches Drik Panchang, Lahiri)', () => {
    const s = sankrantiNear(9, jdUT('2026-01-14T00:00:00Z'), 'lahiri');
    const p = localParts(s.jd, 'Asia/Kolkata');
    expect(`${p.month}-${p.day}`).toBe('1-14');
    expect(Math.abs(p.hour * 60 + p.minute - (15 * 60 + 13))).toBeLessThanOrEqual(2);
    expect(s.log.converged).toBe(true);
  });

  it('switching to Raman (1°27′ smaller Ayanamsha) brings every Sankranti ~1.5 days earlier', () => {
    const l = sankrantiNear(0, jdUT('2026-04-14T00:00:00Z'), 'lahiri').jd;
    const r = sankrantiNear(0, jdUT('2026-04-14T00:00:00Z'), 'raman').jd;
    expect(l - r).toBeGreaterThan(1.4);
    expect(l - r).toBeLessThan(1.6);
  });
});

describe('Adhika Masa (Proof of Genius #2)', () => {
  it('2026: Adhika Jyeshtha, 17 May – 15 Jun (IST), with zero Sankrantis', () => {
    const m = amantaMonth(jdUT('2026-06-01T00:00:00Z'), 'lahiri');
    expect(m.value.isAdhika).toBe(true);
    expect(m.value.name.iast).toBe('Jyeṣṭha');
    expect(m.value.sankrantis).toHaveLength(0);
    expect(istDate(m.value.startJd)).toBe('2026-05-17');
    expect(istDate(m.value.endJd)).toBe('2026-06-15');
    expect(m.trace.anomalies[0].kind).toBe('adhika-masa');
    expect(m.trace.anomalies[0].message).toContain('Zero-Committee Auto-Patch');
  });

  it('2026: the following month is Nija Jyeshtha (same name, one Sankranti)', () => {
    const m = amantaMonth(jdUT('2026-06-20T00:00:00Z'), 'lahiri').value;
    expect(m.isAdhika).toBe(false);
    expect(m.name.iast).toBe('Jyeṣṭha');
    expect(m.sankrantis).toHaveLength(1);
  });

  it('2023: Adhika Shravana, 18 Jul – 16 Aug (IST)', () => {
    const m = amantaMonth(jdUT('2023-08-01T00:00:00Z'), 'lahiri').value;
    expect(m.isAdhika).toBe(true);
    expect(m.name.iast).toBe('Śrāvaṇa');
    expect(istDate(m.startJd)).toBe('2023-07-18');
    expect(istDate(m.endJd)).toBe('2023-08-16');
  });

  it('known Adhika sequence 2020–2029: Ashvina 2020, Shravana 2023, Jyeshtha 2026, Chaitra 2029', () => {
    const adhika = lunarMonthsBetween(jdUT('2020-01-01T00:00:00Z'), jdUT('2030-01-01T00:00:00Z'), 'lahiri').filter((m) => m.isAdhika);
    expect(adhika.map((m) => `${istDate(m.startJd).slice(0, 4)} ${m.name.iast}`)).toEqual([
      '2020 Āśvina',
      '2023 Śrāvaṇa',
      '2026 Jyeṣṭha',
      '2029 Caitra',
    ]);
  });

  it('every normal month has exactly one Sankranti, and a decade holds 7 Adhika months per 19-yr Metonic rate', () => {
    const months = lunarMonthsBetween(jdUT('2000-01-01T00:00:00Z'), jdUT('2038-01-01T00:00:00Z'), 'lahiri');
    for (const m of months) if (!m.isAdhika && !m.isKshaya) expect(m.sankrantis).toHaveLength(1);
    const adhika = months.filter((m) => m.isAdhika).length;
    const kshaya = months.filter((m) => m.isKshaya).length;
    // 38 years ≈ 2 Metonic cycles → 14 intercalations (net of Kshaya)
    expect(adhika - kshaya).toBe(14);
  });

  it('findNextAdhikaMasa jumps from late 2023 to Jyeshtha 2026 (~2.8 yr gap)', () => {
    const m = findNextAdhikaMasa(jdUT('2023-09-01T00:00:00Z'))!;
    expect(m.name.iast).toBe('Jyeṣṭha');
    expect(istDate(m.startJd)).toBe('2026-05-17');
  });

  it('Adhika Masa is frame-sensitive: Raman moves 2026 Adhika from Jyeshtha to Ashadha', () => {
    const m = findNextAdhikaMasa(jdUT('2026-01-01T00:00:00Z'), 'raman')!;
    expect(m.name.iast).toBe('Āṣāḍha');
  });
});

describe('Amanta vs Purnimanta', () => {
  it('2026-11-28 (Krishna Panchami): Kartika in Amanta, Margashirsha in Purnimanta', () => {
    const jd = jdUT('2026-11-28T06:30:00Z');
    expect(monthIn(jd, 'amanta').name.iast).toBe('Kārtika');
    expect(monthIn(jd, 'purnimanta').name.iast).toBe('Mārgaśīrṣa');
  });

  it('Shukla Paksha has the same name in both traditions', () => {
    const jd = jdUT('2026-11-15T06:30:00Z');
    expect(monthIn(jd, 'amanta').name.iast).toBe(monthIn(jd, 'purnimanta').name.iast);
  });

  it('Purnimanta months run Full Moon to Full Moon', () => {
    const m = monthIn(jdUT('2026-11-28T06:30:00Z'), 'purnimanta');
    expect(m.endJd - m.startJd).toBeGreaterThan(29.2);
    expect(m.endJd - m.startJd).toBeLessThan(29.9);
  });
});

describe('Vriddhi and Kshaya Tithi', () => {
  const days = tithiDays(jdUT('2026-01-01T06:00:00Z'), 365, DELHI);

  it('sunrise bookkeeping balances: 365 days + Kshaya − Vriddhi = Tithis elapsed', () => {
    const kshaya = days.filter((d) => d.kshayaTithi).length;
    const vriddhi = days.filter((d) => d.vriddhi).length;
    expect(kshaya).toBeGreaterThan(3);
    expect(vriddhi).toBeGreaterThan(3);
    let advanced = 0;
    for (const d of days) advanced += d.vriddhi ? 0 : d.kshayaTithi ? 2 : 1;
    expect(advanced).toBe(365 - vriddhi + kshaya);
    // ≈ 365 / (29.53/30) Tithis per year
    expect(advanced).toBeGreaterThan(368);
    expect(advanced).toBeLessThan(375);
  });

  it('a Kshaya Tithi starts after one sunrise and ends before the next', () => {
    const k = findNextTithiEvent(jdUT('2026-11-28T06:30:00Z'), 'kshaya', DELHI)!;
    expect(k.value.startJd).toBeGreaterThan(k.value.day.sunrise);
    expect(k.value.endJd).toBeLessThan(k.value.day.nextSunrise);
    expect(k.value.durationHours).toBeLessThan(24);
    expect(k.trace.anomalies[0].kind).toBe('kshaya-tithi');
  });

  it('a Vriddhi Tithi spans two consecutive sunrises', () => {
    const v = findNextTithiEvent(jdUT('2026-11-28T06:30:00Z'), 'vriddhi', DELHI)!;
    expect(v.value.startJd).toBeLessThan(v.value.day.sunrise);
    expect(v.value.endJd).toBeGreaterThan(v.value.day.nextSunrise);
    expect(v.value.durationHours).toBeGreaterThan(24);
  });
});
