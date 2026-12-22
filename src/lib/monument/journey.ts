/** At coincident tops the last section wins. */
export function stopAt(tops: readonly number[], y: number): number {
  if (tops.length < 2 || y < tops[0]!) return 0;
  for (let i = 1; i < tops.length; i++) {
    const end = tops[i]!;
    if (y < end) {
      const start = tops[i - 1]!;
      return i - 1 + (y - start) / (end - start);
    }
  }
  return tops.length - 1;
}

export function scrollFor(tops: readonly number[], t: number): number {
  if (!tops.length || t <= 0) return tops[0] ?? 0;
  if (t >= tops.length - 1) return tops[tops.length - 1]!;
  const i = Math.floor(t);
  return tops[i]! + (t - i) * (tops[i + 1]! - tops[i]!);
}
