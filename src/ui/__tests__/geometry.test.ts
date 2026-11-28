import { describe, expect, it } from 'vitest';
import { DIAL, illuminatedFraction, moonLitPath, polar, sectorPath } from '../geometry';

describe('dial geometry', () => {
  it('puts 0° on the left and 90° at the bottom (CCW, y-down)', () => {
    const [x0, y0] = polar(0, 100);
    expect(x0).toBeCloseTo(DIAL.c - 100);
    expect(y0).toBeCloseTo(DIAL.c);
    const [x90, y90] = polar(90, 100);
    expect(x90).toBeCloseTo(DIAL.c);
    expect(y90).toBeCloseTo(DIAL.c + 100);
  });

  it('uses the large-arc flag only for sectors wider than 180°', () => {
    expect(sectorPath(0, 30, 10, 20)).toContain(' 0 0 0 ');
    expect(sectorPath(0, 200, 10, 20)).toContain(' 0 1 0 ');
    expect(sectorPath(350, 10, 10, 20)).toContain(' 0 0 0 '); // wraps through 0°
  });

  it('Moon phase: new is empty, quarter is half lit, full is fully lit', () => {
    expect(moonLitPath(0, 10)).toBe('');
    expect(illuminatedFraction(90)).toBeCloseTo(0.5);
    expect(illuminatedFraction(180)).toBeCloseTo(1);
    expect(moonLitPath(45, 10)).toMatch(/ 0 0 0 0,-10 Z$/); // crescent: terminator bulges sunward
    expect(moonLitPath(135, 10)).toMatch(/ 0 0 1 0,-10 Z$/); // gibbous: bulges away
    expect(moonLitPath(315, 10)).toBe(moonLitPath(45, 10)); // waning mirrors waxing shape
  });
});
