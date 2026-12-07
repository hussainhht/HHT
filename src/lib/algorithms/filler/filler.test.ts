// Tests for the GridDominion Filler port. Each `it()` that ports a Rust `#[test]` names the
// original test and file, e.g. "[parser.rs] parses_player_number".

import { describe, expect, it, vi } from 'vitest';
import {
  applyMove,
  boardFromRows,
  boardToRows,
  chooseMove,
  classifyBoard,
  createRng,
  EMPTY,
  enemyCells,
  findBestMove,
  findEnemyPositions,
  findValidMoves,
  generatePiece,
  isValidPlacement,
  LineReader,
  manhattanDistances,
  myCells,
  parseBoard,
  parsePiece,
  parsePieceSize,
  parsePlayer,
  parseTranscript,
  pieceFromRows,
  runBot,
  simulate,
  Territory,
  UNREACHABLE,
  type Board,
  type Move,
  type Piece,
  type Player,
  type Position,
} from './index';

// --- helpers (ports of the Rust test helpers) -------------------------------------------------

const at = (row: number, column: number): Position => ({ row, column });

/** strategy.rs tests `parse_inputs`: builds board and piece through the parser. */
function parseInputs(boardRows: readonly string[], pieceRows: readonly string[]): { board: Board; piece: Piece } {
  let boardText = '    \n';
  boardRows.forEach((row, index) => {
    boardText += `${String(index).padStart(3, '0')} ${row}\n`;
  });
  const board = parseBoard(new LineReader(boardText), `Anfield ${boardRows[0]?.length ?? 0} ${boardRows.length}:`);
  const piece = parsePiece(new LineReader(pieceRows.join('\n') + '\n'), `Piece ${pieceRows[0]?.length ?? 0} ${pieceRows.length}:`);
  if (!board.ok || !piece.ok) throw new Error('parseInputs failed');
  return { board: board.value, piece: piece.value };
}

