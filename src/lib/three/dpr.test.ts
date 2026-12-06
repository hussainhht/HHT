import { describe, expect, it } from 'vitest';
import { clampDpr, DPR_MAX_COARSE, DPR_MAX_FINE } from './dpr';

describe('clampDpr', () => {
  it('clamps fine pointers to 1.75', () => {
    expect(clampDpr(3, false)).toBe(DPR_MAX_FINE);
    expect(clampDpr(1.5, false)).toBe(1.5);
  });
  it('clamps coarse pointers to 1.25', () => {
    expect(clampDpr(3, true)).toBe(DPR_MAX_COARSE);
    expect(clampDpr(1, true)).toBe(1);
  });
  it('falls back to 1 for nonsense', () => {
    expect(clampDpr(Number.NaN, false)).toBe(1);
    expect(clampDpr(0, true)).toBe(1);
  });
});
