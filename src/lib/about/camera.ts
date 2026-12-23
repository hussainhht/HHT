/** Where the camera stands and what part of the world fits its frame. Plain numbers, so it can be tested without a GPU. */
export type Vec3 = readonly [number, number, number];
export type Quat = readonly [number, number, number, number];

export interface Shot { pos: number[]; right: number[]; up: number[]; back: number[]; tan: number; shift: number[] }

/** Frame edges are tangents: how far left, right, down and up the frame reaches one metre ahead. */
export interface View { pos: Vec3; turn: Quat; left: number; right: number; bottom: number; top: number }

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (x: number, low = 0, high = 1): number => Math.min(high, Math.max(low, x));
export const ease = (t: number): number => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };

/** Rotation whose columns are right, up and back. */
export function toQuat([rx, ry, rz]: number[], [ux, uy, uz]: number[], [bx, by, bz]: number[]): Quat {
  const [m00, m10, m20, m01, m11, m21, m02, m12, m22] = [rx!, ry!, rz!, ux!, uy!, uz!, bx!, by!, bz!];
  const w = Math.sqrt(Math.max(0, 1 + m00 + m11 + m22)) / 2;
  const x = Math.sign(m21 - m12) * Math.sqrt(Math.max(0, 1 + m00 - m11 - m22)) / 2;
  const y = Math.sign(m02 - m20) * Math.sqrt(Math.max(0, 1 - m00 + m11 - m22)) / 2;
  const z = Math.sign(m10 - m01) * Math.sqrt(Math.max(0, 1 - m00 - m11 + m22)) / 2;
  return [x, y, z, w];
}

/** The three axes back from a rotation: right, up, back. */
export function axes([x, y, z, w]: Quat): [Vec3, Vec3, Vec3] {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ];
}

/** Where a frame that shows `share` of a picture begins, and how much of it is left after moving in. */
const cut = (share: number, focus: number, tight: number): [number, number] => [(1 - share) * focus + (share * (1 - 1 / tight)) / 2, share / tight];

/**
 * Fill a frame of the given proportion with a shot, like `object-fit: cover`; `focus` is what `object-position` would be.
 * `tight` then moves in on the middle of that, which leaves the camera room to lean.
 */
export function frame(shot: Shot, aspect: number, picture: number, focus: readonly [number, number], tight = 1): View {
  const width = 2 * shot.tan;
  const height = width / picture;
  const [x, across] = cut(Math.min(1, aspect / picture), focus[0], tight);
  const [y, down] = cut(Math.min(1, picture / aspect), focus[1], tight);
  const left = (shot.shift[0]! - 0.5 + x) * width;
  const top = shot.shift[1]! * width + height / 2 - y * height;
  return {
    pos: shot.pos as unknown as Vec3,
    turn: toQuat(shot.right, shot.up, shot.back),
    left, right: left + across * width, top, bottom: top - down * height,
  };
}

/** Step sideways, up or forward. Sideways, whatever stands `focus` metres ahead keeps its place in the frame; forward, it grows. */
export function step(view: View, x: number, y: number, forward: number, focus: number): View {
  const [r, u, b] = axes(view.turn);
  const near = focus / (focus - forward);
  return {
    ...view,
    pos: [0, 1, 2].map((i) => view.pos[i]! + r[i]! * x + u[i]! * y - b[i]! * forward) as unknown as Vec3,
    // A sideways step slides the frame back over the subject.
    left: view.left - (x / focus) * near, right: view.right - (x / focus) * near,
    bottom: view.bottom - (y / focus) * near, top: view.top - (y / focus) * near,
  };
}

/** Walk forward without holding on to anything: the whole picture comes closer. */
export function walk(view: View, forward: number): View {
  const back = axes(view.turn)[2];
  return { ...view, pos: view.pos.map((v, i) => v - back[i]! * forward) as unknown as Vec3 };
}

/** Where a height in the picture (0 top, 1 bottom) falls in a frame filled by `frame()`, 0–1 from the top. */
export function heightIn(v: number, aspect: number, picture: number, focus: number, tight = 1): number {
  const [y, down] = cut(Math.min(1, picture / aspect), focus, tight);
  return (v - y) / down;
}

export function between(a: View, b: View, t: number): View {
  let dot = a.turn.reduce((sum, v, i) => sum + v * b.turn[i]!, 0);
  const sign = dot < 0 ? -1 : 1;
  dot = Math.min(1, Math.abs(dot));
  const angle = Math.acos(dot);
  const [p, q] = angle < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
  return {
    pos: a.pos.map((v, i) => mix(v, b.pos[i]!, t)) as unknown as Vec3,
    turn: a.turn.map((v, i) => p * v + q * sign * b.turn[i]!) as unknown as Quat,
    left: mix(a.left, b.left, t), right: mix(a.right, b.right, t), bottom: mix(a.bottom, b.bottom, t), top: mix(a.top, b.top, t),
  };
}

/** Column-major matrix from the world to the screen. */
export function toScreen({ pos, turn, left, right, bottom, top }: View, near = 0.03, far = 30): Float32Array {
  const [r, u, b] = axes(turn);
  const at = (v: Vec3): number => -(v[0] * pos[0] + v[1] * pos[1] + v[2] * pos[2]);
  const rows = [[...r, at(r)], [...u, at(u)], [...b, at(b)]] as const;
  const [sx, sy] = [2 / (right - left), 2 / (top - bottom)];
  const [ox, oy] = [(right + left) / (right - left), (top + bottom) / (top - bottom)];
  const [c, d] = [-(far + near) / (far - near), (-2 * far * near) / (far - near)];
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = [rows[0][i]!, rows[1][i]!, rows[2][i]!];
    out[i * 4] = x * sx + z * ox;
    out[i * 4 + 1] = y * sy + z * oy;
    out[i * 4 + 2] = z * c + (i === 3 ? d : 0);
    out[i * 4 + 3] = -z;
  }
  return out;
}
