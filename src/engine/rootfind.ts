/**
 * Angle-crossing root finder with a full iteration log.
 *
 * Every Panchanga boundary (Tithi end, Nakshatra change, Sankranti, New Moon) is the moment a
 * monotonically increasing angle θ(t) crosses a target. We bracket the crossing, then refine it
 * with the Illinois variant of regula falsi (secant steps that can never leave the bracket),
 * falling back to bisection if progress stalls. Each iteration is recorded for the 👁 inspector.
 */
import { norm360, wrap180 } from './angles';
import type { RootFindLog, RootIteration } from './trace';
import { SECOND } from './time';

export interface CrossingOptions {
  /** Human label for the log, e.g. "Tithi 7 end". */
  label: string;
  /** Approximate rate of θ in deg/day (used for the first guess and bracket step). */
  rateDegPerDay: number;
  /** Stop when the bracket is narrower than this (days). Default 0.05 s. */
  toleranceDays?: number;
  maxIterations?: number;
}

/**
 * Find the time when `theta(jd)` (degrees, increasing, any wrap) equals `targetDeg` (mod 360),
 * near `guessJd`.
 */
export function findCrossing(
  theta: (jd: number) => number,
  targetDeg: number,
  guessJd: number,
  opts: CrossingOptions,
): { jd: number; log: RootFindLog } {
  const tol = opts.toleranceDays ?? 0.05 * SECOND;
  const maxIter = opts.maxIterations ?? 60;
  const target = norm360(targetDeg);
  const iterations: RootIteration[] = [];
  const residual = (jd: number) => wrap180(theta(jd) - target);

  // 1. Bracket: residual must go from negative to positive. Step ~2° of motion at a time.
  const step = Math.max(2 / opts.rateDegPerDay, 30 * SECOND);
  let a = guessJd - step;
  let b = guessJd + step;
  let fa = residual(a);
  let fb = residual(b);
  let n = 0;
  for (let k = 0; k < 200 && fa > 0; k++) {
    b = a;
    fb = fa;
    a -= step;
    fa = residual(a);
  }
  for (let k = 0; k < 200 && fb < 0; k++) {
    a = b;
    fa = fb;
    b += step;
    fb = residual(b);
  }
  iterations.push({ n: n++, jdUT: a, residualDeg: fa, method: 'bracket' });
  iterations.push({ n: n++, jdUT: b, residualDeg: fb, method: 'bracket' });

  // 2. Illinois regula falsi.
  let side = 0;
  while (b - a > tol && n < maxIter) {
    let c: number;
    let method: RootIteration['method'] = 'illinois';
    if (fb !== fa) c = b - (fb * (b - a)) / (fb - fa);
    else c = (a + b) / 2;
    if (!(c > a && c < b)) {
      c = (a + b) / 2;
      method = 'bisection';
    }
    const fc = residual(c);
    iterations.push({ n: n++, jdUT: c, residualDeg: fc, method });
    if (fc === 0) {
      a = b = c;
      break;
    }
    if (fc < 0) {
      a = c;
      fa = fc;
      if (side === -1) fb /= 2;
      side = -1;
    } else {
      b = c;
      fb = fc;
      if (side === 1) fa /= 2;
      side = 1;
    }
    // Illinois converges on one side; close the bracket using the residual-implied step.
    const lastJd = c;
    const implied = Math.abs(fc) / opts.rateDegPerDay;
    if (implied < tol / 2) {
      a = b = lastJd;
      break;
    }
  }

  const jd = (a + b) / 2;
  const last = iterations[iterations.length - 1];
  const errorDays = a === b ? Math.abs(last.residualDeg) / opts.rateDegPerDay : b - a;
  return {
    jd,
    log: {
      target: opts.label,
      targetDeg: target,
      method: 'bracket + Illinois regula falsi (bisection fallback)',
      iterations,
      converged: errorDays <= tol,
      resultJdUT: jd,
      errorSec: errorDays / SECOND,
    },
  };
}

/**
 * Given θ at `jd`, find the start and end of the current segment of width `span` degrees.
 * Returns the segment index (0-based) plus both root-finder logs.
 */
export function segmentBounds(
  theta: (jd: number) => number,
  jd: number,
  span: number,
  rateDegPerDay: number,
  label: (idx: number, edge: 'start' | 'end') => string,
) {
  const th = norm360(theta(jd));
  const idx = Math.floor(th / span);
  const startDeg = idx * span;
  const endDeg = (idx + 1) * span;
  const start = findCrossing(theta, startDeg, jd - (th - startDeg) / rateDegPerDay, {
    label: label(idx, 'start'),
    rateDegPerDay,
  });
  const end = findCrossing(theta, endDeg, jd + (endDeg - th) / rateDegPerDay, {
    label: label(idx, 'end'),
    rateDegPerDay,
  });
  return { idx, theta: th, startDeg, endDeg, start, end };
}
