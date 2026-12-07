/**
 * Pure helpers for the GridDominion Match Lab and 4-panel Algorithm diagrams.
 * Imports directly from `src/lib/algorithms/filler` without reimplementing engine rules.
 */
import {
  applyMove,
  chooseMove,
  classifyBoard,
  createRng,
  EMPTY,
  findEnemyPositions,
  findValidMoves,
  freshCells,
  generateBoard,
  generatePiece,
  manhattanDistances,
  otherPlayer,
  scoreBoard,
  Territory,
  UNREACHABLE,
  boardFromRows,
  pieceFromRows,
  type Board,
  type Candidate,
  type Move,
  type Piece,
  type PieceOptions,
  type Player,
  type PlayerKind,
  type Position,
  type Rng,
  type SimulationResult,
  type TurnRecord,
} from '@/lib/algorithms/filler';
import { GD_PALETTE } from './fixtures';

export interface BoardViewport {
  readonly cellSize: number;
  readonly gutterLeft: number;
  readonly gutterTop: number;
  readonly gridX: number;
  readonly gridY: number;
  readonly gridWidth: number;
  readonly gridHeight: number;
}

/**
 * Computes crisp integer cell dimensions and centred grid origin for Canvas 2D rendering.
 */
export function computeBoardViewport(
  canvasWidth: number,
  canvasHeight: number,
  boardWidth: number,
  boardHeight: number,
  padding = 12,
): BoardViewport {
  const gutterLeft = 28;
  const gutterTop = 22;
  const availW = Math.max(24, canvasWidth - padding * 2 - gutterLeft);
  const availH = Math.max(24, canvasHeight - padding * 2 - gutterTop);
  const cellSize = Math.max(4, Math.floor(Math.min(availW / boardWidth, availH / boardHeight)));
  const gridWidth = cellSize * boardWidth;
  const gridHeight = cellSize * boardHeight;
  const totalW = gutterLeft + gridWidth;
  const totalH = gutterTop + gridHeight;
  const offsetX = Math.max(padding, Math.floor((canvasWidth - totalW) / 2));
  const offsetY = Math.max(padding, Math.floor((canvasHeight - totalH) / 2));
  return {
    cellSize,
    gutterLeft,
    gutterTop,
    gridX: offsetX + gutterLeft,
    gridY: offsetY + gutterTop,
    gridWidth,
    gridHeight,
  };
}

/**
 * Maps a canvas CSS pixel coordinate back to board `{ row, column }`, or null if outside grid.
 */
export function cellAtPointer(
  px: number,
  py: number,
  viewport: BoardViewport,
  boardWidth: number,
  boardHeight: number,
): Position | null {
  const relX = px - viewport.gridX;
  const relY = py - viewport.gridY;
  if (relX < 0 || relY < 0 || relX >= viewport.gridWidth || relY >= viewport.gridHeight) return null;
  const column = Math.floor(relX / viewport.cellSize);
  const row = Math.floor(relY / viewport.cellSize);
  if (row < 0 || row >= boardHeight || column < 0 || column >= boardWidth) return null;
  return { row, column };
}

/**
 * Returns a discrete SDL2-inspired rank colour for candidate markers.
 * Rank 1 (chosen move) is gold `#F5BF53`; next top ranks use mint `#65E3B7`; remaining legal
 * candidates step down to valid slate `#698499`.
 */
export function rankColor(rank: number, total: number): string {
  if (rank <= 1) return GD_PALETTE.selected;
  if (rank <= 3) return GD_PALETTE.fresh;
  const ratio = total <= 1 ? 1 : (rank - 1) / (total - 1);
  if (ratio <= 0.45) return '#58B6D6';
  return GD_PALETTE.valid;
}

export interface MatchRunnerOptions {
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly players: readonly [PlayerKind, PlayerKind];
  readonly maxTurns?: number;
  readonly topN?: number;
}

export interface MatchRunnerState {
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly players: readonly [PlayerKind, PlayerKind];
  readonly initial: string;
  readonly maxTurns: number;
  readonly topN: number;
  readonly pieceOptions: PieceOptions;
  readonly rng: Rng;
  board: Board;
  out: [boolean, boolean];
  next: Player;
  turns: TurnRecord[];
  done: boolean;
}

function randomInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Initialises an incremental match runner whose output is identical to `simulate()`.
 */
