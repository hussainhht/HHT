import { describe, expect, it } from 'vitest';
import { momentAt, restsOf } from './director';
import { HOME_TINT, strips, TINTS } from './tint';

const texts = [{ top: 100, bottom: 300 }, { top: 1500, bottom: 5000 }, { top: 6000, bottom: 6300 }, { top: 7400, bottom: 7600 }];

describe('which shot is on', () => {
  const end = 7300;
  const rests = restsOf(texts, 630, 230, end);

  it('starts at the first and ends at the last', () => {
    expect(momentAt(rests, 0)).toMatchObject({ part: 0, way: 0 });
    expect(momentAt(rests, end)).toMatchObject({ part: 3, way: 0, through: 1 });
  });

  it('rests while a text is read', () => {
    expect(momentAt(rests, 900)).toMatchObject({ part: 1, way: 0 });
    expect(momentAt(rests, 4700)).toMatchObject({ part: 1, way: 0 });
    expect(momentAt(rests, (870 + 4770) / 2).through).toBeCloseTo(0.5);
  });

  it('only ever moves forward as the page does', () => {
    let last = 0;
    for (let y = 0; y <= end; y += 10) {
      const { part, way } = momentAt(rests, y);
      expect(part + way).toBeGreaterThanOrEqual(last - 1e-9);
      last = part + way;
    }
    expect(last).toBe(3);
  });

  it('reaches the last part on a page too short for it', () => {
    const short = restsOf(texts, 630, 230, 6500);
    expect(momentAt(short, 6500)).toMatchObject({ part: 3, way: 0 });
  });
});

describe('the colour of the strips', () => {
  const brightness = ([r, g, b]: number[]): number => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;

  it('is equally bright for every project, so words on the wall stay readable', () => {
    for (const hex of [HOME_TINT, ...Object.values(TINTS)]) {
      const light = strips(hex);
      expect(brightness(light), hex).toBeLessThanOrEqual(0.1351);
      expect(Math.max(...light), hex).toBeLessThanOrEqual(1.0501);
      expect(brightness(light), hex).toBeGreaterThan(0.1);
    }
  });

  it('glows at home the way the renders were developed', () => {
    [0.275, 0.0076, 0.98].forEach((v, i) => expect(strips(HOME_TINT)[i]).toBeCloseTo(v, 2));
  });
});
