/**
 * Multi-Ayanamsha registry.
 *
 * Ayanamsha = angle from the moving vernal equinox back to the fixed sidereal zero point.
 *   λ_sidereal = λ_tropical − Ayanamsha
 *
 * Modern models are defined by a value at an epoch and carried forward with the IAU 2006
 * general precession in longitude p_A (Capitaine et al. 2003). Because planetary longitudes
 * here are apparent (true equinox of date), nutation in longitude Δψ is added to give the
 * "true" Ayanamsha, matching the Indian Astronomical Ephemeris convention.
 */
import {
  MakeTime,
  RotateVector,
  Rotation_EQJ_ECT,
  SphereFromVector,
  Spherical,
  VectorFromSphere,
} from 'astronomy-engine';
import { formatDMS, norm360, wrap180 } from './angles';
import { nutationLongitude } from './astro';
import { instant, J2000_JD, centuriesTT } from './time';
import { newTrace, type Traced } from './trace';

export type AyanamshaId =
  | 'lahiri'
  | 'true-chitra'
  | 'raman'
  | 'krishnamurti'
  | 'surya-siddhanta'
  | 'yukteswar'
  | 'tropical';

export interface AyanamshaSystem {
  id: AyanamshaId;
  name: string;
  sanskrit: string;
  /** How the value is computed. */
  model: 'epoch+precession' | 'star-anchored' | 'trepidation' | 'zero';
  epochLabel: string;
  formula: string;
  history: string;
}

/** IAU 2006 general precession in longitude, arcseconds, T in Julian centuries TT from J2000. */
export function generalPrecessionArcsec(T: number): number {
  return (
    5028.796195 * T +
    1.1054348 * T ** 2 +
    0.00007964 * T ** 3 -
    0.000023857 * T ** 4 -
    0.0000000383 * T ** 5
  );
}

interface EpochDef {
  epochJd: number;
  valueDeg: number;
}

/** Epoch definitions (mean Ayanamsha at a TT epoch). */
const EPOCHS: Partial<Record<AyanamshaId, EpochDef>> = {
  // Calendar Reform Committee (1956): 23°15'00.658" at 1956-03-21 0h TT, taken literally.
  // (Swiss Ephemeris subtracts a further 16.8″ frame correction; published Indian panchangas such as
  // Drik Panchang match the literal definition — Makar Sankranti 2026 lands at 15:13 IST either way
  // only with this choice, see tests.)
  lahiri: { epochJd: 2435553.5, valueDeg: 23.250182778 },
  // B.V. Raman: zero in 397 CE, 21°00'52" at 1900.0.
  raman: { epochJd: 2415020.0, valueDeg: 21.014444 },
  // K.S. Krishnamurti: 22°21'50" at 1900.0 (zero near 291 CE).
  krishnamurti: { epochJd: 2415020.0, valueDeg: 22.363889 },
  // Sri Yukteswar, The Holy Science (1894): 20°54'36" at the 1894 vernal equinox.
  yukteswar: { epochJd: 2412907.5, valueDeg: 20 + 54 / 60 + 36 / 3600 },
};

