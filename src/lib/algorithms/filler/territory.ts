// Territory lead: one shared multi-source BFS. Mirrors `src/strategy.rs:145-269`.
//
// All sources go into one FIFO at distance 0 — the move's fresh cells and my edge cells as Me,
// then the enemy's edge cells as Enemy. The search spreads over the board's original empty
// cells, up/down/left/right in that order. A neighbour already claimed at the *same* distance by
// a different side becomes Tied, and a Tied cell then spreads Tied. Each cell taken off the queue
// at distance >= 1 adds +1 (Me) or -1 (Enemy) to the lead; Tied and the sources count zero.

import { CELL_EMPTY, CELL_ENEMY, CELL_MINE } from './legal';
import { OWNER_ENEMY, OWNER_ME, OWNER_NOBODY, OWNER_TIED } from './types';

export class Territory {
  readonly width: number;
  readonly height: number;
  /** Empty neighbours of cell i occupy [neighbourStarts[i], neighbourStarts[i + 1]). */
  private readonly neighbourStarts: Uint32Array;
  private readonly neighbours: Int32Array;
  /** Only owned cells next to an empty cell can grow, so only they start the search. */
  private readonly myEdge: Int32Array;
  private readonly enemyEdge: Int32Array;
  private readonly owner: Uint8Array;
  private readonly distance: Uint32Array;
  private queue: Int32Array;

  /** `Territory::new` (strategy.rs:171-202). `classes` comes from `classifyBoard`. */
  constructor(classes: Uint8Array, width: number, height: number) {
    this.width = width;
    this.height = height;
    const size = width * height;
    const neighbourStarts = new Uint32Array(size + 1);
    const neighbours = new Int32Array(size * 4);
    const myEdge: number[] = [];
    const enemyEdge: number[] = [];
    let end = 0;
    for (let index = 0; index < size; index++) {
      const start = end;
      const row = Math.floor(index / width);
      const column = index - row * width;
      // Rust visits neighbours in this order: up, down, left, right.
      if (row > 0 && classes[index - width] === CELL_EMPTY) neighbours[end++] = index - width;
      if (row + 1 < height && classes[index + width] === CELL_EMPTY) neighbours[end++] = index + width;
      if (column > 0 && classes[index - 1] === CELL_EMPTY) neighbours[end++] = index - 1;
      if (column + 1 < width && classes[index + 1] === CELL_EMPTY) neighbours[end++] = index + 1;
      neighbourStarts[index + 1] = end;
      if (end === start) continue;
      if (classes[index] === CELL_MINE) myEdge.push(index);
      else if (classes[index] === CELL_ENEMY) enemyEdge.push(index);
    }
    this.neighbourStarts = neighbourStarts;
    this.neighbours = neighbours;
    this.myEdge = Int32Array.from(myEdge);
    this.enemyEdge = Int32Array.from(enemyEdge);
    this.owner = new Uint8Array(size);
    this.distance = new Uint32Array(size);
    this.queue = new Int32Array(size);
  }

  /**
   * `Territory::lead` (strategy.rs:204-254). `fresh` are the row-major indices of the empty
   * cells the move claims. When `out` is given, the final owner of every cell is copied into it
   * (0 nobody, 1 mine, 2 enemy, 3 tied — sources keep their side).
   */
  lead(fresh: ArrayLike<number>, out?: Uint8Array): number {
    const { owner, distance, myEdge, enemyEdge, neighbourStarts, neighbours } = this;
    owner.fill(OWNER_NOBODY);
    const capacity = owner.length + fresh.length;
    if (this.queue.length < capacity) this.queue = new Int32Array(capacity);
    const queue = this.queue;
    let tail = 0;

    for (let i = 0; i < fresh.length; i++) {
      const index = fresh[i] ?? 0;
      owner[index] = OWNER_ME;
      distance[index] = 0;
      queue[tail++] = index;
    }
    for (let i = 0; i < myEdge.length; i++) {
      const index = myEdge[i] ?? 0;
      owner[index] = OWNER_ME;
      distance[index] = 0;
      queue[tail++] = index;
    }
    for (let i = 0; i < enemyEdge.length; i++) {
      const index = enemyEdge[i] ?? 0;
      owner[index] = OWNER_ENEMY;
      distance[index] = 0;
      queue[tail++] = index;
    }

    let lead = 0;
    let next = 0;

    while (next < tail) {
      const index = queue[next++] ?? 0;
      const side = owner[index] ?? OWNER_NOBODY;
      const step = (distance[index] ?? 0) + 1;

      if (step > 1) {
        if (side === OWNER_ME) lead++;
        else if (side === OWNER_ENEMY) lead--;
      }

      const end = neighbourStarts[index + 1] ?? 0;
      for (let i = neighbourStarts[index] ?? 0; i < end; i++) {
        const neighbour = neighbours[i] ?? 0;
        const current = owner[neighbour];
        if (current === OWNER_NOBODY) {
          owner[neighbour] = side;
          distance[neighbour] = step;
          queue[tail++] = neighbour;
        } else if (distance[neighbour] === step && current !== side) {
          owner[neighbour] = OWNER_TIED;
        }
      }
    }

    if (out !== undefined) out.set(owner);
    return lead;
  }
}
