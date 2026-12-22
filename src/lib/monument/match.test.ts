import { expect, it } from 'vitest';
import { replay } from './match';

it('replays a deterministic two-sided board with valid first claims', () => {
  const match = replay();
  expect(replay()).toEqual(match);
  const { owner, turn, turns } = match;
  expect(owner).toHaveLength(300);
  expect(turn).toHaveLength(300);
  expect(owner).toEqual(expect.arrayContaining([1, 2]));
  expect(owner.filter((side, i) => side && turn[i] === 0).sort()).toEqual([1, 2]);
  owner.forEach((side, i) => {
    expect([0, 1, 2]).toContain(side);
    expect(Number.isInteger(turn[i])).toBe(true);
    expect(turn[i]).toBeGreaterThanOrEqual(0);
    expect(turn[i]).toBeLessThanOrEqual(turns);
    if (!side) expect(turn[i]).toBe(0);
  });
});