export const AYANAMSHA_SYSTEMS: Record<AyanamshaId, AyanamshaSystem> = {
  lahiri: {
    id: 'lahiri',
    name: 'Lahiri (Chitrapaksha)',
    sanskrit: 'Citrāpakṣa',
    model: 'epoch+precession',
    epochLabel: "23°15'00.658\" at 1956-03-21 0h TT",
    formula: 'A(t) = A₀ + p_A(T) − p_A(T₀) + Δψ',
    history:
      "Adopted by the Government of India's Calendar Reform Committee (1955, chaired by Meghnad Saha) for the Rashtriya Panchang. Places Spica (Chitra) close to 180° sidereal.",
  },
  'true-chitra': {
    id: 'true-chitra',
    name: 'True Chitrapaksha',
    sanskrit: 'Satya Citrāpakṣa',
    model: 'star-anchored',
    epochLabel: 'Spica held at exactly 180°00\'00" sidereal at every instant',
    formula: 'A(t) = λ_Spica(t) − 180°',
    history:
      "Anchors the zodiac to the star itself rather than to an epoch value, so the frame follows Spica's own proper motion. Sits about 1′ below Lahiri today: the 1956 definition used older star positions.",
  },
  raman: {
    id: 'raman',
    name: 'B.V. Raman',
    sanskrit: 'Rāman',
    model: 'epoch+precession',
    epochLabel: "21°00'52\" at 1900.0 (zero ≈ 397 CE)",
    formula: 'A(t) = A₀ + p_A(T) − p_A(T₀) + Δψ',
    history:
      'Used by B.V. Raman and much of the South Indian tradition that followed his Astrological Magazine. About 1°27\' smaller than Lahiri.',
  },
  krishnamurti: {
    id: 'krishnamurti',
    name: 'Krishnamurti (KP)',
    sanskrit: 'Kṛṣṇamūrti Paddhati',
    model: 'epoch+precession',
    epochLabel: "22°21'50\" at 1900.0 (zero ≈ 291 CE)",
    formula: 'A(t) = A₀ + p_A(T) − p_A(T₀) + Δψ',
    history:
      "K.S. Krishnamurti's sub-lord system. About 6' smaller than Lahiri, a gap that matters for KP's fine 249-fold subdivisions.",
  },
  'surya-siddhanta': {
    id: 'surya-siddhanta',
    name: 'Surya Siddhanta',
    sanskrit: 'Sūrya Siddhānta',
    model: 'trepidation',
    epochLabel: 'Zero at Kali 3600 (499 CE); oscillates ±27° at 54"/year',
    formula: 'A(t) = triangle wave, amplitude 27°, period 7200 yr, slope 54″/yr',
    history:
      'The classical Siddhantic model (Surya Siddhanta 3.9–12): the equinox librates ±27° about the fixed zero point, 600 oscillations per Mahayuga. Its 54″/yr rate is within 7% of the modern 50.3″/yr.',
  },
  yukteswar: {
    id: 'yukteswar',
    name: 'Sri Yukteswar',
    sanskrit: 'Śrī Yukteśvara',
    model: 'epoch+precession',
    epochLabel: "20°54'36\" at the 1894 vernal equinox",
    formula: 'A(t) = A₀ + p_A(T) − p_A(T₀) + Δψ',
    history:
      'From The Holy Science (1894). Here carried forward with modern IAU precession rather than his 54″/yr, so the frame stays physically consistent.',
  },
  tropical: {
    id: 'tropical',
    name: 'Tropical (Sayana)',
    sanskrit: 'Sāyana',
    model: 'zero',
    epochLabel: 'Always 0°: the zodiac starts at the moving vernal equinox',
    formula: 'A(t) = 0',
    history:
      'The Western zodiac. Included so the dial can show how far the sidereal frames have drifted from the equinox since the two coincided.',
  },
};

export const AYANAMSHA_IDS = Object.keys(AYANAMSHA_SYSTEMS) as AyanamshaId[];

// Spica (α Vir), ICRS J2000 (Hipparcos, van Leeuwen 2007).
const SPICA = {
  raDeg: (13 + 25 / 60 + 11.5794 / 3600) * 15,
  decDeg: -(11 + 9 / 60 + 40.75 / 3600),
  pmRaCosDecMasYr: -42.35,
  pmDecMasYr: -30.67,
};

/** Spica's ecliptic longitude of date (true equinox), degrees. Proper motion applied linearly. */
export function spicaLongitude(jd: number): number {
  const years = (jd - J2000_JD) / 365.25;
  const decDeg = SPICA.decDeg + (SPICA.pmDecMasYr * years) / 3.6e6;
  const raDeg =
    SPICA.raDeg + (SPICA.pmRaCosDecMasYr * years) / 3.6e6 / Math.cos((SPICA.decDeg * Math.PI) / 180);
  const time = MakeTime(jd - J2000_JD);
  const vec = VectorFromSphere(new Spherical(decDeg, raDeg, 1), time);
  const ect = RotateVector(Rotation_EQJ_ECT(time), vec);
  return norm360(SphereFromVector(ect).lon);
}

const SS_EPOCH_JD = 1903396.8; // ≈ 499 CE vernal equinox (Kali 3600), Julian calendar
const SS_YEAR = 365.258756; // Surya Siddhanta sidereal year, days
const SS_RATE = 54 / 3600; // deg/year
const SS_AMPLITUDE = 27;

function suryaSiddhanta(jd: number): number {
  const years = (jd - SS_EPOCH_JD) / SS_YEAR;
  const phase = years * SS_RATE; // degrees travelled along the libration path
  const cycle = 4 * SS_AMPLITUDE; // 108° of travel per full 7200-yr cycle
  const p = ((phase % cycle) + cycle) % cycle;
  if (p <= SS_AMPLITUDE) return p;
  if (p <= 3 * SS_AMPLITUDE) return 2 * SS_AMPLITUDE - p;
  return p - cycle;
}

/** Fast numeric Ayanamsha (degrees) — used inside root finders. */
export function ayanamshaDeg(id: AyanamshaId, jd: number): number {
  switch (id) {
    case 'tropical':
      return 0;
    case 'surya-siddhanta':
      return suryaSiddhanta(jd);
    case 'true-chitra':
      return wrap180(spicaLongitude(jd) - 180);
    default: {
      const def = EPOCHS[id]!;
      const T = centuriesTT(jd);
      const T0 = centuriesTT(def.epochJd);
      return (
        def.valueDeg +
        (generalPrecessionArcsec(T) - generalPrecessionArcsec(T0)) / 3600 +
        nutationLongitude(jd)
      );
    }
  }
}

