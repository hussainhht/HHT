/**
 * Path enumeration and selection, a faithful port of
 * `handles/algorithm.go` (`BFS`) and `handles/findallpath.go`
 * (`FindPaths`, `findBestPaths`, `numberOfRounds`, `findBestCombination`)
 * from `hussainhht/3d-lim-in-solver` at commit 630309b.
 *
 * The original enumerates every simple path with a BFS, then searches all
 * vertex-disjoint subsets by backtracking and keeps the subset whose
 * binary-searched round estimate is smallest. Ties keep the first subset the
 * exclude-first walk reaches, exactly as the Go code does.
 *
 * Paths are lists of room names that exclude the start room and include the
 * end room, so `rooms.length - 1` is the number of tunnels an ant walks.
 */

import { neighbors, type Graph } from './parse';

/** One route: rooms after the start, ending at the end room. */
export interface Path {
  readonly rooms: readonly string[];
}

/** Failure code for a map no ant can cross, or a search that hit its cap. */
export type LeminSolveErrorCode =
  | 'no-path'
  | 'stalled'
  | 'blocked'
  | 'budget-exceeded';

/**
 * Optional caps for the two exponential parts of path selection, mirroring the
 * browser build of the original (`origin/livedemo:handles/browser.go`, queued
 * paths and backtracking candidates). Without a budget both searches run
 * unbounded, which is the Go behaviour and what the golden fixtures rely on.
 */
export interface SearchBudget {
  /** Maximum number of partial paths the BFS may queue, finished or not. */
  readonly maxPaths?: number;
  /** Maximum number of completed start-to-end paths accepted into subset selection. */
  readonly maxCandidatePaths?: number;
  /** Maximum number of disjoint subsets the backtracking search may score. */
  readonly maxExpansions?: number;
}

/** Raised when the graph or the simulation cannot produce a legal schedule. */
export class LeminSolveError extends Error {
  readonly code: LeminSolveErrorCode;

  constructor(message: string, code: LeminSolveErrorCode) {
    super(message);
    this.name = 'LeminSolveError';
    this.code = code;
  }
}

/** Sentinel used by the Go code for "no round count" (`findallpath.go:88`). */
const INFINITE_ROUNDS = Number.MAX_SAFE_INTEGER;

/**
 * All simple start-to-end paths in BFS order (`algorithm.go:50-89`).
 *
 * The queue starts with the start room's neighbours and a path is extended
 * only with rooms it does not contain yet, which keeps routes simple. The
 * start room itself is never part of a path.
 */
export function enumeratePaths(
  graph: Graph,
  budget: SearchBudget = {},
): Path[] {
  const results: Path[] = [];
  const queue: string[][] = [];
  const maxPaths = budget.maxPaths;
  const maxCandidatePaths = budget.maxCandidatePaths;

  let discovered = 0;
  const enqueue = (path: string[]): void => {
    discovered += 1;
    if (maxPaths !== undefined && discovered > maxPaths) {
      throw new LeminSolveError(
        `Path search exceeded ${maxPaths} queued paths`,
        'budget-exceeded',
      );
    }
    queue.push(path);
  };

  for (const first of neighbors(graph, graph.start)) {
    enqueue([first]);
  }

  let head = 0;
  while (head < queue.length) {
    const path = queue[head] ?? [];
    head += 1;

    const lastRoom = path[path.length - 1];
    if (lastRoom === undefined) continue;

    if (lastRoom === graph.end) {
      results.push({ rooms: path });
      if (maxCandidatePaths !== undefined && results.length > maxCandidatePaths) {
        throw new LeminSolveError(
          `Path search exceeded ${maxCandidatePaths} candidate paths`,
          'budget-exceeded',
        );
      }
      continue;
    }

    for (const next of neighbors(graph, lastRoom)) {
      // Skip rooms already in the path and the start room (algorithm.go:78-84).
      if (next === graph.start || path.includes(next)) continue;
      enqueue([...path, next]);
    }
  }

  return results;
}

/**
 * The path set the solver actually uses (`FindPaths`, `findallpath.go:10-31`):
 * the disjoint subset with the fewest estimated rounds, ordered longest first.
 *
 * @throws {LeminSolveError} when the end room is unreachable, the case the Go
 * CLI answers with `log.Fatal("No paths found from start to end")`.
 */
export function selectPaths(graph: Graph, budget: SearchBudget = {}): Path[] {
  const all = enumeratePaths(graph, budget);
  if (all.length === 0) {
    throw new LeminSolveError(
      `No paths found from ${graph.start} to ${graph.end}`,
      'no-path',
    );
  }

  const selected = findBestPaths(all, graph.antCount, budget.maxExpansions);
  // Descending length, as `sort.Slice` in findallpath.go:24-26. `Array#sort`
  // is stable, so equal lengths keep BFS order; Go's pdqsort uses insertion
  // sort below 12 elements, which is stable too.
  return selected.sort((a, b) => b.rooms.length - a.rooms.length);
}

/** Round estimate for a chosen path set, using the Go binary search. */
export function estimateRounds(
  paths: readonly Path[],
  antCount: number,
): number {
  const selected = paths.map(() => true);
  return selectionRounds(paths, selected, antCount);
}

/**
 * Backtracking subset search of `findallpath.go:34-64,167-210`.
 *
 * The walk is exclude-first in path index order, and a subset replaces the
 * best one only when it is strictly better, so ties resolve to the earliest
 * subset found — the behaviour the golden fixtures depend on.
 */
