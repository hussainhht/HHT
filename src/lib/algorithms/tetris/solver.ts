/**
 * Backtracking square-packing solver, a faithful port of `tetris/solver.go`
 * (commit 1ba7cd7). Search order, board sizes and placement policy are
 * unchanged: input order, smallest square first, rows then columns, no
 * rotations and no extra pruning.
 *
 * The board is a flat `Uint16Array` (0 empty, `index + 1` for a piece) purely
 * for speed; which placements are attempted, and in what order, is identical
 * to the Go implementation.
 */

import type { Piece } from './parse';

/** Smallest square board found for a set of pieces. */
export interface SolveResult {
  readonly size: number;
  readonly board: string[];
}

/** Upper bound on the board side, taken from the Go solver loop. */
const MAX_SIZE = 26;
const EMPTY = '.';
const EMPTY_CELL = 0;

/** Solver failure: no pieces, or no board up to {@link MAX_SIZE} fits. */
export type TetrisSolveErrorCode = 'no-pieces' | 'no-solution';

export class TetrisSolveError extends Error {
  readonly code: TetrisSolveErrorCode;

  constructor(message: string, code: TetrisSolveErrorCode) {
    super(message);
    this.name = 'TetrisSolveError';
    this.code = code;
  }
}

export type SolveStepType =
  | 'grow'
  | 'try'
  | 'place'
  | 'remove'
  | 'done'
  | 'aborted';

/**
 * One visualiser event.
 *
 * - `grow`: a new candidate square of `size` is about to be searched.
 * - `try`: the search probes position (`x`, `y`) for `piece`, row-major.
 * - `place`: `piece` now occupies the board at (`x`, `y`).
 * - `remove`: that placement is undone.
 * - `done`: a solution exists; `board` is final.
 * - `aborted`: the `maxSteps` probe budget ran out.
 *
 * `board` is present only on `place`, `remove` and `done`.
 */
export interface SolveStep {
  readonly type: SolveStepType;
  readonly size: number;
  readonly piece?: string;
  readonly x?: number;
  readonly y?: number;
  readonly board?: string[];
}

export interface SolveStepsOptions {
  /** Maximum number of `try` probes before yielding `aborted`. Unlimited by default. */
  readonly maxSteps?: number;
}

interface Grid {
  readonly size: number;
  readonly cells: Uint16Array;
}

/** A piece translated for one board size: bounding box plus cell offsets. */
interface Shape {
  readonly width: number;
  readonly height: number;
  readonly offsets: Int32Array;
}

/** `ceil(sqrt(4 * count))`, the area lower bound of solver.go:15. */
function minBoardSize(pieceCount: number): number {
  return Math.ceil(Math.sqrt(4 * pieceCount));
}

function createGrid(size: number): Grid {
  return { size, cells: new Uint16Array(size * size) };
}

function buildShapes(pieces: readonly Piece[], size: number): Shape[] {
  return pieces.map((piece) => {
    let width = 1;
    let height = 1;
    for (const cell of piece.cells) {
      if (cell.x + 1 > width) width = cell.x + 1;
      if (cell.y + 1 > height) height = cell.y + 1;
    }
    return {
      width,
      height,
      offsets: Int32Array.from(piece.cells, (cell) => cell.y * size + cell.x),
    };
  });
}

/** Occupancy check for a placement whose bounding box is already in bounds. */
function fits(grid: Grid, shape: Shape, base: number): boolean {
  const { cells } = grid;
  const { offsets } = shape;
  for (let i = 0; i < offsets.length; i += 1) {
    if (cells[base + offsets[i]!] !== EMPTY_CELL) return false;
  }
  return true;
}

/** Writes `value` over the piece cells at `base` (0 clears them). */
function paint(grid: Grid, shape: Shape, base: number, value: number): void {
  const { cells } = grid;
  const { offsets } = shape;
  for (let i = 0; i < offsets.length; i += 1) {
    cells[base + offsets[i]!] = value;
  }
}

