// Deterministic, seeded Filler match runner for the browser visualiser.
//
// SIMULATION, not the official engine: boards, piece shapes and turn order are generated here
// with a seeded PRNG. Placement marking follows the repository's own demo (src/visualizer/
// state.rs:73-91): every lowercase "latest piece" marker reverts, then all cells of the new
// piece get the mover's lowercase marker. A player that cannot place is out for the rest of the
// match (as the engine stops asking it, docs/TECHNICAL.md); the match ends when both are out.

import { findValidMoves } from './legal';
import { chooseMove, type Candidate } from './strategy';
import { EMPTY, myCells, otherPlayer, type Board, type Move, type Piece, type Player, type Position } from './types';

export type PlayerKind = 'bot' | 'random' | 'greedy';

/** Seeded PRNG (mulberry32). Returns floats in [0, 1). */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] inclusive. */
function randomInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export interface PieceOptions {
  /** Largest bounding-box side (default: derived from the board, 2..5). */
  readonly maxSize?: number;
  /** Largest number of filled cells (default: maxSize + 2). */
  readonly maxCells?: number;
  /** Allow empty margins on the top/left too (default true). Such pieces can need a negative origin, which the bot never tries. */
  readonly leadingMargins?: boolean;
}

/**
 * A Filler-style piece: a connected blob of `O` cells inside a bounding box that may carry
 * empty `.` margins, like the engine's pieces.
 */
export function generatePiece(rng: Rng, options: PieceOptions = {}): Piece {
  const maxSize = Math.max(1, Math.floor(options.maxSize ?? 4));
  const maxCells = Math.max(1, Math.floor(options.maxCells ?? maxSize + 2));
  const leading = options.leadingMargins ?? true;

  const width = randomInt(rng, 1, maxSize);
  const height = randomInt(rng, 1, maxSize);
  // The filled core sits inside the box; the rest of the box is margin.
  const coreWidth = randomInt(rng, 1, width);
  const coreHeight = randomInt(rng, 1, height);
  const left = leading ? randomInt(rng, 0, width - coreWidth) : 0;
  const top = leading ? randomInt(rng, 0, height - coreHeight) : 0;
  const target = randomInt(rng, 1, Math.min(maxCells, coreWidth * coreHeight));

  const filled = new Set<number>();
  const order: Position[] = [];
  const add = (row: number, column: number): void => {
    const key = row * coreWidth + column;
    if (filled.has(key)) return;
    filled.add(key);
    order.push({ row, column });
  };
  add(randomInt(rng, 0, coreHeight - 1), randomInt(rng, 0, coreWidth - 1));

  while (filled.size < target) {
    const from = order[randomInt(rng, 0, order.length - 1)];
    if (from === undefined) break;
    const direction = randomInt(rng, 0, 3);
    const row = from.row + (direction === 0 ? -1 : direction === 1 ? 1 : 0);
    const column = from.column + (direction === 2 ? -1 : direction === 3 ? 1 : 0);
    if (row >= 0 && row < coreHeight && column >= 0 && column < coreWidth) add(row, column);
  }

  const occupied: Position[] = [];
  for (let row = 0; row < coreHeight; row++) {
    for (let column = 0; column < coreWidth; column++) {
      if (filled.has(row * coreWidth + column)) occupied.push({ row: row + top, column: column + left });
    }
  }
  return { width, height, occupied };
}

/** An empty board with one `@` in the top-left third and one `$` in the bottom-right third. */
export function generateBoard(rng: Rng, width: number, height: number): Board {
  if (width < 2 || height < 2) throw new Error('board must be at least 2x2');
  const cells = new Array<string>(width * height).fill(EMPTY);
  const third = (n: number): number => Math.max(1, Math.floor(n / 3));
  const p1 = { row: randomInt(rng, 0, third(height) - 1), column: randomInt(rng, 0, third(width) - 1) };
  const p2 = { row: randomInt(rng, height - third(height), height - 1), column: randomInt(rng, width - third(width), width - 1) };
  cells[p1.row * width + p1.column] = '@';
  cells[p2.row * width + p2.column] = '$';
  return { width, height, cells };
}

/** Places a piece (assumed legal) the way the repo demo does (state.rs:73-91). */
export function applyMove(board: Board, piece: Piece, move: Move, player: Player): Board {
  const marker = myCells(player)[1];
  const cells = board.cells.map((cell) => (cell === 'a' ? '@' : cell === 's' ? '$' : cell));
  for (const offset of piece.occupied) cells[(move.y + offset.row) * board.width + move.x + offset.column] = marker;
  return { width: board.width, height: board.height, cells };
}

