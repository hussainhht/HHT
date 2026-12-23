/**
 * The arithmetic of the featured films: five openings share one wall, and scrolling moves the light between them.
 * Position 0 is the overview (every opening equal); position k is film k open, the others closed to slivers.
 */

export interface Room {
  /** Length to share, in px. */
  size: number;
  /** Wall between two openings. */
  gap: number;
  /** What stays open of a closed film. */
  sliver: number;
  /** How far a closed film opens for a pointer. */
  peek: number;
}

/** Scroll distances in stage heights: how long a film holds still, and how long the next one takes to open. */
export const PACE = { start: 0.08, move: 0.85, hold: 0.55, end: 0.6 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (q: number) => q * q * q * (q * (q * 6 - 15) + 10);

/** Total scroll needed to see n films, in stage heights. */
export function reelLength(n: number): number {
  return n < 1 ? 0 : PACE.start + n * PACE.move + (n - 1) * PACE.hold + PACE.end;
}

/** Where the light stands after scrolling `y` stage heights: whole numbers are films at rest. */
export function positionAt(y: number, n: number): number {
  let left = y - PACE.start;
  for (let k = 0; k < n; k++) {
    if (left <= 0) return k;
    if (left < PACE.move) return k + Math.min(1, smooth(left / PACE.move));
    left -= PACE.move + PACE.hold;
  }
  return n;
}

/** The scroll distance at which film k (1-based) has just come to rest; 0 is the overview. */
export function restOf(k: number): number {
  return k < 1 ? 0 : PACE.start + k * PACE.move + (k - 1) * PACE.hold + 0.12;
}

/** Sizes of the n openings at a whole position. `lead` is the film a pointer rests on. */
function settled(k: number, n: number, { size, gap, sliver, peek }: Room, lead = -1): number[] {
  const free = size - gap * (n - 1);
  if (k === 0) {
    const share = Array.from({ length: n }, (_, i) => (lead < 0 ? 1 : i === lead ? 1.35 : 1));
    const sum = share.reduce((a, b) => a + b, 0);
    return share.map((s) => (free * s) / sum);
  }
  const others = Array.from({ length: n }, (_, i) => (i === k - 1 ? 0 : i === lead ? peek : sliver));
  const open = free - others.reduce((a, b) => a + b, 0);
  return others.map((s, i) => (i === k - 1 ? open : s));
}

/** Sizes at any position. They always add up to the room, so the wall never shows a hole. */
export function openings(p: number, n: number, room: Room, lead = -1): number[] {
  const q = clamp(p, 0, n);
  const from = Math.floor(q);
  const a = settled(from, n, room, lead);
  if (from === q) return a;
  const b = settled(from + 1, n, room);
  return a.map((v, i) => v + (b[i]! - v) * (q - from));
}

/** Start of each opening. */
export function offsets(sizes: readonly number[], gap: number): number[] {
  let at = 0;
  return sizes.map((s) => {
    const start = at;
    at += s + gap;
    return start;
  });
}

/** Film on show: -1 for the overview. */
export function onShow(p: number, n: number): number {
  return p < 0.5 ? -1 : Math.min(n, Math.round(p)) - 1;
}

/** Slide a picture of length `media` behind an opening so that its focus (0–1) sits mid-opening and no edge shows. */
export function slide(opening: number, media: number, focus: number): number {
  return clamp(opening / 2 - focus * media, Math.min(0, opening - media), 0);
}
