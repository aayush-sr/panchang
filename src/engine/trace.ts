/**
 * CalculationTrace: the transparent record every engine function returns alongside its result.
 * It powers the "👁" inspector (pipeline nodes + live arithmetic) and the Genius Telemetry layer
 * (anomaly flags + genius notes). Plain data only, so it can be serialized and rendered anywhere.
 */
import type { Instant } from './time';

export type TraceKind =
  | 'ayanamsha'
  | 'longitudes'
  | 'tithi'
  | 'nakshatra'
  | 'yoga'
  | 'karana'
  | 'vara'
  | 'sunrise'
  | 'sankranti'
  | 'masa'
  | 'new-moon'
  | 'full-moon';

export interface TraceValue {
  key: string;
  label: string;
  value: number | string;
  unit?: string;
  /** Human-readable form, e.g. DMS for angles. */
  display?: string;
}

/** One node in the calculation pipeline, e.g. "Sidereal λ☾ = λ☾ − Ayanamsha". */
export interface TraceStep {
  id: string;
  label: string;
  /** Symbolic formula, e.g. "E = (λ☾ − λ☉) mod 360°". */
  formula?: string;
  /** The same formula with the live numbers plugged in. */
  substituted?: string;
  value: number | string;
  unit?: string;
  display?: string;
}

export interface RootIteration {
  n: number;
  jdUT: number;
  /** Signed angular residual from the target, degrees. */
  residualDeg: number;
  method: 'bracket' | 'illinois' | 'bisection';
}

export interface RootFindLog {
  /** What boundary was being solved for, e.g. "Tithi 7 end (E = 84°)". */
  target: string;
  targetDeg: number;
  method: string;
  iterations: RootIteration[];
  converged: boolean;
  resultJdUT: number;
  /** Final bracket width in seconds: an upper bound on timing error from the solver. */
  errorSec: number;
}

export type AnomalyKind =
  | 'near-perigee'
  | 'near-apogee'
  | 'tithi-compressed'
  | 'tithi-stretched'
  | 'kshaya-tithi'
  | 'vriddhi-tithi'
  | 'adhika-masa'
  | 'kshaya-masa'
  | 'ayanamsha-invariance'
  | 'trepidation-limit';

export interface AnomalyFlag {
  kind: AnomalyKind;
  /** Short, data-backed message suitable for a telemetry badge. */
  message: string;
  data: Record<string, number | string | boolean>;
}

export type GeniusId =
  | 'kepler-tithi'
  | 'self-healing-intercalation'
  | 'frame-invariance'
  | 'nakshatra-grid'
  | 'yoga-sum'
  | 'karana-half-phase'
  | 'sunrise-civil-day'
  | 'precession-tracking';

export interface GeniusNote {
  id: GeniusId;
  title: string;
  /** Technical note with live numbers already filled in. */
  body: string;
}

export interface CalculationTrace {
  kind: TraceKind;
  label: string;
  time: Instant;
  inputs: TraceValue[];
  steps: TraceStep[];
  rootFinds: RootFindLog[];
  anomalies: AnomalyFlag[];
  genius?: GeniusNote;
}

export interface Traced<T> {
  value: T;
  trace: CalculationTrace;
}

export function newTrace(kind: TraceKind, label: string, time: Instant): CalculationTrace {
  return { kind, label, time, inputs: [], steps: [], rootFinds: [], anomalies: [] };
}
