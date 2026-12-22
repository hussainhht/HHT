import { describe, expect, it } from 'vitest';
import { offsets, onShow, openings, PACE, positionAt, reelLength, restOf, slide } from './aperture';

const room = { size: 1440, gap: 4, sliver: 14, peek: 45 };
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);

describe('openings', () => {
  it('share the wall equally in the overview', () => {
    const w = openings(0, 5, room);
    expect(new Set(w.map((v) => v.toFixed(3))).size).toBe(1);
  });
  it('leave slivers beside the film on show', () => {
    expect(openings(3, 5, room)).toEqual([14, 14, 1440 - 16 - 56, 14, 14]);
  });
  it('fill the wall at every position, with or without a pointer', () => {
    for (let n = 1; n <= 5; n++)
      for (let p = 0; p <= n; p += 0.13)
        for (const lead of [-1, 0, n - 1]) expect(sum(openings(p, n, room, lead)) + 4 * (n - 1)).toBeCloseTo(1440, 6);
  });
  it('widen the film under the pointer', () => {
    const w = openings(0, 5, room, 2);
    expect(w[2]! / w[0]!).toBeCloseTo(1.35);
  });
  it('move only the two films that trade places', () => {
    const w = openings(2.4, 5, room);
    expect([w[0], w[3], w[4]]).toEqual([14, 14, 14]);
    expect(w[1]).toBeGreaterThan(w[2]!);
  });
  it('start where the previous one and its gap end', () => {
    expect(offsets([10, 20, 30], 4)).toEqual([0, 14, 38]);
  });
});

describe('scroll', () => {
  it('starts on the overview and ends on the last film', () => {
    expect(positionAt(0, 5)).toBe(0);
    expect(positionAt(reelLength(5), 5)).toBe(5);
    expect(positionAt(99, 5)).toBe(5);
  });
  it('never runs backwards', () => {
    let last = -1;
    for (let y = 0; y < reelLength(5); y += 0.01) {
      const p = positionAt(y, 5);
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
  });
  it('holds every film still for a while', () => {
    for (let k = 1; k <= 5; k++) {
      expect(positionAt(restOf(k), 5)).toBe(k);
      expect(positionAt(restOf(k) + PACE.hold - 0.2, 5)).toBe(k);
      expect(onShow(k, 5)).toBe(k - 1);
    }
    expect(onShow(0, 5)).toBe(-1);
  });
});

describe('slide', () => {
  it('centres the focus and never shows an edge', () => {
    expect(slide(300, 1000, 0.5)).toBe(-350);
    expect(slide(300, 1000, 0)).toBe(0);
    expect(slide(300, 1000, 1)).toBe(-700);
    expect(slide(1000, 1000, 0.8)).toBe(0);
  });
});
