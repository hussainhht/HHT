/**
 * Pure helpers and time-sliced trace scheduler for the Tetris Optimizer backtracking visualiser.
 * Consumes `parseTetrominoes` and `solveSteps` from `src/lib/algorithms/tetris` without rewriting solver rules.
 */
import {
  parseTetrominoes,
  solveSteps,
  TetrisInputError,
  TetrisSolveError,
  type Cell,
  type Piece,
  type SolveStep,
  type SolveStepType,
} from '@/lib/algorithms/tetris';

export type SolverStatus = 'ready' | 'running' | 'paused' | 'solved' | 'aborted' | 'error';

export interface TraceFrame {
  readonly index: number;
  readonly eventType: SolveStepType | 'init';
  readonly size: number;
  readonly board: readonly string[];
  readonly activePiece: string | null;
  readonly probeX: number | null;
  readonly probeY: number | null;
  readonly lastUndo: { readonly piece: string; readonly x: number; readonly y: number } | null;
  readonly tries: number;
  readonly placements: number;
  readonly backtracks: number;
  readonly depth: number;
}

export interface TraceSession {
  readonly pieces: readonly Piece[];
  readonly maxSteps: number;
  readonly minSize: number;
  readonly generator: Generator<SolveStep, void, undefined>;
  readonly frames: TraceFrame[];
  exhausted: boolean;
  status: 'computing' | 'solved' | 'aborted' | 'error';
  errorMessage: string | null;
}

export type ParseValidationResult =
  | { readonly ok: true; readonly pieces: Piece[]; readonly minSize: number }
  | { readonly ok: false; readonly code: string; readonly message: string };

export function areaLowerBound(pieceCount: number): number {
  return pieceCount <= 0 ? 0 : Math.ceil(Math.sqrt(4 * pieceCount));
}

export function createEmptySquare(size: number): string[] {
  const row = '.'.repeat(size);
  return Array.from({ length: size }, () => row);
}

/**
 * Validates raw tetromino text via `parseTetrominoes`, enforcing the demo's A–Z label ceiling (26 pieces).
 */
export function validateTetrominoInput(raw: string): ParseValidationResult {
  try {
    const pieces = parseTetrominoes(raw);
    if (pieces.length > 26) {
      return {
        ok: false,
        code: 'too-many-pieces',
        message: `invalid: demo supports at most 26 pieces (A–Z), got ${pieces.length}`,
      };
    }
    return {
      ok: true,
      pieces,
      minSize: areaLowerBound(pieces.length),
    };
  } catch (err) {
    if (err instanceof TetrisInputError) {
      return { ok: false, code: err.code, message: err.message };
    }
    return {
      ok: false,
      code: 'unknown',
      message: err instanceof Error ? err.message : 'Unknown validation error',
    };
  }
}

/**
 * Pure reducer transforming a SolveStep into the next immutable TraceFrame.
 */
export function applySolveStep(prev: TraceFrame, step: SolveStep): TraceFrame {
  const index = prev.index + 1;
  switch (step.type) {
    case 'grow':
      return {
        index,
        eventType: 'grow',
        size: step.size,
        board: createEmptySquare(step.size),
        activePiece: null,
        probeX: null,
        probeY: null,
        lastUndo: null,
        tries: prev.tries,
        placements: prev.placements,
        backtracks: prev.backtracks,
        depth: 0,
      };
    case 'try':
      return {
        index,
        eventType: 'try',
        size: step.size,
        board: prev.board,
        activePiece: step.piece ?? null,
        probeX: step.x ?? null,
        probeY: step.y ?? null,
        lastUndo: null,
        tries: prev.tries + 1,
        placements: prev.placements,
        backtracks: prev.backtracks,
        depth: prev.depth,
      };
    case 'place':
      return {
        index,
        eventType: 'place',
        size: step.size,
        board: step.board ?? prev.board,
        activePiece: step.piece ?? null,
        probeX: step.x ?? null,
        probeY: step.y ?? null,
        lastUndo: null,
        tries: prev.tries,
        placements: prev.placements + 1,
        backtracks: prev.backtracks,
        depth: prev.depth + 1,
      };
    case 'remove':
      return {
        index,
        eventType: 'remove',
        size: step.size,
        board: step.board ?? prev.board,
        activePiece: step.piece ?? null,
        probeX: step.x ?? null,
        probeY: step.y ?? null,
        lastUndo:
          step.piece !== undefined && step.x !== undefined && step.y !== undefined
            ? { piece: step.piece, x: step.x, y: step.y }
            : null,
        tries: prev.tries,
        placements: prev.placements,
        backtracks: prev.backtracks + 1,
        depth: Math.max(0, prev.depth - 1),
      };
    case 'done':
      return {
        index,
        eventType: 'done',
        size: step.size,
        board: step.board ?? prev.board,
        activePiece: null,
        probeX: null,
        probeY: null,
        lastUndo: null,
        tries: prev.tries,
        placements: prev.placements,
        backtracks: prev.backtracks,
        depth: prev.depth,
      };
    case 'aborted':
      return {
        index,
        eventType: 'aborted',
        size: step.size,
        board: prev.board,
        activePiece: prev.activePiece,
        probeX: prev.probeX,
        probeY: prev.probeY,
        lastUndo: null,
        tries: prev.tries,
        placements: prev.placements,
        backtracks: prev.backtracks,
        depth: prev.depth,
      };
  }
}

