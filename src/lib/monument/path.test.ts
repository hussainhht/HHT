import { expect, it } from 'vitest';
import { createPath } from './path';

it.each([16 / 9, 4 / 3, 1, 390 / 844, 360 / 880])('walks forward with a usable lens at aspect %f', (aspect) => {
  const pose = createPath(aspect);
  let furthest = -Infinity;
  for (let i = 0; i <= 1060; i++) {
    const t = i / 100;
    const p = pose(t);
    expect(Object.values(p).every(Number.isFinite)).toBe(true);
    expect(p.fov).toBeGreaterThan(10);
    expect(p.fov).toBeLessThan(110);
    if (t <= 8.8) {
      expect(p.y, 't=' + t).toBeGreaterThanOrEqual(furthest - 0.05);
      furthest = Math.max(furthest, p.y);
    }
  }
});
