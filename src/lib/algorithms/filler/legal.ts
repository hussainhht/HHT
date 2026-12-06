// Legal placement rule. Mirrors `src/game.rs:42-91`.
//
// A placement is legal when every *occupied* piece offset lands on the board, none lands on an
// enemy cell (`$`/`s` for player one), and exactly one lands on an own cell (`@`/`a`). Empty
// `.` margins of the piece are never checked, so they may hang past the right/bottom edge.
// Origins are non-negative only (Rust `usize`), so a piece whose filled cells all need a
// negative origin has no legal move here, exactly like the original bot.

import { EMPTY, myCells, enemyCells, type Board, type Piece, type Player, type Position } from './types';

export const CELL_EMPTY = 0;
export const CELL_MINE = 1;
export const CELL_ENEMY = 2;
/** Any other character: neither empty nor owned. It blocks territory, but does not block a placement. */
export const CELL_OTHER = 3;

/** One byte per cell, seen from `player`: empty / mine / enemy / other. Row-major. */
export function classifyBoard(board: Board, player: Player): Uint8Array {
  const [mine0, mine1] = myCells(player);
  const [enemy0, enemy1] = enemyCells(player);
  const classes = new Uint8Array(board.width * board.height);
  for (let index = 0; index < classes.length; index++) {
    const cell = board.cells[index];
    classes[index] =
      cell === EMPTY ? CELL_EMPTY : cell === mine0 || cell === mine1 ? CELL_MINE : cell === enemy0 || cell === enemy1 ? CELL_ENEMY : CELL_OTHER;
  }
  return classes;
}

/** Core of `is_valid_placement` on a pre-classified board (game.rs:42-75). */
export function isValidPlacementClassified(
  classes: Uint8Array,
  width: number,
  height: number,
  piece: Piece,
  originRow: number,
  originColumn: number,
): boolean {
  if (!Number.isInteger(originRow) || !Number.isInteger(originColumn) || originRow < 0 || originColumn < 0) return false;
  let ownOverlaps = 0;

  for (const cell of piece.occupied) {
    const row = originRow + cell.row;
    const column = originColumn + cell.column;
    if (row >= height || column >= width) return false;

    const boardCell = classes[row * width + column];
    if (boardCell === CELL_ENEMY) return false;
    if (boardCell === CELL_MINE) {
      ownOverlaps++;
      if (ownOverlaps > 1) return false;
    }
  }

  return ownOverlaps === 1;
}

/** `is_valid_placement` (game.rs:42-75). */
export function isValidPlacement(board: Board, piece: Piece, origin: Position, player: Player): boolean {
  return isValidPlacementClassified(classifyBoard(board, player), board.width, board.height, piece, origin.row, origin.column);
}

/** `find_valid_moves` on a pre-classified board: every legal origin in row-major order (game.rs:77-91). */
export function findValidMovesClassified(classes: Uint8Array, width: number, height: number, piece: Piece): Position[] {
  const moves: Position[] = [];
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      if (isValidPlacementClassified(classes, width, height, piece, row, column)) moves.push({ row, column });
    }
  }
  return moves;
}

/** `find_valid_moves` (game.rs:77-91). */
export function findValidMoves(board: Board, piece: Piece, player: Player): Position[] {
  return findValidMovesClassified(classifyBoard(board, player), board.width, board.height, piece);
}
