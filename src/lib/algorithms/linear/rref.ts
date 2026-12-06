/**
 * Exact Gauss–Jordan elimination with a readable trace.
 *
 * Pivot strategy, row-operation semantics and solution classification are
 * ported from LinearLab:
 *   - `lib/math/elimination.ts:101-156` — first nonzero row at or below the
 *     current pivot row, scale to 1, clear above and below;
 *   - `lib/math/explain.ts:33-78` — step wording;
 *   - `lib/math/solve.ts:40-93` — augmented-system classification;
 *   - `lib/math/determinant.ts:27-45` — determinant by forward elimination.
 *
 * The input is never modified and every `Step.matrix` is a snapshot taken
 * immediately after that operation, so replaying the steps reproduces the
 * result.
 */

import { Fraction, FractionError } from './fraction'

export type RrefOperation = 'swap' | 'scale' | 'eliminate'

export interface Step {
  readonly op: RrefOperation
  /** Swap: [pivotRow, donorRow]. Scale: [pivotRow]. Eliminate: [targetRow, sourceRow]. */
  readonly rows: number[]
  /** Scale multiplier, or the multiplier in target += factor * source. Absent for swaps. */
  readonly factor?: Fraction
  /** Pivot position [row, column] this step works toward. */
  readonly pivot: [number, number]
  /** Plain-language operation and reason. */
  readonly description: string
  /** Matrix immediately after the operation. */
  readonly matrix: Fraction[][]
}

export interface RrefSolution {
  readonly kind: 'unique' | 'infinite' | 'none'
  /**
   * Unique solution, or the particular solution with every free variable at 0
   * for an underdetermined system. Absent when `kind` is `'none'`.
   */
  readonly values?: Fraction[]
  /** Coefficients without a pivot, present only when `kind` is `'infinite'`. */
  readonly freeVariables?: number[]
}

export interface RrefResult {
  readonly steps: Step[]
  readonly result: Fraction[][]
  readonly rank: number
  readonly pivotColumns: number[]
  /** Present only when `opts.augmented` is true and the matrix has rows. */
  readonly solution?: RrefSolution
}

export interface RrefOptions {
  /** Treat the final column as the constants column [A | b] and classify the system. */
  readonly augmented?: boolean
}

const MINUS = '−'

function cloneMatrix(matrix: Fraction[][]): Fraction[][] {
  return matrix.map((row) => row.slice())
}

function assertRectangular(matrix: Fraction[][]): void {
  const width = matrix[0]?.length ?? 0
  for (let row = 1; row < matrix.length; row++) {
    if (matrix[row]!.length !== width) {
      throw new RangeError(`Row ${row + 1} has ${matrix[row]!.length} entries but row 1 has ${width}.`)
    }
  }
}

function swapRows(matrix: Fraction[][], rowA: number, rowB: number): Fraction[][] {
  const next = cloneMatrix(matrix)
  const held = next[rowA]!
  next[rowA] = next[rowB]!
  next[rowB] = held
  return next
}

function scaleRow(matrix: Fraction[][], row: number, factor: Fraction): Fraction[][] {
  const next = cloneMatrix(matrix)
  next[row] = next[row]!.map((value) => value.mul(factor))
  return next
}

/** R_target ← R_target + factor · R_source */
function replaceRow(matrix: Fraction[][], target: number, source: number, factor: Fraction): Fraction[][] {
  const next = cloneMatrix(matrix)
  const sourceRow = next[source]!
  next[target] = next[target]!.map((value, column) => value.add(factor.mul(sourceRow[column]!)))
  return next
}

function rowLabel(row: number): string {
  return `R${row + 1}`
}

/** Display form matching `lib/math/notation.ts:19-23`: true minus sign. */
function display(value: Fraction): string {
  return value.toString().replace('-', MINUS)
}

/** Coefficient text matching `lib/math/notation.ts:38-42`. */
function coefficientText(magnitude: Fraction): string {
  if (magnitude.isOne()) return ''
  return magnitude.isInteger() ? magnitude.toString() : `(${display(magnitude)})`
}

function wrap(text: string): string {
  return text.includes(MINUS) || text.includes('/') ? `(${text})` : text
}

/** Formats an operation like `lib/math/notation.ts:48-69`. */
function formatOperation(op: RrefOperation, rows: number[], factor?: Fraction): string {
  if (op === 'swap') {
    return `${rowLabel(rows[0]!)} ↔ ${rowLabel(rows[1]!)}`
  }

  const value = factor!
  const magnitude = coefficientText(value.abs())
  if (op === 'scale') {
    const lead = value.isNegative() ? MINUS : ''
    return `${rowLabel(rows[0]!)} ← ${lead}${magnitude}${rowLabel(rows[0]!)}`
  }

  const sign = value.isNegative() ? MINUS : '+'
  return `${rowLabel(rows[0]!)} ← ${rowLabel(rows[0]!)} ${sign} ${magnitude}${rowLabel(rows[1]!)}`
}