function findBestPaths(
  paths: readonly Path[],
  antCount: number,
  maxExpansions?: number,
): Path[] {
  const count = paths.length;
  const overlaps = buildOverlapMatrix(paths);

  const current = new Array<boolean>(count).fill(false);
  let best = new Array<boolean>(count).fill(false);
  let expansions = 0;

  // Iterative version of `tryPath`, so hundreds of paths cannot exhaust the
  // call stack. The visit order is identical to the recursive Go original.
  interface Frame {
    readonly index: number;
    phase: 'exclude' | 'include' | 'cleanup';
  }
  const stack: Frame[] = [{ index: 0, phase: 'exclude' }];

  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    if (frame === undefined) break;

    if (frame.index === count) {
      expansions += 1;
      if (maxExpansions !== undefined && expansions > maxExpansions) {
        throw new LeminSolveError(
          `Subset search exceeded ${maxExpansions} scored subsets`,
          'budget-exceeded',
        );
      }
      // Compare with the best subset (findallpath.go:176-186).
      if (compareRounds(paths, antCount, best, current) < 0) {
        best = current.slice();
      }
      stack.pop();
      continue;
    }

    if (frame.phase === 'exclude') {
      current[frame.index] = false;
      frame.phase = 'include';
      stack.push({ index: frame.index + 1, phase: 'exclude' });
      continue;
    }

    if (frame.phase === 'include') {
      frame.phase = 'cleanup';
      if (canInclude(frame.index, current, overlaps)) {
        current[frame.index] = true;
        stack.push({ index: frame.index + 1, phase: 'exclude' });
      }
      continue;
    }

    current[frame.index] = false;
    stack.pop();
  }

  const chosen: Path[] = [];
  for (let index = 0; index < count; index += 1) {
    const path = paths[index];
    if (best[index] === true && path !== undefined) chosen.push(path);
  }
  return chosen;
}

/** `-1` when `current` needs fewer rounds, `1` when `best` does, else `0`. */
function compareRounds(
  paths: readonly Path[],
  antCount: number,
  best: readonly boolean[],
  current: readonly boolean[],
): -1 | 0 | 1 {
  const bestRounds = selectionRounds(paths, best, antCount);
  const currentRounds = selectionRounds(paths, current, antCount);

  if (currentRounds < bestRounds) return -1;
  if (currentRounds > bestRounds) return 1;
  return 0;
}

/**
 * Whether `index` conflicts with an already included lower path
 * (`findallpath.go:193-205`). Overlap is symmetric, so only earlier indices
 * need checking.
 */
function canInclude(
  index: number,
  current: readonly boolean[],
  overlaps: readonly (readonly boolean[])[],
): boolean {
  const row = overlaps[index] ?? [];
  for (let other = 0; other < index; other += 1) {
    if (current[other] === true && row[other] === true) return false;
  }
  return true;
}

/**
 * Rounds needed to deliver every ant across the selected paths
 * (`roundsFor`, `findallpath.go:90-153`).
 *
 * `base` is `rooms.length - 1`, the number of tunnels of each path. A path of
 * base `b` delivers `max(0, T - b + 1)` ants in `T` rounds. The original
 * binary-searches `T` and keeps its early-exit safety net, including the
 * branch that returns `high` without proving it deliverable.
 */
function selectionRounds(
  paths: readonly Path[],
  selected: readonly boolean[],
  antCount: number,
): number {
  if (antCount <= 0) return INFINITE_ROUNDS;

  const base: number[] = [];
  for (let index = 0; index < paths.length; index += 1) {
    const path = paths[index];
    if (selected[index] === true && path !== undefined) {
      base.push(path.rooms.length - 1);
    }
  }
  if (base.length === 0) return INFINITE_ROUNDS;

  let minBase = base[0] ?? 0;
  let maxBase = minBase;
  for (const value of base) {
    if (value < minBase) minBase = value;
    if (value > maxBase) maxBase = value;
  }

  let low = minBase;
  let high = maxBase + antCount;

  const canDeliver = (rounds: number): boolean => {
    let sum = 0;
    for (const value of base) {
      const contribution = rounds - value + 1;
      if (contribution > 0) {
        sum += contribution;
        if (sum >= antCount) return true;
      }
    }
    return false;
  };

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (canDeliver(middle)) {
      high = middle;
    } else {
      low = middle + 1;
    }

    // Safety net of findallpath.go:143-149, kept verbatim.
    if (high - low <= 1) {
      return canDeliver(low) ? low : high;
    }
  }

  return low;
}

/**
 * `overlaps[i][j]` is true when two paths share a room other than the end
 * room (`pathsOverlap`, `findallpath.go:66-79`). Start is not stored in a
 * path, so it can never cause an overlap.
 */
function buildOverlapMatrix(
  paths: readonly Path[],
): boolean[][] {
  const usedRooms = paths.map((path) => {
    // Every room but the last one; the end room is shareable.
    return new Set(path.rooms.slice(0, Math.max(0, path.rooms.length - 1)));
  });

  const matrix: boolean[][] = [];
  for (let row = 0; row < paths.length; row += 1) {
    const rowRooms = usedRooms[row] ?? new Set<string>();
    const cells: boolean[] = [];
    for (let column = 0; column < paths.length; column += 1) {
      if (row === column) {
        cells.push(false);
        continue;
      }

      const otherRooms = usedRooms[column];
      let overlaps = false;
      if (otherRooms !== undefined) {
        // Probe the smaller set to keep the pair test short.
        const [small, large] =
          rowRooms.size <= otherRooms.size
            ? [rowRooms, otherRooms]
            : [otherRooms, rowRooms];
        for (const room of small) {
          if (large.has(room)) {
            overlaps = true;
            break;
          }
        }
      }
      cells.push(overlaps);
    }
    matrix.push(cells);
  }

  return matrix;
}
