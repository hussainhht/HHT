/**
 * Solution wording, determinant selection and step-highlight roles for the RREF lab.
 */
import { Fraction, determinant, type RrefResult, type Step } from '@/lib/algorithms/linear';
import { formatFraction, variableName } from './format';

export type RowRole = 'pivot' | 'target' | 'source' | 'none';

export interface StepHighlight {
  /** Pivot cell, zero-based [row, col]. */
  readonly pivot: readonly [number, number];
  readonly targetRow: number;
  /** Source row for swaps and replacements; null for scaling. */
  readonly sourceRow: number | null;
}

/**
 * Roles used by the lab: the pivot cell is yellow, the row being changed (target) teal and the
 * row it borrows from (source) violet. Swap: target = pivot position, source = donor row.
 * Replacement: target = row being cleared, source = pivot row. Scale: target = pivot row.
 */
export function highlightFor(step: Step): StepHighlight {
  const [first, second] = step.rows;
  return {
    pivot: step.pivot,
    targetRow: first ?? step.pivot[0],
    sourceRow: step.op === 'scale' ? null : (second ?? null),
  };
}

export function rowRole(highlight: StepHighlight | null, row: number): RowRole {
  if (!highlight) return 'none';
  if (row === highlight.targetRow) return 'target';
  if (row === highlight.sourceRow) return 'source';
  return 'none';
}

/** Short operation name used as a step title. */
export function operationTitle(step: Step): string {
  switch (step.op) {
    case 'swap':
      return 'Swap rows';
    case 'scale':
      return 'Scale a row';
    case 'eliminate':
      return 'Clear an entry';
  }
}

/** The operation notation at the start of the engine's sentence (before the first ". "). */
export function operationNotation(step: Step): string {
  const at = step.description.indexOf('. ');
  return at === -1 ? step.description : step.description.slice(0, at);
}

/** The explanation after the notation. */
export function operationExplanation(step: Step): string {
  const at = step.description.indexOf('. ');
  return at === -1 ? '' : step.description.slice(at + 2);
}

export type Classification = 'unique' | 'infinite' | 'none';

export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  unique: 'Exactly one solution',
  infinite: 'Infinitely many solutions',
  none: 'No solution',
};

/** Term like `+ 3/2·x₃` or `− x₃`, ready to append after a value. */
function termText(coefficient: Fraction, variable: string): string {
  const abs = coefficient.abs();
  const mag = abs.isOne() ? '' : abs.isInteger() ? abs.toString() : `(${formatFraction(abs)})`;
  return `${coefficient.isNegative() ? '−' : '+'} ${mag}${variable}`;
}

/**
 * One line per variable. Unique: `x₁ = 2`. Infinite: pivot variables in terms of free ones,
 * `x₁ = 3 − (2/3)x₃`, and free variables as `x₃ is free`.
 */
export function solutionLines(result: RrefResult, variables: number): string[] {
  const solution = result.solution;
  if (!solution || solution.kind === 'none') return [];
  const lines: string[] = [];
  const free = new Set(solution.freeVariables ?? []);
  for (let col = 0; col < variables; col++) {
    if (free.has(col)) {
      lines.push(`${variableName(col + 1)} is free`);
      continue;
    }
    const row = result.pivotColumns.indexOf(col);
    const rhs = result.result[row]?.[variables];
    if (row === -1 || rhs === undefined) continue;
    const terms: string[] = [];
    for (const f of free) {
      const coefficient = result.result[row]?.[f];
      if (!coefficient || coefficient.isZero()) continue;
      // x_p + a·x_f = b  →  x_p = b − a·x_f
      terms.push(termText(coefficient.neg(), variableName(f + 1)));
    }
    /* A zero constant is left out when a free term follows: `x₁ = x₂`, not `x₁ = 0 + x₂`. */
    const constant = rhs.isZero() && terms.length > 0 ? '' : formatFraction(rhs);
    const tail = terms.join(' ');
    const right = constant ? `${constant}${tail ? ` ${tail}` : ''}` : tail.replace(/^\+ /, '').replace(/^− /, '−');
    lines.push(`${variableName(col + 1)} = ${right}`);
  }
  return lines;
}

export interface DeterminantInfo {
  readonly value: Fraction | null;
  /** What the determinant refers to, or why there is none. */
  readonly note: string;
}

/** Determinant of the square coefficient block (augmented) or of the matrix itself. */
export function determinantInfo(matrix: Fraction[][], augmented: boolean): DeterminantInfo {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const width = augmented ? cols - 1 : cols;
  if (rows !== width || rows === 0) {
    return {
      value: null,
      note: `Needs a square matrix; ${augmented ? 'the coefficient block' : 'this matrix'} is ${rows}×${Math.max(width, 0)}.`,
    };
  }
  const block = augmented ? matrix.map((r) => r.slice(0, width)) : matrix;
  return {
    value: determinant(block),
    note: augmented ? `of the ${rows}×${width} coefficient matrix A` : `of the ${rows}×${rows} matrix`,
  };
}
