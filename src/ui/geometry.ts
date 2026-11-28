/**
 * Dial geometry. Ecliptic longitude λ increases counter-clockwise with 0° on the left,
 * the classical horoscope orientation. Screen y points down.
 */
export const DIAL = {
  size: 1000,
  c: 500,
  scaleOuter: 492,
  scaleInner: 476,
  rashiOuter: 470,
  rashiInner: 398,
  nakOuter: 398,
  nakInner: 330,
  sunR: 292,
  moonR: 250,
  tithiOuter: 214,
  tithiInner: 176,
  earthR: 26,
} as const;

const RAD = Math.PI / 180;

/** Screen angle (math convention, CCW from +x) for ecliptic longitude λ. */
export const screenAngle = (lambda: number): number => 180 + lambda;

export function polar(lambda: number, r: number, c: number = DIAL.c): [number, number] {
  const a = screenAngle(lambda) * RAD;
  return [c + r * Math.cos(a), c - r * Math.sin(a)];
}

const f = (n: number) => Number(n.toFixed(2));

/**
 * Annular sector from λ1 to λ2 (CCW, λ2 > λ1 after unwrapping), between radii r0 < r1.
 */
export function sectorPath(l1: number, l2: number, r0: number, r1: number): string {
  let span = l2 - l1;
  while (span < 0) span += 360;
  if (span >= 359.999) span = 359.999;
  const large = span > 180 ? 1 : 0;
  const [ax, ay] = polar(l1, r1);
  const [bx, by] = polar(l1 + span, r1);
  const [cx, cy] = polar(l1 + span, r0);
  const [dx, dy] = polar(l1, r0);
  // CCW on screen with y-down = sweep-flag 0.
  return `M${f(ax)},${f(ay)} A${r1},${r1} 0 ${large} 0 ${f(bx)},${f(by)} L${f(cx)},${f(cy)} A${r0},${r0} 0 ${large} 1 ${f(dx)},${f(dy)} Z`;
}

/** Open arc along radius r from λ1 to λ2 (CCW). */
export function arcPath(l1: number, l2: number, r: number): string {
  let span = l2 - l1;
  while (span < 0) span += 360;
  if (span >= 359.999) span = 359.999;
  const [ax, ay] = polar(l1, r);
  const [bx, by] = polar(l1 + span, r);
  return `M${f(ax)},${f(ay)} A${r},${r} 0 ${span > 180 ? 1 : 0} 0 ${f(bx)},${f(by)}`;
}

/** Radial tick at λ from r0 to r1. */
export function tick(lambda: number, r0: number, r1: number) {
  const [x1, y1] = polar(lambda, r0);
  const [x2, y2] = polar(lambda, r1);
  return { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2) };
}

/**
 * Lit portion of a Moon disk of radius r centred on the origin, bright limb toward +x.
 * Elongation E (deg) sets the phase: 0 new, 90 quarter, 180 full.
 * Illuminated fraction k = (1 − cos E) / 2; the terminator is an ellipse of semi-axis r·|cos E|.
 */
export function moonLitPath(E: number, r: number): string {
  const e = E > 180 ? 360 - E : E;
  const c = Math.cos(e * RAD);
  const a = Math.abs(c) * r;
  if (e < 0.5) return '';
  // Right half-limb from top to bottom, then the terminator back to the top.
  const sweep = c > 0 ? 0 : 1;
  return `M0,${-r} A${r},${r} 0 0 1 0,${r} A${f(a)},${r} 0 0 ${sweep} 0,${-r} Z`;
}

export const illuminatedFraction = (E: number): number => (1 - Math.cos(E * RAD)) / 2;

/** SVG rotate() angle that turns +x toward the Sun at ecliptic longitude λ☉. */
export const sunwardRotation = (sunLambda: number): number => -screenAngle(sunLambda);
