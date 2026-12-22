import { expect, it } from 'vitest';
import { monotone, tracks } from './curve';

it('hits every key without overshooting turns or plateaus', () => {
  const ts = [0, 0.2, 2, 3, 5];
  const vs = [2, 5, 7, 7, -1];
  const sample = monotone(ts, vs);
  expect(ts.map(sample)).toEqual(vs);
  for (let i = 1; i < ts.length; i++) {
    const a = vs[i - 1]!, b = vs[i]!;
    for (let j = 0; j < 100; j++) {
      const v = sample(ts[i - 1]! + (ts[i]! - ts[i - 1]!) * j / 100);
      expect(v).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-12);
      expect(v).toBeLessThanOrEqual(Math.max(a, b) + 1e-12);
    }
  }
});

it('keeps independent channels finite beyond both endpoints', () => {
  const sample = tracks([{ t: 0, x: 1, y: 5 }, { t: 1, x: 3, y: -1 }], ['x', 'y']);
  expect(sample(0.5)).toEqual({ x: 2, y: 2 });
  for (let i = -10; i <= 20; i++) expect(Object.values(sample(i / 10)).every(Number.isFinite)).toBe(true);
});