function swapDescription(pivotRow: number, col: number, donorRow: number, replaced: Fraction, incoming: Fraction): string {
  return (
    `${formatOperation('swap', [pivotRow, donorRow])}. The pivot position (row ${pivotRow + 1}, column ${col + 1}) ` +
    `holds ${display(replaced)}, which cannot be a pivot. ${rowLabel(donorRow)} has ${display(incoming)} in that column, ` +
    'so swapping the rows moves a nonzero entry into the pivot position. Reordering rows does not change the solutions.'
  )
}

function scaleDescription(pivotRow: number, col: number, pivotValue: Fraction, factor: Fraction): string {
  return (
    `${formatOperation('scale', [pivotRow], factor)}. The pivot in row ${pivotRow + 1}, column ${col + 1} is ` +
    `${display(pivotValue)}. Multiplying ${rowLabel(pivotRow)} by ${display(factor)} makes it 1, so every other entry ` +
    'in its column can be cleared with a single multiple of this row.'
  )
}

function eliminateDescription(
  augmented: boolean,
  pivotRow: number,
  col: number,
  row: number,
  value: Fraction,
  pivotValue: Fraction,
  factor: Fraction,
): string {
  const magnitude = factor.abs()
  const verb = factor.isNegative() ? 'Subtracting' : 'Adding'
  const sign = factor.isNegative() ? MINUS : '+'
  const multiple = magnitude.isOne() ? rowLabel(pivotRow) : `${display(magnitude)} times ${rowLabel(pivotRow)}`
  const arithmetic = `${display(value)} ${sign} ${wrap(display(magnitude))}·${wrap(display(pivotValue))} = 0`
  const where = row > pivotRow ? 'below' : 'above'
  const subject = augmented
    ? `Eliminate x${col + 1} from ${rowLabel(row)}`
    : `Clear column ${col + 1} in ${rowLabel(row)}`

  return (
    `${formatOperation('eliminate', [row, pivotRow], factor)}. ${subject}. ${rowLabel(row)} has ${display(value)} ` +
    `${where} the pivot. ${verb} ${multiple} turns that entry into 0, because ${arithmetic}. ${
      augmented
        ? 'Adding a multiple of one equation to another keeps the same solution set.'
        : 'This kind of replacement never changes the row space.'
    }`
  )
}

function classify(
  reduced: Fraction[][],
  rows: number,
  variables: number,
  pivots: Array<[number, number]>,
  pivotColumns: number[],
): RrefSolution {
  // A contradiction can only sit at or below the last pivot row: every
  // variable column is zero there (mirrors `lib/math/solve.ts:51-58`).
  for (let row = pivots.length; row < rows; row++) {
    const value = reduced[row]![variables]!
    if (!value.isZero()) return { kind: 'none' }
  }

  const values = Array.from({ length: variables }, () => Fraction.ZERO)
  for (const [row, column] of pivots) {
    values[column] = reduced[row]![variables]!
  }

  const freeVariables: number[] = []
  for (let column = 0; column < variables; column++) {
    if (!pivotColumns.includes(column)) freeVariables.push(column)
  }

  return freeVariables.length === 0
    ? { kind: 'unique', values }
    : { kind: 'infinite', values, freeVariables }
}

/**
 * Reduces `matrix` to reduced row echelon form, recording one entry per
 * elementary row operation. With `{ augmented: true }` the last column is the
 * constants column: it never holds a pivot, and the system is classified as
 * unique, infinite or none.
 */
