// Move selection. Mirrors `src/strategy.rs:1-90` (and the output loop of `src/main.rs`).
//
// Every legal move is scored by the territory it leaves me (cells I reach first minus cells the
// enemy reaches first). Ties go to the move whose fresh cells are closest to the enemy
// (Manhattan), and remaining ties to the earlier move in row-major order.

import { manhattanDistances, findEnemyPositions, UNREACHABLE } from './distance';
import { CELL_EMPTY, classifyBoard, findValidMovesClassified } from './legal';
import { parseEngineStream, type ParseResult } from './parse';
import { Territory } from './territory';
import type { Board, Move, Piece, Player, Position } from './types';

export interface ChooseMoveOptions {
  /**
   * Optional time budget in milliseconds — the browser form of the Rust `TIME_BUDGET` deadline
   * (strategy.rs:19-27, 65-67): starts before turn preparation and is checked between scored
   * candidates. Omit for no deadline (deterministic).
   */
  readonly budgetMs?: number;
  /** Optional cap on how many candidates are scored (deterministic form of the deadline; min 1). */
  readonly maxCandidates?: number;
  /**
   * Attach the BFS owner map (`territory`) to candidates: `true` for every scored candidate, or a
   * number N for the top N by rank. Display only; it never changes the decision.
   */
  readonly territory?: boolean | number;
  /** Clock used with `budgetMs` (defaults to `performance.now` when present, else `Date.now`). */
  readonly now?: () => number;
}

export interface Candidate {
  /** Origin column (engine X). */
  readonly x: number;
  /** Origin row (engine Y). */
  readonly y: number;
  /** 1 = the move played. Ordered by lead desc, distance asc, then evaluation order. */
  readonly rank: number;
  /** Position in the closest-first evaluation order (0-based). */
  readonly order: number;
  /** Territory lead: cells reached first by me minus by the enemy, after this move. */
  readonly lead: number;
  /** Manhattan distance from the nearest fresh cell to the nearest enemy cell (`Infinity` if none). */
  readonly distance: number;
  /** Number of empty cells the move claims. */
  readonly fresh: number;
  /** Final BFS owner per cell: 0 nobody, 1 mine, 2 enemy, 3 tied (only when requested). */
  readonly territory?: Uint8Array;
}

export interface ChooseMoveResult {
  readonly move: Move | null;
  /** Scored candidates, sorted by rank (best first). */
  readonly candidates: Candidate[];
  /** How many candidates were scored before the loop stopped. */
  readonly evaluated: number;
  /** How many legal origins exist. */
  readonly legal: number;
}

function defaultNow(): () => number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf !== undefined ? () => perf.now() : () => Date.now();
}

/** `fresh_cells` (strategy.rs:80-90): row-major indices of the empty cells a move claims. */
export function freshCells(classes: Uint8Array, width: number, piece: Piece, origin: Position): number[] {
  const fresh: number[] = [];
  for (const cell of piece.occupied) {
    const index = (origin.row + cell.row) * width + origin.column + cell.column;
    if (classes[index] === CELL_EMPTY) fresh.push(index);
  }
  return fresh;
}

interface Scored {
  readonly origin: Position;
  readonly fresh: number[];
  readonly distance: number;
  readonly order: number;
  lead: number;
}

/**
 * `choose_move` (strategy.rs:29-78), returning the decision plus the scored candidate list.
 * For the same candidates scored, the decision matches the Rust bot.
 */
