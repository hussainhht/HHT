// Manhattan distance transform to the nearest enemy cell. Mirrors `src/strategy.rs:92-143`.

import { enemyCells, type Board, type Player, type Position } from './types';

/**
 * Distance used when there is no enemy on the board (strategy.rs:16-17 uses `usize::MAX` with
 * saturating adds; `Infinity + 1 === Infinity` gives the same "every move ties" behaviour).
 */
export const UNREACHABLE = Number.POSITIVE_INFINITY;

/** `find_enemy_positions` — every enemy cell in row-major order (strategy.rs:92-106). */
export function findEnemyPositions(board: Board, player: Player): Position[] {
  const [enemy0, enemy1] = enemyCells(player);
  const positions: Position[] = [];
  for (let row = 0; row < board.height; row++) {
    for (let column = 0; column < board.width; column++) {
      const cell = board.cells[row * board.width + column];
      if (cell === enemy0 || cell === enemy1) positions.push({ row, column });
    }
  }
  return positions;
}

/**
 * `manhattan_distances` — two-pass distance transform (strategy.rs:108-143): sources at 0, a
 * top-left → bottom-right pass carrying distances down/right, then the reverse pass carrying
 * them up/left. Geometric only: it ignores walls. Result is row-major, length width*height.
 */
export function manhattanDistances(width: number, height: number, sources: readonly Position[]): Float64Array {
  const distance = new Float64Array(width * height).fill(UNREACHABLE);

  for (const source of sources) distance[source.row * width + source.column] = 0;

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const index = row * width + column;
      let value = distance[index] ?? UNREACHABLE;
      if (row > 0) value = Math.min(value, (distance[index - width] ?? UNREACHABLE) + 1);
      if (column > 0) value = Math.min(value, (distance[index - 1] ?? UNREACHABLE) + 1);
      distance[index] = value;
    }
  }

  for (let row = height - 1; row >= 0; row--) {
    for (let column = width - 1; column >= 0; column--) {
      const index = row * width + column;
      let value = distance[index] ?? UNREACHABLE;
      if (row + 1 < height) value = Math.min(value, (distance[index + width] ?? UNREACHABLE) + 1);
      if (column + 1 < width) value = Math.min(value, (distance[index + 1] ?? UNREACHABLE) + 1);
      distance[index] = value;
    }
  }

  return distance;
}
