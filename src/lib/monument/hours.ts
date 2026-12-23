/**
 * The hours of the day. The dark theme walks from sunset into the night, the light theme from morning into late afternoon,
 * and the theme switch travels between the two. Same clock as the path: `t` counts sections.
 */
import { tracks, type Key } from './curve';

const NUMBERS = ['az', 'el', 'sun', 'sky', 'bounce', 'lamp', 'stars', 'fog', 'exposure', 'glowK'] as const;
type N = (typeof NUMBERS)[number];
const COLORS = ['sunC', 'skyC', 'zenith', 'mid', 'horizon', 'glowC', 'deep', 'pool'] as const;
type C = (typeof COLORS)[number];
type Hour = { t: number } & Record<N, number> & Record<C, string>;
export type RGB = [number, number, number];
export type Light = Record<N, number> & Record<C, RGB>;

export function linear(hex: string): RGB {
  const v = (i: number) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [v(1), v(3), v(5)];
}

const dusk: Hour = {
  t: 0, az: 58, el: 14, sun: 2.1, sky: 0.5, bounce: 2.2, lamp: 0.34, stars: 0.16, fog: 0.0019, exposure: 1, glowK: 0.25,
  sunC: '#FFD0AC', skyC: '#A9839C', zenith: '#1A0A18', mid: '#6E1E34', horizon: '#CB7460', glowC: '#FF8A5C', deep: '#1B0C14', pool: '#1D8C92',
};
const night: Hour = {
  t: 4, az: 34, el: 40, sun: 0.95, sky: 0.46, bounce: 1.2, lamp: 0.9, stars: 0.85, fog: 0.0024, exposure: 1.1, glowK: 0,
  sunC: '#B9BEF2', skyC: '#7D78A8', zenith: '#07070F', mid: '#130E1F', horizon: '#3B1C31', glowC: '#000000', deep: '#0D0A14', pool: '#166F86',
};
const DARK: Hour[] = [
  dusk,
  { ...dusk, t: 1.2, el: 11, az: 54, horizon: '#BF6657', mid: '#621A30', lamp: 0.42 },
  { ...dusk, t: 2.2, el: 9, az: 40, sun: 1.8, sky: 0.46, lamp: 0.66, stars: 0.35, mid: '#4C1829', horizon: '#C4625A', zenith: '#130813' },
  { ...dusk, t: 3.1, el: 7, az: 34, sun: 0.8, sky: 0.42, lamp: 0.84, stars: 0.55, sunC: '#FF9A72', skyC: '#8E7AA6', mid: '#2A1530', horizon: '#934055', zenith: '#0B0914' },
  { ...night, t: 3.62, el: 9, sun: 0.02, horizon: '#5F2B45', mid: '#1B1128' },
  night,
  { ...night, t: 5, el: 44, az: 50 },
  { ...night, t: 6, az: 30 },
  { ...night, t: 7.2, az: 52, el: 32, sun: 1.1, horizon: '#7A3247', mid: '#26142C' },
  { ...night, t: 8, lamp: 1, stars: 1, az: 64, el: 30, sun: 1.25 },
  { ...night, t: 9.4, lamp: 1.1, sun: 1.9, sky: 1, stars: 1, az: 66, el: 30, exposure: 1.4, fog: 0.0009 },
  { ...night, t: 10.6, lamp: 1.1, sun: 1.9, sky: 1, stars: 1, az: 66, el: 30, exposure: 1.4, fog: 0.0009 },
];

const morning: Hour = {
  t: 0, az: 56, el: 34, sun: 2.5, sky: 0.8, bounce: 3, lamp: 0, stars: 0, fog: 0.0017, exposure: 0.98, glowK: 0.08,
  sunC: '#FFEBD0', skyC: '#CFE0EC', zenith: '#6A9DBA', mid: '#AFC8D0', horizon: '#F3E3D4', glowC: '#FFE6C0', deep: '#22566A', pool: '#3FC1BC',
};
const DAY: Hour[] = [
  morning,
  { ...morning, t: 1.2, el: 37, az: 52 },
  { ...morning, t: 2.2, el: 56, az: 30, sky: 1.5, bounce: 5, lamp: 0.35 },
  { ...morning, t: 3.1, el: 46, az: 34 },
  { ...morning, t: 4.2, el: 52, az: 46 },
  { ...morning, t: 5.2, el: 38, az: 54 },
  { ...morning, t: 6.2, el: 33, az: 40, sunC: '#FFDDB0', horizon: '#F6DABF' },
  { ...morning, t: 7.2, el: 36, az: 58, sunC: '#FFE0AE', horizon: '#F6D7AE', mid: '#CDD0C4', zenith: '#77A4B8' },
  { ...morning, t: 8.2, el: 28, az: 63, sunC: '#FFCF98', horizon: '#F7D2B0', mid: '#C6CBCB', zenith: '#6C99B8' },
  { ...morning, t: 9.4, el: 32, az: 68, sunC: '#FFD6A6', horizon: '#F7D9BC', deep: '#5E9CA8', fog: 0.0008 },
  { ...morning, t: 10.6, el: 32, az: 68, sunC: '#FFD6A6', horizon: '#F7D9BC', deep: '#5E9CA8', fog: 0.0008 },
];

function clock(hours: readonly Hour[]): (t: number) => Light {
  const numbers = tracks(hours as readonly (Key<N> & Hour)[], NUMBERS);
  const channels = COLORS.flatMap((c) => [0, 1, 2].map((i) => `${c}${i}`));
  const colors = tracks(
    hours.map((h) => ({ t: h.t, ...Object.fromEntries(COLORS.flatMap((c) => linear(h[c]).map((v, i) => [`${c}${i}`, v]))) }) as Key<string>),
    channels,
  );
  return (t) => {
    const c = colors(t);
    return {
      ...numbers(t),
      ...(Object.fromEntries(COLORS.map((name) => [name, [c[`${name}0`]!, c[`${name}1`]!, c[`${name}2`]!]])) as Record<C, RGB>),
    };
  };
}

const darkAt = clock(DARK);
const dayAt = clock(DAY);

/** day: 0 = dark theme, 1 = light theme; anything between is the sun travelling. */
export function lightAt(t: number, day: number): Light {
  if (day <= 0) return darkAt(t);
  if (day >= 1) return dayAt(t);
  const a = darkAt(t);
  const b = dayAt(t);
  const mix = (x: number, y: number) => x + (y - x) * day;
  const out = {} as Light;
  for (const n of NUMBERS) out[n] = mix(a[n], b[n]);
  for (const c of COLORS) out[c] = [mix(a[c][0], b[c][0]), mix(a[c][1], b[c][1]), mix(a[c][2], b[c][2])];
  return out;
}
