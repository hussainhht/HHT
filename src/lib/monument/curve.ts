/** Monotone cubic interpolation (Fritsch–Carlson): passes through every key, never overshoots, stops where keys repeat. */
export type Key<K extends string> = { t: number } & Record<K, number>;

export function monotone(ts: readonly number[], vs: readonly number[]): (t: number) => number {
  const n = ts.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => vs[0]!;
  const d: number[] = [];
  const m: number[] = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((vs[i + 1]! - vs[i]!) / Math.max(1e-6, ts[i + 1]! - ts[i]!));
  m[0] = d[0]!;
  m[n - 1] = d[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!;
    const b = d[i]!;
    if (a * b <= 0) continue;
    const h0 = ts[i]! - ts[i - 1]!;
    const h1 = ts[i + 1]! - ts[i]!;
    const w0 = 2 * h1 + h0;
    const w1 = h1 + 2 * h0;
    m[i] = (w0 + w1) / (w0 / a + w1 / b);
  }
  return (t) => {
    if (t <= ts[0]!) return vs[0]!;
    if (t >= ts[n - 1]!) return vs[n - 1]!;
    let i = 0;
    while (i < n - 2 && t > ts[i + 1]!) i++;
    const h = ts[i + 1]! - ts[i]!;
    const u = (t - ts[i]!) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * vs[i]! + (u3 - 2 * u2 + u) * h * m[i]! + (3 * u2 - 2 * u3) * vs[i + 1]! + (u3 - u2) * h * m[i + 1]!
    );
  };
}

/** One smooth track per channel. */
export function tracks<K extends string>(keys: readonly Key<K>[], channels: readonly K[]): (t: number) => Record<K, number> {
  const ts = keys.map((k) => k.t);
  const fns = channels.map((c) => [c, monotone(ts, keys.map((k) => k[c]))] as const);
  return (t) => Object.fromEntries(fns.map(([c, f]) => [c, f(t)])) as Record<K, number>;
}

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const smooth = (a: number, b: number, v: number): number => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Rises over [a, b], falls over [c, d]. */
export const window4 = (a: number, b: number, c: number, d: number, v: number): number => smooth(a, b, v) * (1 - smooth(c, d, v));
