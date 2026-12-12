import { describe, expect, test } from '@jest/globals';
import { project, rubberband, springConfig } from '../src/lib/motion';

describe('Pružiny a gesta', () => {
  test('kritické tlumení: damping = 2·√(stiffness·mass)', () => {
    const c = springConfig(0.4, 1);
    expect(c.damping).toBeCloseTo(2 * Math.sqrt(c.stiffness * c.mass), 6);
  });
  test('kratší odezva = tužší pružina', () => {
    expect(springConfig(0.2).stiffness).toBeGreaterThan(springConfig(0.5).stiffness);
  });
  test('setrvačnost: nulová rychlost nikam nedohodí, směr se zachová', () => {
    expect(project(0)).toBe(0);
    expect(project(1000)).toBeGreaterThan(0);
    expect(project(-1000)).toBeCloseTo(-project(1000), 6);
  });
  test('gumový odpor nikdy nepřekročí rozměr a roste monotónně', () => {
    const dim = 600;
    let prev = 0;
    for (const o of [10, 100, 1000, 100000]) {
      const r = rubberband(o, dim);
      expect(r).toBeGreaterThan(prev);
      expect(r).toBeLessThan(dim);
      prev = r;
    }
    expect(rubberband(-100, dim)).toBeCloseTo(-rubberband(100, dim), 6);
  });
});
