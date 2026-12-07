/**
 * Geometry for the two-variable plot: each row `a·x + b·y = c` of an augmented 2-variable system
 * is a line. Numbers are used only for drawing; the intersection shown in text is the exact
 * solution from the engine.
 */
import type { Fraction } from '@/lib/algorithms/linear';
import { approx, formatFraction, variableName } from './format';

export interface Line2D {
  readonly row: number;
  readonly a: number;
  readonly b: number;
  readonly c: number;
  /** `(1/2)x₁ + x₂ = 2` with exact coefficients. */
  readonly label: string;
}

export interface Bounds {
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
}

export interface Pt {
  readonly x: number;
  readonly y: number;
}

export interface PlotSize {
  readonly width: number;
  readonly height: number;
}

function term(coefficient: Fraction, variable: string, first: boolean): string {
  if (coefficient.isZero()) return '';
  const abs = coefficient.abs();
  const mag = abs.isOne() ? '' : abs.isInteger() ? abs.toString() : `(${formatFraction(abs)})`;
  if (first) return `${coefficient.isNegative() ? '−' : ''}${mag}${variable}`;
  return ` ${coefficient.isNegative() ? '−' : '+'} ${mag}${variable}`;
}

export function equationLabel(a: Fraction, b: Fraction, c: Fraction): string {
  const left = `${term(a, variableName(1), true)}${term(b, variableName(2), a.isZero())}`;
  return `${left === '' ? '0' : left} = ${formatFraction(c)}`;
}

/** Lines for rows of a 3-column augmented matrix. Rows with a = b = 0 draw nothing. */
export function linesFromSystem(matrix: readonly (readonly Fraction[])[]): Line2D[] {
  const lines: Line2D[] = [];
  matrix.forEach((row, index) => {
    const a = row[0];
    const b = row[1];
    const c = row[2];
    if (!a || !b || !c || row.length !== 3) return;
    if (a.isZero() && b.isZero()) return;
    lines.push({
      row: index,
      a: a.toNumber(),
      b: b.toNumber(),
      c: c.toNumber(),
      label: equationLabel(a, b, c),
    });
  });
  return lines;
}

/** Symmetric window around the origin, large enough for the intersection point. */
export function plotBounds(point: Pt | null): Bounds {
  const reach = point ? Math.max(Math.abs(point.x), Math.abs(point.y)) : 0;
  const radius = Math.max(5, Math.ceil(reach * 1.6));
  return { xMin: -radius, xMax: radius, yMin: -radius, yMax: radius };
}

/** Clip `a·x + b·y = c` to the bounds; null when the line misses the window or is degenerate. */
export function clipLine(line: Pick<Line2D, 'a' | 'b' | 'c'>, bounds: Bounds): [Pt, Pt] | null {
  const { a, b, c } = line;
  if (a === 0 && b === 0) return null;
  const eps = 1e-9;
  const hits: Pt[] = [];
  const push = (p: Pt): void => {
    if (!hits.some((h) => Math.abs(h.x - p.x) < 1e-7 && Math.abs(h.y - p.y) < 1e-7)) hits.push(p);
  };
  if (b !== 0) {
    for (const x of [bounds.xMin, bounds.xMax]) {
      const y = (c - a * x) / b;
      if (y >= bounds.yMin - eps && y <= bounds.yMax + eps) push({ x, y });
    }
  }
  if (a !== 0) {
    for (const y of [bounds.yMin, bounds.yMax]) {
      const x = (c - b * y) / a;
      if (x >= bounds.xMin - eps && x <= bounds.xMax + eps) push({ x, y });
    }
  }
  const [p, q] = hits;
  return p && q ? [p, q] : null;
}

/** Data coordinates → SVG pixels (+y up). */
export function toSvg(point: Pt, bounds: Bounds, size: PlotSize): Pt {
  return {
    x: ((point.x - bounds.xMin) / (bounds.xMax - bounds.xMin)) * size.width,
    y: size.height - ((point.y - bounds.yMin) / (bounds.yMax - bounds.yMin)) * size.height,
  };
}

/** Round tick positions (1, 2 or 5 × a power of ten) inside the bounds, at most ~13 per axis. */
export function ticks(min: number, max: number): number[] {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return [];
  const raw = span / 12;
  const unit = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const step = [1, 2, 5, 10].map((m) => m * unit).find((s) => s >= raw) ?? 10 * unit;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
}

export function pointLabel(x: Fraction, y: Fraction): string {
  const exact = `(${formatFraction(x)}, ${formatFraction(y)})`;
  const inexact = !x.isInteger() || !y.isInteger();
  return inexact ? `${exact} ≈ (${approx(x)}, ${approx(y)})` : exact;
}