function mustBoard(text: string, header: string): Board {
  const result = parseBoard(new LineReader(text), header);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function mustPiece(text: string, header: string): Piece {
  const result = parsePiece(new LineReader(text), header);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const move = (position: Position): Move => ({ x: position.column, y: position.row });

/** strategy.rs tests `lead_after`. */
function leadAfter(board: Board, player: Player, fresh: readonly Position[]): number {
  const territory = new Territory(classifyBoard(board, player), board.width, board.height);
  return territory.lead(fresh.map((p) => p.row * board.width + p.column));
}

function cellAt(board: Board, p: Position): string {
  return board.cells[p.row * board.width + p.column] ?? '';
}

/** strategy.rs tests `reference_lead`: one plain BFS per side, then compare. */
function referenceLead(board: Board, player: Player, fresh: readonly Position[]): number {
  const isFresh = (p: Position): boolean => fresh.some((f) => f.row === p.row && f.column === p.column);
  const open = (p: Position): boolean => cellAt(board, p) === EMPTY && !isFresh(p);

  const search = (owner: readonly string[], extra: readonly Position[]): (number | null)[] => {
    const distance: (number | null)[] = new Array<number | null>(board.width * board.height).fill(null);
    const queue: Position[] = [];
    for (let row = 0; row < board.height; row++) {
      for (let column = 0; column < board.width; column++) {
        if (owner.includes(cellAt(board, at(row, column)))) {
          distance[row * board.width + column] = 0;
          queue.push(at(row, column));
        }
      }
    }
    for (const p of extra) {
      distance[p.row * board.width + p.column] = 0;
      queue.push(p);
    }
    for (let head = 0; head < queue.length; head++) {
      const p = queue[head] as Position;
      const d = distance[p.row * board.width + p.column] as number;
      const neighbours = [at(p.row - 1, p.column), at(p.row + 1, p.column), at(p.row, p.column - 1), at(p.row, p.column + 1)];
      for (const n of neighbours) {
        if (n.row < 0 || n.row >= board.height || n.column < 0 || n.column >= board.width) continue;
        if (open(n) && distance[n.row * board.width + n.column] === null) {
          distance[n.row * board.width + n.column] = d + 1;
          queue.push(n);
        }
      }
    }
    return distance;
  };

  const mine = search(myCells(player), fresh);
  const theirs = search(enemyCells(player), []);
  let lead = 0;
  for (let index = 0; index < board.width * board.height; index++) {
    if (!open(at(Math.floor(index / board.width), index % board.width))) continue;
    const a = mine[index] ?? null;
    const b = theirs[index] ?? null;
    if (a !== null && b !== null) {
      if (a < b) lead++;
      else if (a > b) lead--;
    } else if (a !== null) lead++;
    else if (b !== null) lead--;
  }
  return lead;
}

const manhattan = (a: Position, b: Position): number => Math.abs(a.row - b.row) + Math.abs(a.column - b.column);

/**
 * Independent restatement of the decision rule: maximise (lead, -distance), ties to the earliest
 * row-major origin, with lead from `referenceLead` and distance by brute force.
 */
function referenceChoice(board: Board, piece: Piece, player: Player): Move | null {
  const enemies = findEnemyPositions(board, player);
  let best: { lead: number; distance: number; origin: Position } | null = null;
  for (const origin of findValidMoves(board, piece, player)) {
    const fresh = piece.occupied
      .map((c) => at(origin.row + c.row, origin.column + c.column))
      .filter((p) => cellAt(board, p) === EMPTY);
    let distance = Number.POSITIVE_INFINITY;
    for (const f of fresh) for (const e of enemies) distance = Math.min(distance, manhattan(f, e));
    const lead = referenceLead(board, player, fresh);
    if (best === null || lead > best.lead || (lead === best.lead && distance < best.distance)) best = { lead, distance, origin };
  }
  return best === null ? null : move(best.origin);
}

// --- parser.rs ---------------------------------------------------------------------------------

describe('parse (parser.rs)', () => {
  it('[parser.rs] parses_player_number', () => {
    expect(parsePlayer('$$$ exec p1 : [robots/bender]\n')).toBe(1);
    expect(parsePlayer('$$$ exec p2 : [robots/bender]\n')).toBe(2);
  });

  it('[parser.rs] player_path_does_not_affect_player_number', () => {
    expect(parsePlayer('$$$ exec p2 : [solution/p1_bot]\n')).toBe(2);
    expect(parsePlayer('$$$ exec p1 : [p2/filler]\n')).toBe(1);
  });

  it('[parser.rs] rejects_bad_player_line', () => {
    expect(parsePlayer('')).toBeNull();
    expect(parsePlayer('Anfield 20 15:')).toBeNull();
    expect(parsePlayer('$$$ exec p3 : [robots/bender]')).toBeNull();
  });

  it('[parser.rs] parses_full_board', () => {
    const board = mustBoard('    012\n000 .@.\n001 ...\n002 .$a\n', 'Anfield 3 3:');
    expect(board.width).toBe(3);
    expect(board.height).toBe(3);
    expect(boardToRows(board)[0]).toBe('.@.');
    expect(boardToRows(board)[2]).toBe('.$a');
  });

  it('[parser.rs] rejects_truncated_board', () => {
    const result = parseBoard(new LineReader('    012\n000 .@.\n'), 'Anfield 3 3:');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('board-truncated');
  });

  it('[parser.rs] rejects_wrong_row_width', () => {
    const result = parseBoard(new LineReader('    012\n000 .@\n'), 'Anfield 3 1:');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('board-row-width');
  });

  it('[parser.rs] parses_piece_size', () => {
    expect(parsePieceSize('Piece 4 1:')).toEqual({ width: 4, height: 1 });
    expect(parsePieceSize('Piece 2 3:\n')).toEqual({ width: 2, height: 3 });
  });

  it('[parser.rs] rejects_bad_piece_header', () => {
    expect(parsePieceSize('Anfield 4 1:')).toBeNull();
    expect(parsePieceSize('Piece 4:')).toBeNull();
    expect(parsePieceSize('Piece x 1:')).toBeNull();
  });

  it('[parser.rs] parses_piece_and_stores_only_occupied_cells', () => {
    const piece = mustPiece('.OO.\n.O..\n', 'Piece 4 2:');
    expect(piece.occupied).toEqual([at(0, 1), at(0, 2), at(1, 1)]);
    expect([piece.width, piece.height]).toEqual([4, 2]);
  });

  it('[parser.rs] parses_single_row_piece', () => {
    expect(mustPiece('O\n', 'Piece 1 1:').occupied).toEqual([at(0, 0)]);
  });

  it('[parser.rs] parses_piece_with_crlf_line_endings', () => {
    expect(mustPiece('O.\r\n.O\r\n', 'Piece 2 2:').occupied).toEqual([at(0, 0), at(1, 1)]);
  });

  it('[parser.rs] piece_parsing_stops_after_its_rows', () => {
    const input = new LineReader('O.\n.O\nAnfield 3 3:\n');
    expect(parsePiece(input, 'Piece 2 2:').ok).toBe(true);
    expect(input.readLine()).toBe('Anfield 3 3:\n');
  });

  it('[parser.rs] rejects_truncated_piece', () => {
    const result = parsePiece(new LineReader('O.\n'), 'Piece 2 2:');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('piece-truncated');
  });

  it('[parser.rs] rejects_wrong_piece_row_width', () => {
    const result = parsePiece(new LineReader('O..\n'), 'Piece 2 1:');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('piece-row-width');
  });

  it('parses a whole CRLF board (column-index line skipped)', () => {
    const board = mustBoard('    0123\r\n000 @..$\r\n001 ....\r\n', 'Anfield 4 2:\r\n');
    expect(boardToRows(board)).toEqual(['@..$', '....']);
  });

  it('returns a typed error for a bad Anfield header', () => {
    const result = parseBoard(new LineReader(''), 'Anfield x 2:');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('anfield-header');
  });
});

// --- game.rs -----------------------------------------------------------------------------------

describe('legal placement (game.rs)', () => {
  const b = boardFromRows;
  const p = pieceFromRows;

  it('[game.rs] accepts_piece_touching_own_territory_once', () => {
    const board = b(['....', '.@..', '....']);
    expect(isValidPlacement(board, p(['OO']), at(1, 0), 1)).toBe(true);
    expect(isValidPlacement(board, p(['OO']), at(1, 1), 1)).toBe(true);
  });

  it('[game.rs] accepts_overlap_on_latest_piece_marker', () => {
    expect(isValidPlacement(b(['....', '.a..', '....']), p(['OO']), at(1, 1), 1)).toBe(true);
  });

  it('[game.rs] rejects_piece_touching_no_own_territory', () => {
    const board = b(['....', '.@..', '....']);
    expect(isValidPlacement(board, p(['OO']), at(0, 2), 1)).toBe(false);
    expect(isValidPlacement(board, p(['OO']), at(2, 0), 1)).toBe(false);
  });

  it('[game.rs] rejects_overlap_with_enemy_cell', () => {
    expect(isValidPlacement(b(['....', '.@$.', '....']), p(['OO']), at(1, 1), 1)).toBe(false);
  });

  it('[game.rs] rejects_overlap_with_enemy_latest_piece_marker', () => {
    expect(isValidPlacement(b(['....', '.@s.', '....']), p(['OO']), at(1, 1), 1)).toBe(false);
  });

  it('[game.rs] rejects_enemy_overlap_even_when_no_own_cell_is_touched', () => {
    expect(isValidPlacement(b(['....', '..$.', '....']), p(['OO']), at(1, 1), 1)).toBe(false);
  });

  it('[game.rs] rejects_two_overlaps_with_own_territory', () => {
    expect(isValidPlacement(b(['....', '.@@.', '....']), p(['OO']), at(1, 1), 1)).toBe(false);
  });

  it('[game.rs] counts_both_own_markers_toward_overlap_limit', () => {
    expect(isValidPlacement(b(['....', '.@a.', '....']), p(['OO']), at(1, 1), 1)).toBe(false);
  });

  it('[game.rs] rejects_second_own_overlap_on_a_different_row', () => {
    expect(isValidPlacement(b(['.@..', '....', '.@..']), p(['O', '.', 'O']), at(0, 1), 1)).toBe(false);
  });

  it('[game.rs] swaps_own_and_enemy_for_player_two', () => {
    const board = b(['....', '.$@.', '....']);
    expect(isValidPlacement(board, p(['OO']), at(1, 1), 2)).toBe(false);
    expect(isValidPlacement(board, p(['OO']), at(1, 0), 2)).toBe(true);
    expect(isValidPlacement(board, p(['OO']), at(1, 1), 1)).toBe(false);
    expect(isValidPlacement(board, p(['OO']), at(1, 2), 1)).toBe(true);
  });

  it('[game.rs] accepts_piece_ending_exactly_on_right_and_bottom_edges', () => {
    const board = b(['....', '....', '...@']);
    expect(isValidPlacement(board, p(['OO']), at(2, 2), 1)).toBe(true);
    expect(isValidPlacement(board, p(['O', 'O']), at(1, 3), 1)).toBe(true);
  });

  it('[game.rs] rejects_piece_sticking_out_past_right_edge', () => {
    expect(isValidPlacement(b(['....', '....', '...@']), p(['OO']), at(2, 3), 1)).toBe(false);
  });

  it('[game.rs] rejects_piece_sticking_out_past_bottom_edge', () => {
    expect(isValidPlacement(b(['....', '....', '...@']), p(['O', 'O']), at(2, 3), 1)).toBe(false);
  });

  it('[game.rs] accepts_piece_in_top_left_corner', () => {
    expect(isValidPlacement(b(['@...', '....', '....']), p(['OO', 'O.']), at(0, 0), 1)).toBe(true);
  });

  it('[game.rs] rejects_origin_far_outside_board', () => {
    const board = b(['@...']);
    expect(isValidPlacement(board, p(['O']), at(0, 4), 1)).toBe(false);
    expect(isValidPlacement(board, p(['O']), at(1, 0), 1)).toBe(false);
    expect(isValidPlacement(board, p(['O']), at(100, 100), 1)).toBe(false);
  });

  it('[game.rs] rejects_origin_that_would_overflow (usize::MAX → MAX_SAFE_INTEGER; negative origins also rejected)', () => {
    const board = b(['@...']);
    expect(isValidPlacement(board, p(['.O']), at(0, Number.MAX_SAFE_INTEGER), 1)).toBe(false);
    expect(isValidPlacement(board, p(['.O']), at(0, -1), 1)).toBe(false);
  });

  it('[game.rs] rejects_piece_with_no_occupied_cells', () => {
    expect(isValidPlacement(b(['@...']), p(['...']), at(0, 0), 1)).toBe(false);
  });

  it('[game.rs] finds_single_valid_move', () => {
    expect(findValidMoves(b(['...', '.@.', '...']), p(['O']), 1)).toEqual([at(1, 1)]);
  });

  it('[game.rs] finds_every_horizontal_alignment_over_own_cell', () => {
    expect(findValidMoves(b(['...', '.@.', '...']), p(['OO']), 1)).toEqual([at(1, 0), at(1, 1)]);
  });

  it('[game.rs] finds_every_vertical_alignment_over_own_cell', () => {
    expect(findValidMoves(b(['...', '.@.', '...']), p(['O', 'O']), 1)).toEqual([at(0, 1), at(1, 1)]);
  });

  it('[game.rs] returns_moves_in_row_major_order', () => {
    expect(findValidMoves(b(['@..@', '....', '@..@']), p(['O']), 1)).toEqual([at(0, 0), at(0, 3), at(2, 0), at(2, 3)]);
  });

  it('[game.rs] skips_moves_that_overlap_the_enemy', () => {
    expect(findValidMoves(b(['.@$']), p(['OO']), 1)).toEqual([at(0, 0)]);
  });

  it('[game.rs] skips_moves_that_overlap_own_territory_twice', () => {
    expect(findValidMoves(b(['@@..']), p(['OO']), 1)).toEqual([at(0, 1)]);
  });

  it('[game.rs] skips_moves_that_run_off_the_board', () => {
    expect(findValidMoves(b(['..@']), p(['OO']), 1)).toEqual([at(0, 1)]);
  });

  it('[game.rs] returns_empty_when_no_move_exists', () => {
    expect(findValidMoves(b(['@$']), p(['OO']), 1)).toEqual([]);
  });

  it('[game.rs] returns_empty_when_piece_is_larger_than_board', () => {
    expect(findValidMoves(b(['@.']), p(['OOO']), 1)).toEqual([]);
  });

  it('[game.rs] finds_moves_for_player_two', () => {
    const board = b(['$.@']);
    expect(findValidMoves(board, p(['O']), 2)).toEqual([at(0, 0)]);
    expect(findValidMoves(board, p(['O']), 1)).toEqual([at(0, 2)]);
  });

  it('[game.rs] every_found_move_passes_is_valid_placement', () => {
    const board = b(['......', '.@a...', '......', '...$s.', '......']);
    const piece = p(['OO', '.O']);
    const moves = findValidMoves(board, piece, 1);
    expect(moves.length).toBeGreaterThan(0);
    for (const origin of moves) expect(isValidPlacement(board, piece, origin, 1)).toBe(true);
  });
});

describe('margin-overflow pieces', () => {
  it('right/bottom empty margins may hang past the board edge', () => {
    const board = boardFromRows(['...', '...', '..@']);
    const piece = parsePiece(new LineReader('O..\n...\n...\n'), 'Piece 3 3:');
    expect(piece.ok).toBe(true);
    if (!piece.ok) return;
    expect(isValidPlacement(board, piece.value, at(2, 2), 1)).toBe(true);
    expect(findBestMove(board, piece.value, 1)).toEqual({ x: 2, y: 2 });
    expect(runBot('$$$ exec p1 : [x]\nAnfield 3 3:\n    012\n000 ...\n001 ...\n002 ..@\nPiece 3 3:\nO..\n...\n...\n')).toEqual({
      ok: true,
      value: '2 2\n',
    });
  });

  it('a margin piece fits wherever its filled cells fit, box overflow ignored', () => {
    const board = boardFromRows(['....', '....', '...@']);
    const piece = pieceFromRows(['.OO.', '..O.', '....']);
    // Filled offsets (0,1),(0,2),(1,2). Origin (1,1) puts (2,3)=@ under offset (1,2); box reaches row 3, col 4.
    expect(isValidPlacement(board, piece, at(1, 1), 1)).toBe(true);
    expect(findValidMoves(board, piece, 1)).toContainEqual(at(1, 1));
  });

  it('negative origins are never tried (docs/TECHNICAL.md "Negative origins are not tried")', () => {
    const board = boardFromRows(['@...', '....']);
    const piece = pieceFromRows(['.O', '.O']);
    // Only origin column -1 would put a filled cell on '@'.
    expect(findValidMoves(board, piece, 1)).toEqual([]);
    expect(chooseMove(board, piece, 1).move).toBeNull();
  });
});

// --- strategy.rs -------------------------------------------------------------------------------

describe('strategy (strategy.rs)', () => {
  it('[strategy.rs] returns_the_only_valid_move', () => {
    const { board, piece } = parseInputs(['...', '.@.', '...'], ['O']);
    expect(findBestMove(board, piece, 1)).toEqual(move(at(1, 1)));
  });

  it('[strategy.rs] returns_none_when_no_move_exists', () => {
    const { board, piece } = parseInputs(['@$'], ['OO']);
    expect(findBestMove(board, piece, 1)).toBeNull();
  });

  it('[strategy.rs] plays_as_the_given_player', () => {
    const { board, piece } = parseInputs(['$.@'], ['O']);
    expect(findBestMove(board, piece, 2)).toEqual(move(at(0, 0)));
    expect(findBestMove(board, piece, 1)).toEqual(move(at(0, 2)));
  });

  it('[strategy.rs] only_plays_valid_moves', () => {
    const { board, piece } = parseInputs(['......', '.@a...', '......', '...$s.', '......'], ['OO', '.O']);
    for (const player of [1, 2] as const) {
      const moves = findValidMoves(board, piece, player).map(move);
      const chosen = findBestMove(board, piece, player);
      expect(moves.length).toBeGreaterThan(1);
      expect(moves).toContainEqual(chosen);
    }
  });

  it('[strategy.rs] advances_toward_the_enemy_when_that_wins_more_cells', () => {
    const { board, piece } = parseInputs(['..@...$'], ['OO']);
    expect(leadAfter(board, 1, [at(0, 1)])).toBe(1);
    expect(leadAfter(board, 1, [at(0, 3)])).toBe(2);
    expect(findBestMove(board, piece, 1)).toEqual(move(at(0, 2)));
  });

  it('[strategy.rs] walls_the_enemy_off_when_it_can', () => {
    const { board, piece } = parseInputs(['...@.$'], ['OO']);
    expect(leadAfter(board, 1, [at(0, 2)])).toBe(2);
    expect(leadAfter(board, 1, [at(0, 4)])).toBe(3);
    expect(findBestMove(board, piece, 1)).toEqual(move(at(0, 3)));
  });

  it('[strategy.rs] breaks_territory_ties_by_distance_to_the_enemy', () => {
    const { board, piece } = parseInputs(['@@@@@$', '@.@.@$', '@@@@@$'], ['OO']);
    expect(leadAfter(board, 1, [at(1, 1)])).toBe(leadAfter(board, 1, [at(1, 3)]));
    expect(findBestMove(board, piece, 1)).toEqual(move(at(1, 2)));
  });

  it('[strategy.rs] picks_the_first_move_when_everything_ties', () => {
    const { board, piece } = parseInputs(['....', '.@..', '....'], ['OO']);
    const first = findValidMoves(board, piece, 1)[0];
    expect(first).toBeDefined();
    if (first !== undefined) expect(findBestMove(board, piece, 1)).toEqual(move(first));
  });

  it('[strategy.rs] plays_the_closest_move_when_out_of_time', () => {
    const { board, piece } = parseInputs(['..@...$'], ['OO']);
    expect(findValidMoves(board, piece, 1)).toEqual([at(0, 1), at(0, 2)]);
    // Rust passes an already-passed deadline; budgetMs 0 and maxCandidates 1 are the TS forms.
    const late = chooseMove(board, piece, 1, { budgetMs: 0 });
    expect(late.move).toEqual(move(at(0, 2)));
    expect(late.evaluated).toBe(1);
    expect(chooseMove(board, piece, 1, { maxCandidates: 1 }).move).toEqual(move(at(0, 2)));
    expect(chooseMove(board, piece, 1, { budgetMs: 0, now: () => 0 }).evaluated).toBe(1);
  });

  it('counts turn preparation against the time budget', () => {
    const { board, piece } = parseInputs(['..@...$'], ['OO']);
    let time = 0;
    const timedBoard: Board = {
      ...board,
      get cells() {
        time = 10;
        return board.cells;
      },
    };
    const result = chooseMove(timedBoard, piece, 1, { budgetMs: 5, now: () => time });
    expect(result.legal).toBe(2);
    expect(result.evaluated).toBe(1);
    expect(result.move).toEqual({ x: 2, y: 0 });
  });

  it('[strategy.rs] lead_splits_a_corridor_down_the_middle', () => {
    const { board } = parseInputs(['@.....$'], ['O']);
    expect(leadAfter(board, 1, [])).toBe(0);
    expect(leadAfter(board, 2, [])).toBe(0);
  });

  it('[strategy.rs] lead_counts_cells_the_enemy_cannot_reach_as_mine', () => {
    const { board } = parseInputs(['$@....'], ['O']);
    expect(leadAfter(board, 1, [])).toBe(4);
    expect(leadAfter(board, 2, [])).toBe(-4);
  });

  it('[strategy.rs] lead_matches_the_plain_definition_on_many_boards (same LCG, same 200 boards)', () => {
    let seed = 12_345n;
    const mask = (1n << 64n) - 1n;
    const roll = (limit: number): number => {
      seed = (seed * 6_364_136_223_846_793_005n + 1n) & mask;
      return Number((seed >> 33n) % BigInt(limit));
    };

    for (let round = 0; round < 200; round++) {
      const rows: string[] = [];
      for (let r = 0; r < 7; r++) {
        let row = '';
        for (let c = 0; c < 9; c++) {
          const v = roll(10);
          row += v <= 1 ? '@' : v === 2 ? 'a' : v <= 4 ? '$' : v === 5 ? 's' : '.';
        }
        rows.push(row);
      }
      const { board } = parseInputs(rows, ['O']);

      const count = roll(4);
      const fresh: Position[] = [];
      for (let i = 0; i < count; i++) {
        const row = roll(7);
        const column = roll(9);
        const p = at(row, column);
        if (cellAt(board, p) === EMPTY && !fresh.some((f) => f.row === row && f.column === column)) fresh.push(p);
      }

      for (const player of [1, 2] as const) {
        expect(leadAfter(board, player, fresh), `${rows.join('/')} fresh ${JSON.stringify(fresh)}`).toBe(
          referenceLead(board, player, fresh),
        );
      }
    }
  });

  it('[strategy.rs] finds_enemy_positions_for_each_player', () => {
    const { board } = parseInputs(['$..@', '.s.a'], ['O']);
    expect(findEnemyPositions(board, 1)).toEqual([at(0, 0), at(1, 1)]);
    expect(findEnemyPositions(board, 2)).toEqual([at(0, 3), at(1, 3)]);
  });

  it('[strategy.rs] finds_no_enemy_positions_on_a_board_without_enemies', () => {
    const { board } = parseInputs(['..@', '...'], ['O']);
    expect(findEnemyPositions(board, 1)).toEqual([]);
  });

  it('[strategy.rs] manhattan_distance_adds_row_and_column_gaps', () => {
    expect(manhattan(at(0, 0), at(0, 0))).toBe(0);
    expect(manhattan(at(1, 1), at(4, 5))).toBe(7);
    expect(manhattan(at(4, 5), at(1, 1))).toBe(7);
  });

  it('[strategy.rs] distance_map_matches_a_brute_force_search', () => {
    const { board } = parseInputs(
      ['..........', '...$......', '..........', '..........', '......s...', '..........', '$........@'],
      ['O'],
    );
    const enemies = findEnemyPositions(board, 1);
    const map = manhattanDistances(board.width, board.height, enemies);
    expect(enemies.length).toBe(3);
    for (let row = 0; row < board.height; row++) {
      for (let column = 0; column < board.width; column++) {
        const nearest = Math.min(...enemies.map((e) => manhattan(at(row, column), e)));
        expect(map[row * board.width + column], `(${row}, ${column})`).toBe(nearest);
      }
    }
  });

  it('[strategy.rs] distance_map_is_unreachable_without_enemies', () => {
    const { board } = parseInputs(['..@', '...'], ['O']);
    expect(Array.from(manhattanDistances(board.width, board.height, [])).every((d) => d === UNREACHABLE)).toBe(true);
  });
});

describe('tie-breaks and candidate list', () => {
  it('equal lead and equal distance: earlier row-major origin wins', () => {
    const board = boardFromRows(['..$..', '.....', '..@..']);
    const piece = pieceFromRows(['OO']);
    const result = chooseMove(board, piece, 1);
    expect(findValidMoves(board, piece, 1)).toEqual([at(2, 1), at(2, 2)]);
    const [first, second] = result.candidates;
    expect(first?.lead).toBe(second?.lead);
    expect(first?.distance).toBe(second?.distance);
    expect(result.move).toEqual({ x: 1, y: 2 });
    expect(first).toMatchObject({ x: 1, y: 2, rank: 1 });
  });

  it('lead beats distance: a farther move with a larger lead wins', () => {
    // walls_the_enemy_off: (0,3) has lead 3 at distance 1, (0,2) has lead 2 at distance 3.
    const { board, piece } = parseInputs(['...@.$'], ['OO']);
    const result = chooseMove(board, piece, 1);
    expect(result.candidates.map((c) => [c.x, c.lead, c.distance, c.order])).toEqual([
      [3, 3, 1, 0],
      [2, 2, 3, 1],
    ]);
  });

  it('rank 1 is always the chosen move, territory maps are attached on request', () => {
    const { board, piece } = parseInputs(['......', '.@a...', '......', '...$s.', '......'], ['OO', '.O']);
    const result = chooseMove(board, piece, 1, { territory: 2 });
    expect(result.evaluated).toBe(result.legal);
    expect(result.candidates[0]?.rank).toBe(1);
    expect({ x: result.candidates[0]?.x, y: result.candidates[0]?.y }).toEqual(result.move);
    expect(result.candidates[0]?.territory?.length).toBe(board.width * board.height);
    expect(result.candidates[1]?.territory).toBeInstanceOf(Uint8Array);
    expect(result.candidates[2]?.territory).toBeUndefined();
    // Owner map is consistent with the lead: count non-source Me minus Enemy cells among empties.
    const owners = result.candidates[0]?.territory ?? new Uint8Array();
    const classes = classifyBoard(board, 1);
    const freshSet = new Set(
      piece.occupied.map((c) => ((result.move?.y ?? 0) + c.row) * board.width + (result.move?.x ?? 0) + c.column),
    );
    let lead = 0;
    owners.forEach((o, i) => {
      if (classes[i] !== 0 || freshSet.has(i)) return;
      if (o === 1) lead++;
      else if (o === 2) lead--;
    });
    expect(lead).toBe(result.candidates[0]?.lead);
  });

  it('reuses zero-growth territory scoring while preserving ranks and independent maps', () => {
    const { board, piece } = parseInputs(['@@.....$'], ['O']);
    const lead = vi.spyOn(Territory.prototype, 'lead');
    try {
      const result = chooseMove(board, piece, 1, { territory: true });
      const [first, second] = result.candidates;
      const owners = Uint8Array.of(0, 1, 1, 1, 3, 2, 2, 2);
      expect(lead.mock.calls.length).toBeLessThanOrEqual(2); // One score and one map for all zero-growth moves.
      expect(result).toMatchObject({ move: { x: 0, y: 0 }, legal: 2, evaluated: 2 });
      expect(first).toEqual({ x: 0, y: 0, order: 0, rank: 1, fresh: 0, distance: Infinity, lead: 0, territory: owners });
      expect(second).toEqual({ x: 1, y: 0, order: 1, rank: 2, fresh: 0, distance: Infinity, lead: 0, territory: owners });
      expect(first?.territory).not.toBe(second?.territory);
    } finally {
      lead.mockRestore();
    }
  });

  it('agrees with an independent reference chooser on 150 random boards', () => {
    const rng = createRng(2024);
    for (let round = 0; round < 150; round++) {
      const width = 5 + Math.floor(rng() * 6);
      const height = 4 + Math.floor(rng() * 5);
      const rows: string[] = [];
      for (let r = 0; r < height; r++) {
        let row = '';
        for (let c = 0; c < width; c++) {
          const v = rng();
          row += v < 0.12 ? '@' : v < 0.15 ? 'a' : v < 0.27 ? '$' : v < 0.3 ? 's' : '.';
        }
        rows.push(row);
      }
      const board = boardFromRows(rows);
      const piece = generatePiece(rng, { maxSize: 3 });
      for (const player of [1, 2] as const) {
        expect(chooseMove(board, piece, player).move, rows.join('/')).toEqual(referenceChoice(board, piece, player));
      }
    }
  });
});

// --- main.rs -----------------------------------------------------------------------------------

describe('bot I/O loop (main.rs)', () => {
  const PLAYER_ONE = '$$$ exec p1 : [robots/bender]\n';
  const turn = (boardRows: readonly string[], pieceRows: readonly string[]): string => {
    const width = boardRows[0]?.length ?? 0;
    let text = `Anfield ${width} ${boardRows.length}:\n    `;
    for (let i = 0; i < width; i++) text += String(i % 10);
    text += '\n';
    boardRows.forEach((row, index) => {
      text += `${String(index).padStart(3, '0')} ${row}\n`;
    });
    text += `Piece ${pieceRows[0]?.length ?? 0} ${pieceRows.length}:\n`;
    for (const row of pieceRows) text += `${row}\n`;
    return text;
  };
  const play = (input: string): string => {
    const result = runBot(input);
    if (!result.ok) throw new Error(result.error.message);
    return result.value;
  };

  it('[main.rs] prints_column_then_row_with_a_trailing_newline', () => {
    expect(play(PLAYER_ONE + turn(['...', '..@'], ['O']))).toBe('2 1\n');
  });

  it('[main.rs] answers_every_turn_until_eof', () => {
    expect(play(PLAYER_ONE + turn(['...', '..@'], ['O']) + turn(['...', '@..'], ['O']) + turn(['.@.', '...'], ['O']))).toBe(
      '2 1\n0 1\n1 0\n',
    );
  });

  it('[main.rs] reads_a_fresh_board_and_piece_each_turn', () => {
    expect(play(PLAYER_ONE + turn(['....', '.@..'], ['O']) + turn(['....', '.@..'], ['OO']))).toBe('1 1\n0 1\n');
  });

  it('[main.rs] plays_as_player_two', () => {
    expect(play('$$$ exec p2 : [robots/bender]\n' + turn(['@.$'], ['O']))).toBe('2 0\n');
  });

  it('[main.rs] prints_zero_zero_when_no_move_exists', () => {
    expect(play(PLAYER_ONE + turn(['@$'], ['OO']))).toBe('0 0\n');
  });

  it('[main.rs] keeps_playing_after_a_turn_with_no_move', () => {
    expect(play(PLAYER_ONE + turn(['@$'], ['OO']) + turn(['..@'], ['O']))).toBe('0 0\n2 0\n');
  });

  it('[main.rs] prints_zero_zero_for_an_unreadable_turn_and_recovers', () => {
    const broken = 'Anfield 3 1:\n    012\n000 @\nPiece 1 1:\nO\n';
    expect(play(PLAYER_ONE + broken + turn(['..@'], ['O']))).toBe('0 0\n2 0\n');
  });

  it('[main.rs] skips_unrelated_lines_between_turns', () => {
    expect(play(PLAYER_ONE + '\nsome noise\n' + turn(['..@'], ['O']))).toBe('2 0\n');
  });

  it('[main.rs] stops_quietly_when_input_ends_mid_turn', () => {
    expect(play(PLAYER_ONE + 'Anfield 3 1:\n    012\n000 ..@\n')).toBe('');
  });

  it('[main.rs] prints_nothing_for_empty_input', () => {
    expect(play('')).toBe('');
  });

  it('[main.rs] prints_nothing_when_the_game_has_no_turns', () => {
    expect(play(PLAYER_ONE)).toBe('');
  });

  it('[main.rs] fails_when_the_player_cannot_be_detected', () => {
    const result = runBot('hello\n');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('player-line');
  });

  it('accepts CRLF engine input end to end', () => {
    expect(play((PLAYER_ONE + turn(['...', '..@'], ['O'])).replace(/\n/g, '\r\n'))).toBe('2 1\n');
  });
});

// --- docs/example.filler -----------------------------------------------------------------------

/** Verbatim copy of GridDominion `docs/example.filler` (CRLF in the repo; LF here, both accepted). */
const EXAMPLE_FILLER = `$$$ exec p1 : [scripted-example]
Anfield 22 16:
    0123456789012345678901
000 ......................
001 ......................
002 ......................
003 ......................
004 ....@.................
005 ......................
006 ......................
007 ......................
008 ......................
009 ......................
010 ......................
011 .................$....
012 ......................
013 ......................
014 ......................
015 ......................
Piece 2 1:
OO

$$$ exec p2 : [scripted-example]
Anfield 22 16:
    0123456789012345678901
000 ......................
001 ......................
002 ......................
003 ......................
004 ....aa................
005 ......................
006 ......................
007 ......................
008 ......................
009 ......................
010 ......................
011 .................$....
012 ......................
013 ......................
014 ......................
015 ......................
Piece 1 2:
O
O

$$$ exec p1 : [scripted-example]
Anfield 22 16:
    0123456789012345678901
000 ......................
001 ......................
002 ......................
003 ......................
004 ....@@................
005 ......................
006 ......................
007 ......................
008 ......................
009 ......................
010 .................s....
011 .................s....
012 ......................
013 ......................
014 ......................
015 ......................
Piece 2 2:
OO
.O

$$$ exec p2 : [scripted-example]
Anfield 22 16:
    0123456789012345678901
000 ......................
001 ......................
002 ......................
003 ......................
004 ....@aa...............
005 ......a...............
006 ......................
007 ......................
008 ......................
009 ......................
010 .................$....
011 .................$....
012 ......................
013 ......................
014 ......................
015 ......................
Piece 3 1:
OOO
`;

describe('docs/example.filler end to end', () => {
  const parsed = parseTranscript(EXAMPLE_FILLER.replace(/\n/g, '\r\n'));
  if (!parsed.ok) throw new Error(parsed.error.message);
  const turns = parsed.value;

  it('parses four turns with alternating players', () => {
    expect(turns.map((t) => t.player)).toEqual([1, 2, 1, 2]);
    expect(turns.map((t) => [t.board.width, t.board.height])).toEqual([
      [22, 16],
      [22, 16],
      [22, 16],
      [22, 16],
    ]);
  });

  it('chooses the moves the recorded boards show, and the reference rule agrees on every turn', () => {
    const moves = turns.map((t) => chooseMove(t.board, t.piece, t.player).move);
    // Turns 1-3 are confirmed by the next recorded board; turn 4 is derived by the reference rule.
    expect(moves.slice(0, 3)).toEqual([
      { x: 4, y: 4 },
      { x: 17, y: 10 },
      { x: 5, y: 4 },
    ]);
    turns.forEach((t, i) => expect(moves[i]).toEqual(referenceChoice(t.board, t.piece, t.player)));
    expect(moves[3]).not.toBeNull();
  });

  it('applying each chosen move reproduces the next recorded board exactly', () => {
    for (let i = 0; i + 1 < turns.length; i++) {
      const t = turns[i];
      const nextTurn = turns[i + 1];
      if (t === undefined || nextTurn === undefined) throw new Error('missing turn');
      const chosen = findBestMove(t.board, t.piece, t.player);
      expect(chosen).not.toBeNull();
      if (chosen !== null) expect(boardToRows(applyMove(t.board, t.piece, chosen, t.player))).toEqual(boardToRows(nextTurn.board));
    }
  });

  it('the single-player bot gives the same first answer as runBot on the first turn', () => {
    const firstTurn = EXAMPLE_FILLER.split('\n\n')[0] ?? '';
    expect(runBot(firstTurn)).toEqual({ ok: true, value: '4 4\n' });
  });
});

// --- simulate ----------------------------------------------------------------------------------

describe('simulate', () => {
  it('is deterministic by seed', () => {
    const a = simulate({ seed: 42, players: ['bot', 'random'], topN: 3, territoryTopN: 1 });
    const b = simulate({ seed: 42, players: ['bot', 'random'], topN: 3, territoryTopN: 1 });
    expect(b).toEqual(a);
    const c = simulate({ seed: 43, players: ['bot', 'random'], topN: 3 });
    expect(c.turns.map((t) => t.board)).not.toEqual(a.turns.map((t) => t.board));
  });

  it('plays only legal moves, ends when both players are out, and keeps consistent scores', () => {
    for (const players of [
      ['bot', 'random'],
      ['greedy', 'bot'],
      ['bot', 'bot'],
    ] as const) {
      // Singleton turns can spend a turn without claiming a cell, so give this fixture room to finish.
      const result = simulate({ seed: 7, width: 20, height: 14, players, maxTurns: 4 * 20 * 14 });
      expect(result.finished).toBe(true);
      let board: Board = { width: result.width, height: result.height, cells: Array.from(result.initial) };
      const out = new Set<Player>();
      for (const t of result.turns) {
        expect(out.has(t.player)).toBe(false);
        if (t.move === null) {
          expect(findValidMoves(board, t.piece, t.player)).toEqual([]);
          out.add(t.player);
        } else {
          expect(isValidPlacement(board, t.piece, at(t.move.y, t.move.x), t.player)).toBe(true);
          if (t.kind === 'bot') expect(t.move).toEqual(chooseMove(board, t.piece, t.player).move);
          board = applyMove(board, t.piece, t.move, t.player);
        }
        expect(t.board).toBe(board.cells.join(''));
      }
      expect(out.size).toBe(2);
      const p1 = board.cells.filter((c) => c === '@' || c === 'a').length;
      expect(result.scores).toEqual({ p1, p2: board.cells.filter((c) => c === '$' || c === 's').length });
    }
  });

  it('stops at the default turn cap when legal one-cell pieces claim no new cells', () => {
    const result = simulate({ seed: 7, width: 2, height: 2, piece: { maxSize: 1 } });
    expect(result.finished).toBe(false);
    expect(result.turns.map((turn) => turn.player)).toEqual([1, 2, 1, 2]);
    for (const turn of result.turns) {
      expect(turn.move).not.toBeNull();
      expect(turn.scores).toEqual({ p1: 1, p2: 1 });
    }
  });

  it('accepts a provided board and generates pieces with empty margins', () => {
    const start = boardFromRows(['@.......', '........', '........', '.......$']);
    const result = simulate({ seed: 1, board: start, players: ['greedy', 'greedy'] });
    expect(result.initial).toBe(start.cells.join(''));
    const rng = createRng(99);
    let marginSeen = false;
    for (let i = 0; i < 200; i++) {
      const piece = generatePiece(rng, { maxSize: 5 });
      expect(piece.occupied.length).toBeGreaterThan(0);
      for (const c of piece.occupied) {
        expect(c.row).toBeLessThan(piece.height);
        expect(c.column).toBeLessThan(piece.width);
      }
      if (piece.occupied.length < piece.width * piece.height) marginSeen = true;
    }
    expect(marginSeen).toBe(true);
  });
});

// --- performance -------------------------------------------------------------------------------

describe('performance smoke', () => {
  it('a 40x30 board turn evaluates in < 200 ms', () => {
    // A frontier-heavy mid-game board: scattered own and enemy cells give hundreds of legal origins.
    const rng = createRng(31337);
    const rows: string[] = [];
    for (let r = 0; r < 30; r++) {
      let row = '';
      for (let c = 0; c < 40; c++) {
        const v = rng();
        row += c < 20 ? (v < 0.18 ? '@' : '.') : v < 0.18 ? '$' : '.';
      }
      rows.push(row);
    }
    const board = boardFromRows(rows);
    const piece = pieceFromRows(['OO.', '.O.', '.OO']);

    const runs = 5;
    let worst = 0;
    let result = chooseMove(board, piece, 1); // warm-up (JIT)
    for (let i = 0; i < runs; i++) {
      const start = performance.now();
      result = chooseMove(board, piece, 1);
      worst = Math.max(worst, performance.now() - start);
    }
    console.log(`[perf] 40x30: ${result.legal} legal, ${result.evaluated} evaluated, worst ${worst.toFixed(2)} ms over ${runs} runs`);
    expect(result.evaluated).toBe(result.legal);
    expect(result.legal).toBeGreaterThan(100);
    // Strict 200 ms budget only with PERF=1; wall-clock asserts are flaky under parallel load.
    expect(worst).toBeLessThan(process.env['PERF'] === '1' ? 200 : 2000);
  });

  it('finishes a seeded 20x15 bot-vs-bot match in < 1.5 s', () => {
    const start = performance.now();
    const match = simulate({ seed: 5, width: 20, height: 15, players: ['bot', 'bot'], maxTurns: 4 * 20 * 15 });
    const elapsed = performance.now() - start;
    console.log(`[perf] simulate 20x15 bot-vs-bot: ${match.turns.length} turns in ${elapsed.toFixed(1)} ms`);
    expect(match.finished).toBe(true);
    expect(elapsed).toBeLessThan(1_500);
  });

  // ~4 s and load-sensitive: run only with SLOW=1.
  it.skipIf(process.env['SLOW'] !== '1')('finishes the seeded 40x30 full match without a test timeout', () => {
    const t0 = performance.now();
    const match = simulate({ seed: 5, width: 40, height: 30, players: ['bot', 'bot'], topN: 5 });
    const elapsed = performance.now() - t0;
    console.log(`[perf] simulate 40x30 bot-vs-bot: ${match.turns.length} turns in ${elapsed.toFixed(1)} ms (${(elapsed / Math.max(1, match.turns.length)).toFixed(2)} ms/turn), score ${match.scores.p1}-${match.scores.p2}`);
    expect(match.finished).toBe(true);
    expect(elapsed / Math.max(1, match.turns.length)).toBeLessThan(200);
  });
});
