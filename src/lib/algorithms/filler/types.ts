// Shared types for the GridDominion Filler port.
// Mirrors `src/game.rs` (Player, Position, Board, Piece) of the original Rust bot.

/** Player one owns `@`/`a`, player two owns `$`/`s` (game.rs:1-5, 26-40). */
export type Player = 1 | 2;

/** A piece cell offset or a move origin. `row`/`column` like game.rs:8-12. */
export interface Position {
  readonly row: number;
  readonly column: number;
}

/** Engine output coordinates: x = column, y = row (main.rs:52). */
export interface Move {
  readonly x: number;
  readonly y: number;
}

/**
 * The Anfield. `cells` is row-major and flat: `cells[row * width + column]` is one
 * character, exactly the `Vec<Vec<char>>` of game.rs:15-19 flattened.
 */
export interface Board {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly string[];
}

/**
 * A piece. Only occupied offsets are stored (game.rs:21-24, parser.rs:102-107);
 * `width`/`height` keep the bounding box (including empty margins) for display.
 */
export interface Piece {
  readonly width: number;
  readonly height: number;
  readonly occupied: readonly Position[];
}

export const EMPTY = '.';

/** Territory owner codes, as stored in `Candidate.territory` (strategy.rs:146-153). */
export const OWNER_NOBODY = 0;
export const OWNER_ME = 1;
export const OWNER_ENEMY = 2;
export const OWNER_TIED = 3;
export type Owner = typeof OWNER_NOBODY | typeof OWNER_ME | typeof OWNER_ENEMY | typeof OWNER_TIED;

/** `Player::my_cells` (game.rs:27-32). */
export function myCells(player: Player): readonly [string, string] {
  return player === 1 ? ['@', 'a'] : ['$', 's'];
}

/** `Player::enemy_cells` (game.rs:34-39). */
export function enemyCells(player: Player): readonly [string, string] {
  return player === 1 ? ['$', 's'] : ['@', 'a'];
}

export function otherPlayer(player: Player): Player {
  return player === 1 ? 2 : 1;
}

/** Builds a Board from row strings (test/fixture helper, like `board_from` in game.rs tests). */
export function boardFromRows(rows: readonly string[]): Board {
  const cells: string[] = [];
  let width = 0;
  rows.forEach((row, index) => {
    const chars = Array.from(row);
    if (index === 0) width = chars.length;
    else if (chars.length !== width) throw new Error(`row ${index} has ${chars.length} cells, expected ${width}`);
    for (const ch of chars) cells.push(ch);
  });
  return { width, height: rows.length, cells };
}

/** Row strings of a board, for display or snapshots. */
export function boardToRows(board: Board): string[] {
  const rows: string[] = [];
  for (let row = 0; row < board.height; row++) {
    rows.push(board.cells.slice(row * board.width, (row + 1) * board.width).join(''));
  }
  return rows;
}

/** Builds a Piece from row strings: anything other than `.` is occupied (`piece_from`, game.rs:107-119). */
export function pieceFromRows(rows: readonly string[]): Piece {
  const occupied: Position[] = [];
  let width = 0;
  rows.forEach((line, row) => {
    const chars = Array.from(line);
    width = Math.max(width, chars.length);
    chars.forEach((ch, column) => {
      if (ch !== EMPTY) occupied.push({ row, column });
    });
  });
  return { width, height: rows.length, occupied };
}

/** Row strings of a piece (`O` for occupied, `.` otherwise). */
export function pieceToRows(piece: Piece): string[] {
  const grid: string[][] = [];
  for (let row = 0; row < piece.height; row++) grid.push(new Array<string>(piece.width).fill(EMPTY));
  for (const cell of piece.occupied) {
    const line = grid[cell.row];
    if (line !== undefined && cell.column < piece.width) line[cell.column] = 'O';
  }
  return grid.map((line) => line.join(''));
}
