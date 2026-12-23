import { describe, expect, it } from 'vitest';
import book from './shots.json';
import { axes, between, frame, heightIn, step, toQuat, toScreen, walk, type Shot, type Vec3, type View } from './camera';

const shots = Object.entries(book.shots) as [string, Shot][];
/** The world point a picture shows at (u, v), `far` metres along the view: what ROOM_VERTEX does. */
const pointAt = (shot: Shot, u: number, v: number, far: number): Vec3 => {
  const x = (u - 0.5 + shot.shift[0]!) * 2 * shot.tan * far;
  const y = ((0.5 - v) / book.aspect + shot.shift[1]!) * 2 * shot.tan * far;
  return [0, 1, 2].map((i) => shot.pos[i]! + shot.right[i]! * x + shot.up[i]! * y - shot.back[i]! * far) as unknown as Vec3;
};
/** Where a world point lands in the frame: 0–1 from the left and from the top. */
const seen = (view: View, [x, y, z]: Vec3): [number, number] => {
  const m = toScreen(view);
  const row = (i: number): number => m[i]! * x + m[i + 4]! * y + m[i + 8]! * z + m[i + 12]!;
  return [(row(0) / row(3) + 1) / 2, (1 - row(1) / row(3)) / 2];
};
const near = (a: readonly number[], b: readonly number[], digits = 3): void => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, digits));

describe.each(shots)('%s', (_, shot) => {
  it('keeps the axes Blender gave it', () => {
    const turned = axes(toQuat(shot.right, shot.up, shot.back));
    [shot.right, shot.up, shot.back].forEach((axis, i) => near(turned[i]!, axis));
  });

  it('shows the picture exactly when the frame has its proportions', () => {
    const view = frame(shot, book.aspect, book.aspect, [0.5, 0.5]);
    for (const [u, v] of [[0, 0], [1, 1], [0.3, 0.8]] as const) near(seen(view, pointAt(shot, u, v, 1.7)), [u, v]);
  });

  it('fills other frames like object-fit: cover', () => {
    // A tall frame keeps the full height and the left edge; a wide one keeps the full width and the top.
    near(seen(frame(shot, 0.8, book.aspect, [0, 0.5]), pointAt(shot, 0.25, 0.5, 2)), [0.5, 0.5]);
    near(seen(frame(shot, 3.2, book.aspect, [0.5, 0]), pointAt(shot, 0.5, 0.25, 2)), [0.5, 0.5]);
  });

  it('never shows more than the picture holds', () => {
    for (const aspect of [0.45, 1, 1.6, 2.4]) for (const focus of [[0, 0], [1, 1], [0.3, 0.6]] as const) {
      const view = frame(shot, aspect, book.aspect, focus, 1.035);
      const whole = frame(shot, book.aspect, book.aspect, [0.5, 0.5]);
      expect(view.left).toBeGreaterThanOrEqual(whole.left - 1e-9);
      expect(view.right).toBeLessThanOrEqual(whole.right + 1e-9);
      expect(view.bottom).toBeGreaterThanOrEqual(whole.bottom - 1e-9);
      expect(view.top).toBeLessThanOrEqual(whole.top + 1e-9);
    }
  });
});

describe('moving', () => {
  const shot = book.shots.desk;
  const view = frame(shot, 1.6, book.aspect, [0.5, 0.5]);

  it('leans around the subject without losing it', () => {
    const leaned = step(view, 0.05, -0.02, 0, 1.41);
    for (const [u, v] of [[0.1, 0.2], [0.9, 0.7]] as const) near(seen(leaned, pointAt(shot, u, v, 1.41)), [u, v]);
    // Something closer than the subject moves the other way.
    expect(seen(leaned, pointAt(shot, 0.5, 0.5, 0.9))[0]).toBeLessThan(0.5);
  });

  it('comes closer by the distance it moves', () => {
    const [u] = seen(step(view, 0, 0, 0.1, 1.41), pointAt(shot, 0.5 - shot.shift[0]! + 0.2, 0.5, 1.41));
    const [before] = [0.5 - shot.shift[0]! + 0.2];
    expect((u - 0.5 + shot.shift[0]!) / (before - 0.5 + shot.shift[0]!)).toBeCloseTo(1.41 / 1.31, 3);
  });

  it('walks closer and makes things larger', () => {
    const closer = walk(view, 0.2);
    const width = (v: View): number => seen(v, pointAt(shot, 0.6, 0.5, 1.4))[0] - seen(v, pointAt(shot, 0.4, 0.5, 1.4))[0];
    expect(width(closer) / width(view)).toBeCloseTo(1.4 / 1.2, 3);
  });

  it('goes from one shot to another and arrives', () => {
    const to = frame(book.shots.tablet, 1.6, book.aspect, [0.5, 0.5]);
    near(between(view, to, 0).pos, view.pos);
    near(between(view, to, 1).pos, to.pos);
    near(between(view, to, 1).turn.map(Math.abs), to.turn.map(Math.abs));
    expect(Math.hypot(...between(view, to, 0.5).turn)).toBeCloseTo(1, 6);
  });

  it('knows how far down the frame a height in the picture falls', () => {
    expect(heightIn(0.5, 1.6, 1.6, 0.3)).toBeCloseTo(0.5);
    expect(heightIn(0.25, 3.2, 1.6, 0)).toBeCloseTo(0.5);
    near([heightIn(0.51, 2, book.aspect, 0.35, 1.035)], [seen(frame(shot, 2, book.aspect, [0.5, 0.35], 1.035), pointAt(shot, 0.5, 0.51, 1.4))[1]]);
  });
});