export function initMatchRunner(options: MatchRunnerOptions): MatchRunnerState {
  const rng = createRng(options.seed);
  const board = generateBoard(rng, options.width, options.height);
  const maxTurns = options.maxTurns ?? Math.min(board.width * board.height * 2, 1200);
  const topN = options.topN ?? 10;
  const pieceOptions: PieceOptions = {
    maxSize: Math.min(5, Math.max(2, Math.round(Math.min(board.width, board.height) / 5))),
  };
  return {
    seed: options.seed,
    width: board.width,
    height: board.height,
    players: options.players,
    initial: board.cells.join(''),
    maxTurns,
    topN,
    pieceOptions,
    rng,
    board,
    out: [false, false],
    next: 1,
    turns: [],
    done: false,
  };
}

/**
 * Advances the incremental simulation by at least 1 turn until `budgetMs` elapses or match ends.
 */
export function stepMatchChunk(
  state: MatchRunnerState,
  budgetMs = 12,
  now: () => number = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
): number {
  if (state.done) return 0;
  const start = now();
  let executed = 0;

  while (!(state.out[0] && state.out[1]) && state.turns.length < state.maxTurns) {
    if (executed > 0 && now() - start >= budgetMs) break;

    if (state.out[state.next - 1]) state.next = otherPlayer(state.next);
    const player = state.next;
    const kind = state.players[player - 1] ?? 'bot';
    const piece = generatePiece(state.rng, state.pieceOptions);

    let move: Move | null = null;
    let legal = 0;
    let evaluated = 0;
    let candidates: Candidate[] = [];

    if (kind === 'bot') {
      const result = chooseMove(state.board, piece, player, { territory: 0 });
      move = result.move;
      legal = result.legal;
      evaluated = result.evaluated;
      candidates = result.candidates.slice(0, state.topN);
    } else {
      const moves = findValidMoves(state.board, piece, player);
      legal = moves.length;
      const pick = kind === 'greedy' ? moves[0] : moves[randomInt(state.rng, 0, Math.max(0, moves.length - 1))];
      move = pick === undefined ? null : { x: pick.column, y: pick.row };
    }

    if (move === null) state.out[player - 1] = true;
    else state.board = applyMove(state.board, piece, move, player);

    state.turns.push({
      turn: state.turns.length + 1,
      player,
      kind,
      piece,
      move,
      legal,
      evaluated,
      candidates,
      board: state.board.cells.join(''),
      scores: scoreBoard(state.board),
    });

    state.next = otherPlayer(player);
    executed++;
  }

  if ((state.out[0] && state.out[1]) || state.turns.length >= state.maxTurns) {
    state.done = true;
  }

  return executed;
}

export function finalizeMatchRunner(state: MatchRunnerState): SimulationResult {
  const scores = scoreBoard(state.board);
  return {
    seed: state.seed,
    width: state.width,
    height: state.height,
    players: state.players,
    initial: state.initial,
    turns: state.turns,
    final: state.board,
    scores,
    winner: scores.p1 > scores.p2 ? 1 : scores.p2 > scores.p1 ? 2 : 0,
    finished: state.out[0] && state.out[1],
  };
}

export interface InspectedCandidate {
  readonly x: number;
  readonly y: number;
  readonly rank: number;
  readonly lead: number;
  readonly distance: number;
  readonly fresh: number;
  readonly owners: Uint8Array;
}

export interface TurnInspection {
  readonly boardBefore: Board;
  readonly piece: Piece;
  readonly player: Player;
  readonly legalOrigins: readonly Position[];
  readonly candidates: readonly Candidate[];
  readonly candidateByOrigin: ReadonlyMap<string, Candidate>;
  readonly territoryCache: Map<string, Uint8Array>;
}

export function originKey(x: number, y: number): string {
  return `${x},${y}`;
}

/**
 * Computes full candidate rankings + on-demand territory lookup for a single turn's board-before state.
 */
export function buildTurnInspection(boardBefore: Board, piece: Piece, player: Player): TurnInspection {
  const legalOrigins = findValidMoves(boardBefore, piece, player);
  const result = chooseMove(boardBefore, piece, player, { territory: Math.min(10, legalOrigins.length) });
  const candidateByOrigin = new Map<string, Candidate>();
  const territoryCache = new Map<string, Uint8Array>();

  for (const cand of result.candidates) {
    const key = originKey(cand.x, cand.y);
    candidateByOrigin.set(key, cand);
    if (cand.territory) territoryCache.set(key, cand.territory);
  }

  return {
    boardBefore,
    piece,
    player,
    legalOrigins,
    candidates: result.candidates,
    candidateByOrigin,
    territoryCache,
  };
}

/**
 * Returns (and caches) the BFS territory owner map for any legal origin on the inspected turn.
 */
