/** Pure motion helpers (unit-tested; no DOM / GSAP imports). */

export type RevealKind = 'fade' | 'lines' | 'draft';

const KINDS: readonly RevealKind[] = ['fade', 'lines', 'draft'];

export function parseRevealKind(value: string | null | undefined): RevealKind | null {
  const v = (value ?? '').trim().toLowerCase();
  if (v === '') return 'fade';
  return (KINDS as readonly string[]).includes(v) ? (v as RevealKind) : null;
}

export interface CountTarget {
  value: number;
  decimals: number;
  prefix: string;
  suffix: string;
  /** Thousands separators only when the source used them ("1,200" yes, "2026" no). */
  grouping: boolean;
}

/**
 * Parses a counter target such as "42", "3.5", "1,200", "+120%" or "26×".
 * Returns null when no number is present (the element is then left untouched).
 */
export function parseCountTarget(raw: string | null | undefined, decimalsAttr?: string | null): CountTarget | null {
  if (raw == null) return null;
  const match = /^(\D*?)(-?[\d,]*\.?\d+)(.*)$/s.exec(raw.trim());
  if (!match) return null;
  const [, prefix = '', num = '', suffix = ''] = match;
  const value = Number(num.replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  const inferred = num.includes('.') ? (num.split('.')[1] ?? '').length : 0;
  const explicit = decimalsAttr != null && decimalsAttr !== '' ? Number(decimalsAttr) : NaN;
  const decimals = Number.isInteger(explicit) && explicit >= 0 && explicit <= 6 ? explicit : inferred;
  return { value, decimals, prefix, suffix, grouping: num.includes(',') };
}

/** Formats an in-flight counter value with thousands separators. */
export function formatCount(value: number, target: CountTarget): string {
  const fixed = value.toLocaleString('en-US', {
    useGrouping: target.grouping,
    minimumFractionDigits: target.decimals,
    maximumFractionDigits: target.decimals,
  });
  return `${target.prefix}${fixed}${target.suffix}`;
}

/** Clamp + normalise a reveal delay attribute (seconds). */
export function parseDelay(raw: string | null | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, 2);
}