/** Converts the working grid into the CLI's rows of labels and periods. */
function snapshot(grid: Grid, labels: readonly string[]): string[] {
  const rows: string[] = [];
  for (let y = 0; y < grid.size; y += 1) {
    let row = '';
    for (let x = 0; x < grid.size; x += 1) {
      const value = grid.cells[y * grid.size + x] ?? EMPTY_CELL;
      row += value === EMPTY_CELL ? EMPTY : (labels[value - 1] ?? EMPTY);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Finds the smallest square board that fits every piece.
 *
 * @throws {TetrisSolveError} when there are no pieces or nothing fits.
 */
export function solve(pieces: readonly Piece[]): SolveResult {
  if (pieces.length === 0) {
    throw new TetrisSolveError('no tetrominoes to solve', 'no-pieces');
  }

  const labels = pieces.map((piece) => piece.label);

  for (let size = minBoardSize(pieces.length); size <= MAX_SIZE; size += 1) {
    const grid = createGrid(size);
    const shapes = buildShapes(pieces, size);
    if (search(grid, shapes, 0)) {
      return { size, board: snapshot(grid, labels) };
    }
  }

  throw new TetrisSolveError('no solution found', 'no-solution');
}

/** Depth-first placement search of solver.go:29, rows then columns. */
function search(grid: Grid, shapes: readonly Shape[], index: number): boolean {
  if (index === shapes.length) return true;

  const shape = shapes[index];
  if (shape === undefined) return false;

  const { size } = grid;
  const value = index + 1;

  // Probes whose bounding box leaves the board can never fit (solver.go:60).
  for (let oy = 0; oy + shape.height <= size; oy += 1) {
    for (let ox = 0; ox + shape.width <= size; ox += 1) {
      const base = oy * size + ox;
      if (!fits(grid, shape, base)) continue;

      paint(grid, shape, base, value);
      if (search(grid, shapes, index + 1)) return true;
      paint(grid, shape, base, EMPTY_CELL);
    }
  }

  return false;
}

type SearchOutcome = 'solved' | 'exhausted' | 'aborted';

/**
 * Step-by-step version of {@link solve} for a visualiser.
 *
 * The walk order is identical to {@link solve}: every board position is
 * probed row by row. `maxSteps` can cut the search short with a final
 * `aborted` event; the budget counts `try` probes only, so `place` and
 * `remove` stay paired.
 *
 * @throws {TetrisSolveError} before yielding anything when there are no
 * pieces, or after the last size when nothing fits.
 */
export function* solveSteps(
  pieces: readonly Piece[],
  opts: SolveStepsOptions = {},
): Generator<SolveStep, void, undefined> {
  if (pieces.length === 0) {
    throw new TetrisSolveError('no tetrominoes to solve', 'no-pieces');
  }

  const labels = pieces.map((piece) => piece.label);
  const maxSteps = opts.maxSteps ?? Number.POSITIVE_INFINITY;
  let probes = 0;

  function* walk(
    grid: Grid,
    shapes: readonly Shape[],
    index: number,
  ): Generator<SolveStep, SearchOutcome, undefined> {
    if (index === shapes.length) {
      yield { type: 'done', size: grid.size, board: snapshot(grid, labels) };
      return 'solved';
    }

    const shape = shapes[index];
    const piece = pieces[index];
    if (shape === undefined || piece === undefined) return 'exhausted';

    const { size } = grid;
    const value = index + 1;

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (probes >= maxSteps) {
          yield { type: 'aborted', size };
          return 'aborted';
        }
        probes += 1;
        yield { type: 'try', size, piece: piece.label, x, y };

        const base = y * size + x;
        if (x + shape.width > size || y + shape.height > size) continue;
        if (!fits(grid, shape, base)) continue;

        paint(grid, shape, base, value);
        yield {
          type: 'place',
          size,
          piece: piece.label,
          x,
          y,
          board: snapshot(grid, labels),
        };

        const outcome = yield* walk(grid, shapes, index + 1);
        if (outcome !== 'exhausted') return outcome;

        paint(grid, shape, base, EMPTY_CELL);
        yield {
          type: 'remove',
          size,
          piece: piece.label,
          x,
          y,
          board: snapshot(grid, labels),
        };
      }
    }

    return 'exhausted';
  }

  for (let size = minBoardSize(pieces.length); size <= MAX_SIZE; size += 1) {
    const grid = createGrid(size);
    yield { type: 'grow', size };

    const outcome = yield* walk(grid, buildShapes(pieces, size), 0);
    if (outcome !== 'exhausted') return;
  }

  throw new TetrisSolveError('no solution found', 'no-solution');
}
