/** The colour of the LED strips. */

/** Picked by hand from what each project shows on the monitor. */
export const TINTS: Record<string, string> = {
  'spatial-network': '#5a6bff', 'devil-patrick': '#38b6ff', 'grid-dominion': '#ff4f86', guidely: '#ff2d3a', procurely: '#19d3b0', purecut: '#ff3b30',
  'finding-exoplanets': '#2f6bff', 'ascii-art-web': '#2bff4a', 'net-cat': '#8fd0ff', linearlab: '#43e08a', 'tetris-optimizer': '#ffa04d',
  'real-time-forum': '#8f7bff', 'hht-js': '#1fe0d0', 'the-other-me': '#ffb03a', 'lem-in-3d': '#1fa2ff', 'fils-pay': '#1fd67a',
  'null-pointer-forum': '#c13bff',
};
/** The strips as they glow in the real room. */
export const HOME_TINT = '#8f1cff';

/** A colour as light of a steady brightness, so text on the wall stays readable whatever is on screen. */
export function strips(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
  const k = Math.min(0.135 / (0.2126 * r + 0.7152 * g + 0.0722 * b), 1.05 / Math.max(r, g, b));
  return [r * k, g * k, b * k];
}
