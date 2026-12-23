/** Which shot is on at a scroll position, and how far the camera is on its way to the next. */
import { clamp } from './camera';

export interface Rest { from: number; to: number }
export interface Moment {
  part: number;
  /** 0 while resting, then up to 1 at the next part. */
  way: number;
  /** Progress through the part's own text, 0–1. */
  through: number;
}

/**
 * The camera rests while a part's text is being read: from the moment its top comes up past `enter` until its bottom
 * leaves past `leave` (both as distances from the top of the window).
 */
export function restsOf(texts: readonly { top: number; bottom: number }[], enter: number, leave: number, end: number): Rest[] {
  const rests = texts.map(({ top, bottom }) => ({ from: Math.max(0, top - enter), to: Math.max(0, top - enter, bottom - leave) }));
  if (rests[0]) rests[0].from = 0;
  const last = rests.at(-1);
  if (last) {
    // The last part may sit closer to the end of the page than its text would need.
    last.from = Math.min(last.from, end);
    last.to = Math.max(last.from, end);
  }
  for (let i = 1; i < rests.length; i++) rests[i]!.from = Math.max(rests[i]!.from, rests[i - 1]!.to + 1);
  return rests;
}

export function momentAt(rests: readonly Rest[], y: number): Moment {
  let part = 0;
  while (part < rests.length - 1 && y >= rests[part + 1]!.from) part++;
  const { from, to } = rests[part]!;
  const next = rests[part + 1];
  return {
    part,
    way: next && y > to ? clamp((y - to) / (next.from - to)) : 0,
    through: to > from ? clamp((y - from) / (to - from)) : 0.5,
  };
}
