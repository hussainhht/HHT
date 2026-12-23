/** How each shot is framed on the page, and how the camera moves while it is on. */
import { frame, heightIn, step, type Shot, type View } from './camera';
import book from './shots.json';

export type ShotName = keyof typeof book.shots;
export const PICTURE = book.aspect;
export const shotOf = (name: ShotName): Shot => book.shots[name];

/** Matches --opening in about.css. */
export const OPENING = 0.58;
/** How much closer than the frame needs, so the camera has room to lean. The first still in about.css has the same scale. */
const TIGHT = 1.06;

interface Setup {
  /** What stays in view when the frame is narrower or lower than the picture: wide windows, close-up openings, phones. */
  focus: readonly [number, number];
  upright: readonly [number, number];
  /** Metres to the subject, and how far the camera drifts while its text is read: sideways, up, forward. */
  far: number;
  drift: readonly [number, number, number];
  /** Seen through an opening on the left, with the words beside it. */
  framed?: boolean;
  /** Where the bare wall ends, 0–1 down the picture: words on it have to be above this. */
  wall?: number;
}
/** From here to there the camera walks. Every other shot slides in over the one before. */
export const WALKS = new Set(['wide>desk']);
export const SETUP: Record<ShotName, Setup> = {
  wide: { focus: [0.5, 0], upright: [0.43, 0], far: 4.2, drift: [0, 0, 0.16], wall: 0.47 },
  desk: { focus: [0.06, 0.35], upright: [0.1, 0.3], far: 1.41, drift: [0.02, 0, 0.03], wall: 0.51 },
  tablet: { focus: [0.02, 0.5], upright: [0.02, 0.5], far: 0.52, drift: [0.018, 0, 0.012], framed: true },
  reboot: { focus: [0.14, 0.5], upright: [0.16, 0.5], far: 0.58, drift: [-0.012, 0.012, 0.03], framed: true },
  name: { focus: [0.3, 0.6], upright: [0.34, 0.6], far: 0.5, drift: [0.018, 0, 0.02], framed: true },
  shelf: { focus: [0.3, 0.5], upright: [0.21, 0.5], far: 1, drift: [0.02, -0.02, 0], framed: true },
};

/** The view while a text is read: `through` it from 0 to 1, with the pointer pulling the camera a little (-1 to 1). */
export function viewFrom(name: ShotName, through: number, aspect: number, upright: boolean, lean = { x: 0, y: 0 }): View {
  const { focus, upright: tall, far, drift } = SETUP[name];
  const view = frame(shotOf(name), aspect, PICTURE, upright ? tall : focus, TIGHT);
  const p = through - 0.5;
  return step(view, drift[0] * p + lean.x * far * 0.012, drift[1] * p + lean.y * far * 0.008, drift[2] * through, far);
}

/** How far down the frame the bare wall ends, 0–1, for shots with words on the wall. */
export function wallOf(name: ShotName, aspect: number): number | undefined {
  const { wall, focus } = SETUP[name];
  return wall && heightIn(wall, aspect, PICTURE, focus[1], TIGHT);
}