export interface AyanamshaResult {
  id: AyanamshaId;
  system: AyanamshaSystem;
  valueDeg: number;
  dms: string;
  /** Difference from Lahiri, degrees. */
  deltaFromLahiriDeg: number;
}

export function ayanamsha(id: AyanamshaId, jd: number): Traced<AyanamshaResult> {
  const system = AYANAMSHA_SYSTEMS[id];
  const trace = newTrace('ayanamsha', `Ayanamsha · ${system.name}`, instant(jd));
  const value = ayanamshaDeg(id, jd);
  const lahiri = id === 'lahiri' ? value : ayanamshaDeg('lahiri', jd);

  trace.inputs.push({ key: 'jd', label: 'Julian Day (UT)', value: jd });
  trace.inputs.push({ key: 'system', label: 'System', value: system.name });

  if (system.model === 'epoch+precession') {
    const def = EPOCHS[id]!;
    const T = centuriesTT(jd);
    const T0 = centuriesTT(def.epochJd);
    const pA = generalPrecessionArcsec(T);
    const pA0 = generalPrecessionArcsec(T0);
    const dpsi = nutationLongitude(jd);
    trace.steps.push(
      { id: 'A0', label: 'Epoch value A₀', value: def.valueDeg, unit: '°', display: formatDMS(def.valueDeg) },
      { id: 'T', label: 'T (Julian centuries TT since J2000)', value: T },
      {
        id: 'pA',
        label: 'Precession since epoch p_A(T) − p_A(T₀)',
        formula: 'p_A = 5028.796195″T + 1.1054348″T² + …',
        substituted: `${pA.toFixed(3)}″ − (${pA0.toFixed(3)}″)`,
        value: (pA - pA0) / 3600,
        unit: '°',
        display: formatDMS((pA - pA0) / 3600),
      },
      { id: 'dpsi', label: 'Nutation Δψ', value: dpsi, unit: '°', display: formatDMS(dpsi, 3) },
      { id: 'A', label: 'True Ayanamsha', formula: system.formula, value, unit: '°', display: formatDMS(value) },
    );
  } else if (system.model === 'star-anchored') {
    const lam = spicaLongitude(jd);
    trace.steps.push(
      { id: 'spica', label: 'λ Spica (true ecliptic of date)', value: lam, unit: '°', display: formatDMS(lam) },
      { id: 'A', label: 'True Chitra Ayanamsha', formula: system.formula, substituted: `${lam.toFixed(6)}° − 180°`, value, unit: '°', display: formatDMS(value) },
    );
  } else if (system.model === 'trepidation') {
    const years = (jd - SS_EPOCH_JD) / SS_YEAR;
    trace.steps.push(
      { id: 'years', label: 'Siddhantic years since Kali 3600 (499 CE)', value: years },
      { id: 'travel', label: 'Libration travel = years × 54″', value: years * SS_RATE, unit: '°' },
      { id: 'A', label: 'Trepidation Ayanamsha', formula: system.formula, value, unit: '°', display: formatDMS(value) },
    );
    const yearsToTurn = (SS_AMPLITUDE - value) / SS_RATE;
    if (value > 0 && yearsToTurn < 400) {
      trace.anomalies.push({
        kind: 'trepidation-limit',
        message: `Surya Siddhanta trepidation reverses at +27° in ~${Math.round(yearsToTurn)} years; real precession does not.`,
        data: { yearsToTurn },
      });
    }
  } else {
    trace.steps.push({ id: 'A', label: 'Ayanamsha', formula: 'A = 0', value: 0, unit: '°', display: formatDMS(0) });
  }

  trace.genius = {
    id: 'precession-tracking',
    title: "Tracking Earth's 25,772-year wobble",
    body: `Earth's axis precesses 360° in ≈25,772 years (50.29″/yr). The sidereal zodiac subtracts that drift: today ${system.name} = ${formatDMS(value)}, i.e. the equinox has slid ${(value / NAK).toFixed(2)} Nakshatras back along the stars since the frames coincided.`,
  };

  return {
    value: { id, system, valueDeg: value, dms: formatDMS(value), deltaFromLahiriDeg: value - lahiri },
    trace,
  };
}
const NAK = 360 / 27;

/** All systems at once, for the comparison readout. */
export function allAyanamshas(jd: number): AyanamshaResult[] {
  return AYANAMSHA_IDS.map((id) => ayanamsha(id, jd).value);
}
