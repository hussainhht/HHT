import { expect, it } from 'vitest';
import { lightAt } from './hours';

it.each([0, 0.5, 1])('keeps lighting finite and bounded at day mix %f', (day) => {
  for (let i = 0; i <= 212; i++) {
    const light = lightAt(i / 20, day);
    expect(Object.values(light).flat().every(Number.isFinite)).toBe(true);
    for (const value of Object.values(light)) {
      if (Array.isArray(value)) expect(value.every((c) => c >= 0 && c <= 1)).toBe(true);
    }
    expect(light.exposure).toBeGreaterThan(0);
    expect(light.stars).toBeLessThanOrEqual(1);
    expect([light.sun, light.sky, light.bounce, light.lamp, light.fog, light.stars].every((v) => v >= 0 && v < 20)).toBe(true);
  }
  expect(lightAt(-1, day)).toEqual(lightAt(0, day));
  expect(lightAt(12, day)).toEqual(lightAt(10.6, day));
});

it('clamps theme interpolation', () => {
  expect(lightAt(3, -1)).toEqual(lightAt(3, 0));
  expect(lightAt(3, 2)).toEqual(lightAt(3, 1));
});
