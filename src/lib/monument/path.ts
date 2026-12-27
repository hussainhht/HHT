/**
 * The walk. `t` counts sections of the page: 0 hero, 1 about, 2–7 the six rooms, 8 more builds, 9 the room, 10 contact.
 * The camera behaves like a view camera on a level tripod: it hardly ever tilts, it shifts the lens (sx, sy) instead,
 * so walls stay vertical and the subject can sit beside the text rather than under it.
 *
 * Keys are written in plan coordinates, metres: x right, y into the building, z up (the sea is 0).
 */
import { clamp, tracks, type Key } from './curve';

const CHANNELS = ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'sx', 'sy'] as const;
type Channel = (typeof CHANNELS)[number];
export type Pose = Record<Channel, number>;

const k = (t: number, x: number, y: number, z: number, yaw: number, pitch: number, fov: number, sx: number, sy: number): Key<Channel> => ({
  t, x, y, z, yaw, pitch, fov, sx, sy,
});

/** Section indices, shared with the page. */
export const STOP = { hero: 0, about: 1, spatial: 2, patrick: 3, grid: 4, guidely: 5, purecut: 6, arena: 7, builds: 8, room: 9, contact: 10 } as const;
/** While t is inside [n + HOLD[0], n + HOLD[1]] the camera drifts and the text of section n is up. */
export const HOLD = [0.02, 0.5] as const;
/** The cut to the aerial view happens here, behind the full-bleed picture of the room. */
export const CUT = 9.42;

const WIDE: Key<Channel>[] = [
  k(0, 0, -80, 3.6, 0, 0, 30, 0.19, -0.12),
  k(0.35, 0, -75, 3.4, 0, 0, 30.5, 0.19, -0.12),
  k(1.0, -2.4, -60, 3.0, 0, 0, 37, 0.19, -0.2),
  k(1.5, -3.2, -53, 2.9, 0, 0, 38.5, 0.19, -0.22),
  k(1.78, -4.75, -8, 2.8, 0, 0, 50, 0, -0.16),
  k(1.9, -4.0, 12, 2.8, -4, 0, 54, 0, -0.14),
  k(2.02, -0.6, 25.4, 2.5, 0, 0, 60, 0.14, -0.2),
  k(2.5, -0.2, 27.2, 2.5, 0, 0, 60, 0.14, -0.2),
  k(2.7, 6.6, 36, 3.0, 10, 0, 58, 0, -0.14),
  k(2.86, 1.2, 47, 3.0, 8, 0, 60, 0, -0.12),
  k(3.02, -3.2, 51.0, 3.2, 0, 0, 60, -0.21, -0.14),
  k(3.5, -3.3, 53.0, 3.2, 0, 0, 63, -0.21, -0.14),
  k(3.72, -5.6, 66, 13, 0, -4, 56, 0, -0.06),
  k(3.84, -2, 75, 21, 0, -26, 52, 0, 0),
  k(4.02, 0, 80, 24.4, 0, -42, 50, 0.14, 0),
  k(4.5, 0, 81.6, 23.4, 0, -41.4, 50, 0.14, 0),
  k(4.74, 0, 103, 7.4, 0, -9, 54, 0, -0.04),
  k(4.88, 0, 114.6, 3.1, 0, 0, 56, 0, -0.12),
  k(5.02, 0.6, 119.4, 3.1, 0, 0, 56, -0.13, -0.21),
  k(5.5, 0.2, 121.6, 3.1, 0, 0, 56, -0.13, -0.21),
  k(5.66, 4.4, 137, 3.1, 0, 0, 56, 0, -0.14),
  k(5.78, 4.4, 150, 3.0, 0, 0, 56, 0.02, -0.13),
  k(5.9, 2.2, 165, 2.9, 0, 0, 58, 0.1, -0.15),
  k(6.02, 0.8, 182.6, 2.9, 0, 0, 60, 0.18, -0.17),
  k(6.5, 0.2, 185.8, 2.9, 0, 0, 60, 0.18, -0.17),
  k(6.68, 0, 197, 2.6, 0, 0, 56, 0, -0.1),
  k(6.8, 0, 205, 2.5, 0, 0, 54, 0, -0.06),
  k(6.9, 0, 212.2, 3.0, 0, -2, 55, -0.03, 0),
  k(6.96, 0, 215.4, 5.8, 0, -9, 56, -0.1, 0.05),
  k(7.02, 0, 219, 9.8, 0, -18, 56, -0.2, 0.1),
  k(7.5, 0, 220.6, 10.6, 0, -19, 56, -0.2, 0.1),
  k(7.72, 0, 236, 5.4, 0, -5, 54, 0, 0),
  k(7.87, -0.4, 247.4, 3.1, 0, 0, 50, 0, -0.14),
  k(8.02, -0.8, 253, 3.6, 0, 0, 47.5, -0.17, -0.265),
  k(8.5, -0.6, 257, 3.8, 0, 0, 47.5, -0.17, -0.265),
  k(8.8, -1.9, 276, 12.4, 0, 0, 44, 0, 0),
  k(9, -2.1, 0, 13.9, 0, 0, 40, 0, 0), // y is solved: the pane exactly fills the frame
  k(CUT, -2.1, 0, 13.9, 0, 0, 40, 0, 0),
];