export function getTerritoryForOrigin(inspection: TurnInspection, x: number, y: number): Uint8Array | null {
  const key = originKey(x, y);
  const cached = inspection.territoryCache.get(key);
  if (cached) return cached;

  const classes = classifyBoard(inspection.boardBefore, inspection.player);
  const fresh = freshCells(classes, inspection.boardBefore.width, inspection.piece, { row: y, column: x });
  const owners = new Uint8Array(inspection.boardBefore.width * inspection.boardBefore.height);
  const territory = new Territory(classes, inspection.boardBefore.width, inspection.boardBefore.height);
  territory.lead(fresh, owners);
  inspection.territoryCache.set(key, owners);
  return owners;
}

export interface AlgorithmPanelData {
  readonly width: number;
  readonly height: number;
  readonly boardCells: readonly string[];
  readonly piece: Piece;
  readonly legalOrigins: readonly Position[];
  readonly distances: readonly number[];
  readonly bestCandidate: Candidate;
  readonly bestOwners: readonly number[];
  readonly rankedCandidates: readonly Candidate[];
  readonly bestFreshIndices: readonly number[];
  readonly bestOverlapIndices: readonly number[];
}

/**
 * Computes the 4-panel Algorithm illustration dataset on a tiny fixed 8×6 board using the real engine.
 */
export function buildAlgorithmPanels(): AlgorithmPanelData {
  const board = boardFromRows([
    '........',
    '.@@.....',
    '..a.....',
    '........',
    '.....$s.',
    '........',
  ]);
  const piece = pieceFromRows(['OO', '.O']);
  const player: Player = 1;

  const legalOrigins = findValidMoves(board, piece, player);
  const enemies = findEnemyPositions(board, player);
  const distTyped = manhattanDistances(board.width, board.height, enemies);
  const distances = Array.from(distTyped, (v) => (v === UNREACHABLE ? -1 : v));

  const chosen = chooseMove(board, piece, player, { territory: true });
  const bestCandidate = chosen.candidates[0];
  if (!bestCandidate || !bestCandidate.territory) {
    throw new Error('Expected valid candidate for fixed algorithm panel fixture');
  }

  const classes = classifyBoard(board, player);
  const bestOrigin: Position = { row: bestCandidate.y, column: bestCandidate.x };
  const bestFreshIndices = freshCells(classes, board.width, piece, bestOrigin);
  const bestOverlapIndices: number[] = [];
  for (const offset of piece.occupied) {
    const idx = (bestOrigin.row + offset.row) * board.width + bestOrigin.column + offset.column;
    const cell = board.cells[idx];
    if (cell === '@' || cell === 'a') bestOverlapIndices.push(idx);
  }

  return {
    width: board.width,
    height: board.height,
    boardCells: board.cells,
    piece,
    legalOrigins,
    distances,
    bestCandidate,
    bestOwners: Array.from(bestCandidate.territory),
    rankedCandidates: chosen.candidates,
    bestFreshIndices,
    bestOverlapIndices,
  };
}

export function formatDistance(d: number): string {
  return Number.isFinite(d) ? String(d) : '∞';
}

export function boardFromFlatString(cells: string, width: number, height: number): Board {
  if (cells.length !== width * height) {
    throw new Error(`Expected ${width * height} cells, got ${cells.length}`);
  }
  return { width, height, cells: Array.from(cells) };
}

export function describeTurnSummary(
  turnIndex: number,
  totalTurns: number,
  turn: TurnRecord | null,
  scores: { readonly p1: number; readonly p2: number },
  finished: boolean,
  computing: boolean,
): string {
  if (computing) {
    return `Computing match turn ${totalTurns}. Score P1 ${scores.p1}, P2 ${scores.p2}.`;
  }
  if (!turn) {
    return `Initial board. Turn 0 of ${totalTurns}. Score P1 ${scores.p1}, P2 ${scores.p2}.`;
  }
  const moveText = turn.move ? `placed at column ${turn.move.x}, row ${turn.move.y}` : 'passed (no legal move)';
  const status = finished && turnIndex === totalTurns ? ' Match complete.' : '';
  return `Turn ${turn.turn} of ${totalTurns}: Player ${turn.player} (${turn.kind}) ${moveText}. Score P1 ${scores.p1}, P2 ${scores.p2}.${status}`;
}

export function getFreshSummary(board: Board, piece: Piece, origin: Position, player: Player): {
  fresh: number;
  overlap: Position | null;
} {
  let fresh = 0;
  let overlap: Position | null = null;
  for (const off of piece.occupied) {
    const r = origin.row + off.row;
    const c = origin.column + off.column;
    const ch = board.cells[r * board.width + c];
    if (ch === EMPTY) fresh++;
    else if ((player === 1 && (ch === '@' || ch === 'a')) || (player === 2 && (ch === '$' || ch === 's'))) {
      overlap = { row: r, column: c };
    }
  }
  return { fresh, overlap };
}
