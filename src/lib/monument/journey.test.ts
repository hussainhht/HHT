import { expect, it } from 'vitest';
import { scrollFor, stopAt } from './journey';

it('maps uneven sections monotonically in both directions', () => {
  const tops = [12, 150, 175, 971];
  let previous = 0;
  for (let i = 0; i <= 300; i++) {
    const y = scrollFor(tops, i / 100);
    expect(y).toBeGreaterThan(previous);
    expect(stopAt(tops, y)).toBeCloseTo(i / 100);
    previous = y;
  }
  expect(scrollFor(tops, 1.5)).toBe(162.5);
  expect([stopAt(tops, -1), stopAt(tops, 999)]).toEqual([0, 3]);
  expect([scrollFor(tops, -1), scrollFor(tops, 4)]).toEqual([12, 971]);
});

it('handles missing and coincident sections', () => {
  for (const tops of [[], [12]]) {
    expect(stopAt(tops, 20)).toBe(0);
    expect(scrollFor(tops, 2)).toBe(tops[0] ?? 0);
  }
  const tops = [0, 10, 10, 20];
  expect(stopAt(tops, 10)).toBe(2);
  expect(scrollFor(tops, 1.5)).toBe(10);
  expect(stopAt([0, 0], 0)).toBe(1);
});