export function rrefSteps(matrix: Fraction[][], opts: RrefOptions = {}): RrefResult {
  assertRectangular(matrix)

  const rows = matrix.length
  const cols = matrix[0]?.length ?? 0
  const augmented = opts.augmented === true && rows > 0
  // For [A | b] only the coefficient columns may hold pivots
  // (mirrors `lib/math/elimination.ts:76-81` and `solve.ts:40-46`).
  const variables = augmented ? cols - 1 : cols
  const limit = augmented ? variables : cols

  let current = cloneMatrix(matrix)
  const steps: Step[] = []
  const pivots: Array<[number, number]> = []
  const pivotColumns: number[] = []

  const record = (op: RrefOperation, opRows: number[], factor: Fraction | undefined, pivot: [number, number], description: string): void => {
    const step: Step =
      factor === undefined
        ? { op, rows: opRows, pivot, description, matrix: current }
        : { op, rows: opRows, factor, pivot, description, matrix: current }
    steps.push(step)
  }

  let pivotRow = 0
  for (let col = 0; col < limit; col++) {
    if (pivotRow >= rows) break

    // First nonzero entry at or below the pivot row
    // (mirrors `lib/math/elimination.ts:108-118`).
    let found = -1
    for (let row = pivotRow; row < rows; row++) {
      if (!current[row]![col]!.isZero()) {
        found = row
        break
      }
    }
    if (found === -1) continue

    if (found !== pivotRow) {
      const replaced = current[pivotRow]![col]!
      const incoming = current[found]![col]!
      current = swapRows(current, pivotRow, found)
      record('swap', [pivotRow, found], undefined, [pivotRow, col], swapDescription(pivotRow, col, found, replaced, incoming))
    }

    const pivotValue = current[pivotRow]![col]!
    if (!pivotValue.isOne()) {
      const factor = pivotValue.inv()
      current = scaleRow(current, pivotRow, factor)
      record('scale', [pivotRow], factor, [pivotRow, col], scaleDescription(pivotRow, col, pivotValue, factor))
    }

    // Clear the whole column, above and below, in gauss-jordan mode
    // (mirrors `lib/math/elimination.ts:142-152`).
    const scaledPivot = current[pivotRow]![col]!
    for (let row = 0; row < rows; row++) {
      if (row === pivotRow) continue
      const value = current[row]![col]!
      if (value.isZero()) continue
      const factor = value.div(scaledPivot).neg()
      current = replaceRow(current, row, pivotRow, factor)
      record(
        'eliminate',
        [row, pivotRow],
        factor,
        [pivotRow, col],
        eliminateDescription(augmented, pivotRow, col, row, value, scaledPivot, factor),
      )
    }

    pivots.push([pivotRow, col])
    pivotColumns.push(col)
    pivotRow++
  }

  const base: RrefResult = {
    steps,
    result: current,
    rank: pivots.length,
    pivotColumns,
  }
  if (!augmented) return base
  return { ...base, solution: classify(current, rows, variables, pivots, pivotColumns) }
}

/**
 * Exact determinant by forward elimination. Replacements leave it unchanged,
 * every swap flips its sign, and the determinant of a triangular matrix is the
 * product of its diagonal (mirrors `lib/math/determinant.ts:27-45`).
 */
export function determinant(matrix: Fraction[][]): Fraction {
  assertRectangular(matrix)
  const size = matrix.length
  if (size === 0) return Fraction.ONE
  for (let row = 0; row < size; row++) {
    if (matrix[row]!.length !== size) {
      throw new RangeError(`The determinant needs a square matrix; this one is ${size}×${matrix[row]!.length}.`)
    }
  }

  const working = cloneMatrix(matrix)
  let sign = Fraction.ONE

  for (let col = 0; col < size; col++) {
    let pivot = -1
    for (let row = col; row < size; row++) {
      if (!working[row]![col]!.isZero()) {
        pivot = row
        break
      }
    }
    if (pivot === -1) return Fraction.ZERO

    if (pivot !== col) {
      const held = working[col]!
      working[col] = working[pivot]!
      working[pivot] = held
      sign = sign.neg()
    }

    const pivotValue = working[col]![col]!
    for (let row = col + 1; row < size; row++) {
      const value = working[row]![col]!
      if (value.isZero()) continue
      const factor = value.div(pivotValue).neg()
      working[row] = working[row]!.map((entry, column) => entry.add(factor.mul(working[col]![column]!)))
    }
  }

  let product = sign
  for (let index = 0; index < size; index++) {
    product = product.mul(working[index]![index]!)
  }
  return product
}

/**
 * Reads rows separated by newlines and cells separated by spaces, tabs or
 * commas. Invalid cells raise `FractionError` with their row and column.
 */
export function parseMatrix(text: string): Fraction[][] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')

  if (lines.length === 0) throw new FractionError('invalid', 'Enter at least one row.')

  const cells = lines.map((line) => line.split(/[\s,]+/).filter((cell) => cell !== ''))
  const width = cells[0]!.length
  cells.forEach((row, index) => {
    if (row.length !== width) {
      throw new RangeError(
        `Row ${index + 1} has ${row.length} entries but row 1 has ${width}. Every row needs the same number of entries.`,
      )
    }
  })

  return cells.map((row, rowIndex) =>
    row.map((cell, columnIndex) => {
      try {
        return Fraction.from(cell)
      } catch (error) {
        if (error instanceof FractionError) {
          throw new FractionError(error.code, `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${error.message}`)
        }
        throw error
      }
    }),
  )
}