export function chooseMove(board: Board, piece: Piece, me: Player, opts: ChooseMoveOptions = {}): ChooseMoveResult {
  const now = opts.now ?? defaultNow();
  const deadline = opts.budgetMs === undefined ? Number.POSITIVE_INFINITY : now() + opts.budgetMs;
  const { width, height } = board;
  const classes = classifyBoard(board, me);
  const moves = findValidMovesClassified(classes, width, height, piece);

  if (moves.length === 0) return { move: null, candidates: [], evaluated: 0, legal: 0 };

  let enemyDistance: Float64Array | undefined;

  const pending = moves.map((origin) => {
    const fresh = freshCells(classes, width, piece, origin);
    let distance = UNREACHABLE;
    if (fresh.length > 0) {
      enemyDistance ??= manhattanDistances(width, height, findEnemyPositions(board, me));
      for (const index of fresh) distance = Math.min(distance, enemyDistance[index] ?? UNREACHABLE);
    }
    return { origin, fresh, distance };
  });

  // Closest first; Array.prototype.sort is stable, so equally close moves stay row-major.
  pending.sort((a, b) => (a.distance === b.distance ? 0 : a.distance < b.distance ? -1 : 1));

  const territory = new Territory(classes, width, height);
  const maxCandidates = opts.maxCandidates === undefined ? Number.POSITIVE_INFINITY : Math.max(1, opts.maxCandidates);

  const scored: Scored[] = [];
  let best: Scored | null = null;
  let noFreshLead: number | undefined;

  for (const [order, candidate] of pending.entries()) {
    if (best !== null && (scored.length >= maxCandidates || (deadline !== Number.POSITIVE_INFINITY && now() >= deadline))) break;

    // A placement that claims no new cells adds no BFS seeds, so it shares the board's lead.
    const lead = candidate.fresh.length === 0
      ? (noFreshLead ??= territory.lead(candidate.fresh))
      : territory.lead(candidate.fresh);
    const entry: Scored = { ...candidate, order, lead };
    scored.push(entry);

    // Strictly greater on (lead, Reverse(distance)), so the earliest move wins a tie.
    if (best === null || entry.lead > best.lead || (entry.lead === best.lead && entry.distance < best.distance)) {
      best = entry;
    }
  }

  const ranked = [...scored].sort((a, b) =>
    b.lead !== a.lead ? b.lead - a.lead : a.distance !== b.distance ? (a.distance < b.distance ? -1 : 1) : a.order - b.order,
  );

  const wantTerritory = opts.territory ?? false;
  const territoryCount = wantTerritory === true ? ranked.length : wantTerritory === false ? 0 : Math.max(0, Math.floor(wantTerritory));
  let noFreshOwners: Uint8Array | undefined;

  const candidates: Candidate[] = ranked.map((entry, index) => {
    const base = {
      x: entry.origin.column,
      y: entry.origin.row,
      rank: index + 1,
      order: entry.order,
      lead: entry.lead,
      distance: entry.distance,
      fresh: entry.fresh.length,
    };
    if (index >= territoryCount) return base;
    const owners = new Uint8Array(width * height);
    if (entry.fresh.length === 0 && noFreshOwners !== undefined) {
      owners.set(noFreshOwners);
    } else {
      territory.lead(entry.fresh, owners);
      if (entry.fresh.length === 0) noFreshOwners = owners;
    }
    return { ...base, territory: owners };
  });

  const chosen = best === null ? null : { x: best.origin.column, y: best.origin.row };
  return { move: chosen, candidates, evaluated: scored.length, legal: moves.length };
}

/** `find_best_move` (strategy.rs:24-27): the move only, or `null` when the piece fits nowhere. */
export function findBestMove(board: Board, piece: Piece, me: Player, opts: ChooseMoveOptions = {}): Move | null {
  return chooseMove(board, piece, me, opts).move;
}

/** The engine answer line: `X Y\n` (column, row), or `0 0\n` when there is no move (main.rs:51-52). */
export function formatMove(move: Move | null): string {
  const chosen = move ?? { x: 0, y: 0 };
  return `${chosen.x} ${chosen.y}\n`;
}

/**
 * The whole bot as a pure function (`main.rs::run`, main.rs:17-57): engine text in, answer
 * lines out. Fails only when the first line names no player.
 */
export function runBot(input: string, opts: ChooseMoveOptions = {}): ParseResult<string> {
  const stream = parseEngineStream(input);
  if (!stream.ok) return stream;
  const { player, turns } = stream.value;
  if (player === null) return { ok: true, value: '' };

  let output = '';
  for (const turn of turns) {
    output += formatMove(turn.ok ? chooseMove(turn.board, turn.piece, player, opts).move : null);
  }
  return { ok: true, value: output };
}