export function scoreBoard(board: Board): { readonly p1: number; readonly p2: number } {
  let p1 = 0;
  let p2 = 0;
  for (const cell of board.cells) {
    if (cell === '@' || cell === 'a') p1++;
    else if (cell === '$' || cell === 's') p2++;
  }
  return { p1, p2 };
}

export interface SimulateOptions {
  readonly seed: number;
  /** Generated board size (default 22x16, the repo demo size). Ignored when `board` is given. */
  readonly width?: number;
  readonly height?: number;
  /** A starting board to use instead of a generated one. */
  readonly board?: Board;
  /** Who plays p1 and p2 (default: the bot vs random-legal). */
  readonly players?: readonly [PlayerKind, PlayerKind];
  /** Safety cap on turns (default width * height). Legal one-cell pieces can leave scores unchanged. */
  readonly maxTurns?: number;
  /** Candidates kept per bot turn (default 5). */
  readonly topN?: number;
  /** Attach territory maps to the top N kept candidates (default 0). */
  readonly territoryTopN?: number;
  readonly piece?: PieceOptions;
}

export interface TurnRecord {
  readonly turn: number;
  readonly player: Player;
  readonly kind: PlayerKind;
  readonly piece: Piece;
  /** The chosen origin, or null when the player could not place (and is now out). */
  readonly move: Move | null;
  readonly legal: number;
  readonly evaluated: number;
  /** Top-N scored candidates (bot turns only). */
  readonly candidates: readonly Candidate[];
  /** Board after this turn: row-major cells joined into one string of width*height chars. */
  readonly board: string;
  readonly scores: { readonly p1: number; readonly p2: number };
}

export interface SimulationResult {
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly players: readonly [PlayerKind, PlayerKind];
  /** Starting board, same format as `TurnRecord.board`. */
  readonly initial: string;
  readonly turns: readonly TurnRecord[];
  readonly final: Board;
  readonly scores: { readonly p1: number; readonly p2: number };
  /** 0 on a draw. */
  readonly winner: Player | 0;
  /** True when the match ended because both players were out (false if `maxTurns` hit). */
  readonly finished: boolean;
}

/** Runs a whole seeded match. Same options → identical result. */
export function simulate(options: SimulateOptions): SimulationResult {
  const rng = createRng(options.seed);
  let board = options.board ?? generateBoard(rng, options.width ?? 22, options.height ?? 16);
  const players = options.players ?? (['bot', 'random'] as const);
  const maxTurns = options.maxTurns ?? board.width * board.height;
  const topN = options.topN ?? 5;
  const territoryTopN = options.territoryTopN ?? 0;
  const pieceOptions: PieceOptions = {
    maxSize: options.piece?.maxSize ?? Math.min(5, Math.max(2, Math.round(Math.min(board.width, board.height) / 5))),
    ...options.piece,
  };

  const initial = board.cells.join('');
  const out: [boolean, boolean] = [false, false];
  const turns: TurnRecord[] = [];
  let next: Player = 1;

  while (!(out[0] && out[1]) && turns.length < maxTurns) {
    if (out[next - 1]) next = otherPlayer(next);
    const player = next;
    const kind = players[player - 1] ?? 'bot';
    const piece = generatePiece(rng, pieceOptions);

    let move: Move | null = null;
    let legal = 0;
    let evaluated = 0;
    let candidates: Candidate[] = [];

    if (kind === 'bot') {
      const result = chooseMove(board, piece, player, { territory: Math.min(territoryTopN, topN) });
      move = result.move;
      legal = result.legal;
      evaluated = result.evaluated;
      candidates = result.candidates.slice(0, topN);
    } else {
      const moves = findValidMoves(board, piece, player);
      legal = moves.length;
      const pick = kind === 'greedy' ? moves[0] : moves[randomInt(rng, 0, Math.max(0, moves.length - 1))];
      move = pick === undefined ? null : { x: pick.column, y: pick.row };
    }

    if (move === null) out[player - 1] = true;
    else board = applyMove(board, piece, move, player);

    turns.push({ turn: turns.length + 1, player, kind, piece, move, legal, evaluated, candidates, board: board.cells.join(''), scores: scoreBoard(board) });
    next = otherPlayer(player);
  }

  const scores = scoreBoard(board);
  return {
    seed: options.seed,
    width: board.width,
    height: board.height,
    players,
    initial,
    turns,
    final: board,
    scores,
    winner: scores.p1 > scores.p2 ? 1 : scores.p2 > scores.p1 ? 2 : 0,
    finished: out[0] && out[1],
  };
}
