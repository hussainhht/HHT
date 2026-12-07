/**
 * Fraction display helpers for the LinearLab UI. Fractions cross the React boundary as strings
 * (BigInt does not serialise to JSON); they become rationals only inside the maths layer.
 */
import { Fraction } from '@/lib/algorithms/linear';

export const MINUS = '−';

export interface FractionParts {
  /** '' or the true minus sign. */
  readonly sign: '' | typeof MINUS;
  readonly num: string;
  /** Null for integers. */
  readonly den: string | null;
}

export function fractionParts(value: Fraction): FractionParts {
  const negative = value.isNegative();
  const num = (negative ? -value.num : value.num).toString();
  const den = value.den === 1n ? null : value.den.toString();
  return { sign: negative ? MINUS : '', num, den };
}

/** `−3/4`, `5`, `0`. */
export function formatFraction(value: Fraction): string {
  const p = fractionParts(value);
  return `${p.sign}${p.num}${p.den ? `/${p.den}` : ''}`;
}

const SUBSCRIPTS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];

/** `x₁`, `x₁₂`. 1-based index in, subscript variable name out. */
export function variableName(oneBased: number): string {
  const digits = String(oneBased)
    .split('')
    .map((d) => SUBSCRIPTS[Number(d)] ?? d)
    .join('');
  return `x${digits}`;
}

/** Row label used by the engine's sentences: `R1`. */
export function rowName(zeroBased: number): string {
  return `R${zeroBased + 1}`;
}

/** Plain-English alt text for a fraction (for assistive tech). */
export function speakFraction(value: Fraction): string {
  const p = fractionParts(value);
  const sign = p.sign ? 'minus ' : '';
  return p.den ? `${sign}${p.num} over ${p.den}` : `${sign}${p.num}`;
}

/** Decimal approximation with up to `places` digits, trailing zeros removed. */
export function approx(value: Fraction, places = 4): string {
  const n = value.toNumber();
  if (!Number.isFinite(n)) return 'large';
  return String(Number(n.toFixed(places)));
}