export function createTraceSession(pieces: readonly Piece[], maxSteps: number): TraceSession {
  const minSize = areaLowerBound(pieces.length);
  const initialFrame: TraceFrame = {
    index: 0,
    eventType: 'init',
    size: minSize,
    board: createEmptySquare(minSize),
    activePiece: pieces[0]?.label ?? null,
    probeX: null,
    probeY: null,
    lastUndo: null,
    tries: 0,
    placements: 0,
    backtracks: 0,
    depth: 0,
  };
  return {
    pieces,
    maxSteps,
    minSize,
    generator: solveSteps(pieces, { maxSteps }),
    frames: [initialFrame],
    exhausted: false,
    status: 'computing',
    errorMessage: null,
  };
}

/**
 * Advances `session` by up to `maxBatchEvents` events or `budgetMs` milliseconds (at least 1 event).
 */
export function pumpTraceChunk(
  session: TraceSession,
  maxBatchEvents = 250,
  budgetMs = 10,
  now: () => number = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
): number {
  if (session.exhausted) return 0;
  const start = now();
  let pulled = 0;

  while (pulled < maxBatchEvents) {
    if (pulled > 0 && now() - start >= budgetMs) break;
    let prev = session.frames[session.frames.length - 1]!;
    try {
      const next = session.generator.next();
      if (next.done) {
        session.exhausted = true;
        break;
      }
      const frame = applySolveStep(prev, next.value);
      session.frames.push(frame);
      pulled++;
      if (frame.eventType === 'done') {
        session.status = 'solved';
        session.exhausted = true;
        break;
      }
      if (frame.eventType === 'aborted') {
        session.status = 'aborted';
        session.exhausted = true;
        break;
      }
    } catch (err) {
      session.exhausted = true;
      session.status = 'error';
      session.errorMessage = err instanceof TetrisSolveError ? err.message : 'Solver failed';
      break;
    }
  }

  return pulled;
}

/**
 * Computes the translated board cells for the active probe `(probeX, probeY)` or undo ghost.
 */
export function translatedCellsForPiece(
  pieces: readonly Piece[],
  label: string | null,
  originX: number | null,
  originY: number | null,
): Cell[] {
  if (!label || originX === null || originY === null) return [];
  const piece = pieces.find((p) => p.label === label);
  if (!piece) return [];
  return piece.cells.map((c) => ({ x: originX + c.x, y: originY + c.y }));
}

export function formatStoppedLabel(tries: number, maxSteps: number): string {
  return `Stopped at ${tries.toLocaleString('en-US')} steps (cap ${maxSteps.toLocaleString('en-US')})`;
}

export function describeTraceFrame(frame: TraceFrame, totalPieces: number, maxSteps: number): string {
  if (frame.eventType === 'done') {
    return `Solved ${frame.size} by ${frame.size} square in ${frame.tries} tries, ${frame.placements} placements, ${frame.backtracks} backtracks.`;
  }
  if (frame.eventType === 'aborted') {
    return `Stopped at ${frame.tries} steps (cap ${maxSteps}). Board size ${frame.size} by ${frame.size}, depth ${frame.depth} of ${totalPieces}.`;
  }
  if (frame.eventType === 'init') {
    return `Ready. Lower bound ${frame.size} by ${frame.size} for ${totalPieces} pieces.`;
  }
  const piecePart = frame.activePiece ? `Piece ${frame.activePiece}` : 'Board';
  const posPart = frame.probeX !== null && frame.probeY !== null ? ` at (${frame.probeX}, ${frame.probeY})` : '';
  return `Step ${frame.index} (${frame.eventType}): ${piecePart}${posPart}. Size ${frame.size}×${frame.size}, depth ${frame.depth}/${totalPieces}, tries ${frame.tries}, backtracks ${frame.backtracks}.`;
}