/** Portrait: the plate takes the lower half, so each subject is framed in the upper one. */
const TALL: Record<number, Partial<Pose>> = {
  0: { y: -140, fov: 36, sy: 0.05, z: 4.8 },
  0.35: { y: -132, fov: 36, sy: 0.05, z: 4.6 },
  1.0: { x: -1, y: -98, fov: 44, sy: 0.1 },
  1.5: { x: -1.4, y: -90, fov: 44, sy: 0.1 },
  2.02: { x: 0, sy: 0.09, fov: 88 },
  2.5: { x: 0, sy: 0.09, fov: 88 },
  3.02: { x: -2.45, y: 50.2, fov: 96, sx: -0.08, sy: 0.15 },
  3.5: { x: -2.45, y: 51.4, fov: 98, sx: -0.08, sy: 0.15 },
  4.02: { y: 77, z: 27, pitch: -40, fov: 82, sy: 0.24 },
  4.5: { y: 78.5, z: 26, pitch: -39.5, fov: 82, sy: 0.24 },
  5.02: { x: -2.6, y: 119.4, fov: 84, sy: 0.06 },
  5.5: { x: -2.4, y: 120.6, fov: 84, sy: 0.06 },
  6.02: { x: 0, y: 180.6, fov: 84, sy: 0.1 },
  6.5: { x: 0, y: 183, fov: 84, sy: 0.1 },
  7.02: { y: 216.8, z: 8.2, pitch: -21, fov: 82, sy: 0.18 },
  7.5: { y: 218.2, z: 9, pitch: -22, fov: 82, sy: 0.18 },
  8.02: { x: -0.4, y: 257.6, fov: 80, sy: 0.05 },
  8.5: { x: -0.4, y: 259.4, fov: 80, sy: 0.05 },
};

const FAR = { x: -2.1, z: 13.9, w: 6.4, h: 3.6, y: 296.4 };

/** Distance at which a pane of the tower covers a frame of this shape, as object-fit: cover would. */
function coverDistance(fov: number, aspect: number): number {
  const tan = Math.tan((fov * Math.PI) / 360);
  return Math.min(FAR.h / 2 / tan, FAR.w / 2 / (tan * aspect));
}

export function createPath(aspect: number): (t: number) => Pose {
  const tall = aspect < 0.9;
  const keys = WIDE.map((key) => {
    const next = { ...key };
    if (key.t >= 9) next.y = FAR.y - coverDistance(next.fov, aspect);
    if (tall) {
      // Portrait: the text takes the lower half, so the lens looks up and nothing is pushed sideways.
      if (key.t < 9) {
        const widen = clamp(1.02 / aspect, 1, 1.62);
        next.fov = (Math.atan(Math.tan((key.fov * Math.PI) / 360) * widen) * 360) / Math.PI;
        next.sy = key.sy * 0.4 + (key.t >= 2 ? 0.19 : 0);
      }
      next.sx = 0;
      Object.assign(next, TALL[key.t]);
      // Keep the full inscriptions in frame on taller phones, without backing through a wall.
      if (aspect < 390 / 844 && key.t < 9) {
        const widen = clamp((390 / 844) / aspect, 1, 1.2);
        next.fov = (Math.atan(Math.tan((next.fov * Math.PI) / 360) * widen) * 360) / Math.PI;
      }
    } else if (aspect < 1.35) {
      const widen = 1.35 / aspect;
      if (key.t < 9) next.fov = (Math.atan(Math.tan((key.fov * Math.PI) / 360) * widen) * 360) / Math.PI;
    }
    return next;
  });
  const walk = tracks(keys, CHANNELS);
  const aerial = tracks<Channel>(
    tall
      ? [k(CUT, -72.5, -180.8, 181, 14, -30, 50, -0.076, 0.173), k(10.6, -67.5, -160.6, 169, 14, -30, 50, -0.076, 0.173)]
      : [k(CUT, -122, -96, 108, 32.5, -27, 42, 0.13, 0.015), k(10.6, -114, -102, 98, 31, -25.5, 42, 0.13, 0.015)],
    CHANNELS,
  );
  return (t) => (t < CUT ? walk(t) : aerial(t));
}
