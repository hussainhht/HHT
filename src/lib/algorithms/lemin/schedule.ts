/**
 * Ant distribution and turn simulation, ported from `handles/algorithm.go`
 * (`Simulate`, `computeAntDistribution`), `handles/findbistbath.go`
 * (`AssignAntsToPath`) and `handles/models.go` (`Ant.Move`) of
 * `hussainhht/3d-lim-in-solver` at commit 630309b.
 *
 * A turn is simulated in the same two phases as the original: first every ant
 * already in flight steps forward (paths in selection order, oldest ant
 * first), then one waiting ant is launched on every path that still has a
 * quota. That ordering is what makes the canonical output reproducible.
 *
 * Move semantics of `models.go:64-90`:
 * - a path is stored without the start room, so position 0 is the first room
 *   after the start and a launched ant is already "in" that room;
 * - an ant may enter the end room even when it is occupied;
 * - any other occupied room blocks the move (never happens for a disjoint
 *   path set, which is why a block is reported as an error here).
 */

import type { Graph } from './parse';
import { LeminSolveError, type Path } from './paths';

/** One ant stepping into a room. `from` is the start room on launch. */
export interface Move {
  readonly ant: number;
  readonly from: string;
  readonly to: string;
}

/** One printed line: the moves of a single turn, in output order. */
export interface Turn {
  /** 1-based turn number, matching `Result.Turns` indices. */
  readonly turn: number;
  readonly moves: readonly Move[];
}

/** The full solver result. */
export interface Schedule {
  /** The selected paths, longest first. */
  readonly paths: readonly Path[];
  /** How many ants each path is meant to carry, in path order. */
  readonly distribution: readonly number[];
  readonly turns: readonly Turn[];
}

/** Internal ant state; the path is implied by the list that holds it. */
interface AntState {
  readonly id: number;
  position: number;
}

/**
 * Number of ants per path, using the greedy "shortest length + fewest ants
 * first" rule of `computeAntDistribution` (`algorithm.go:96-134`).
 *
 * The original scores a path with `len(Rooms) + assigned`, not the true
 * remaining turns, and resolves ties by taking the first path in order. Both
 * details are preserved because they change which ant walks which route.
 */
export function distributeAnts(
  paths: readonly Path[],
  antCount: number,
): number[] {
  const distribution = new Array<number>(paths.length).fill(0);
  if (antCount <= 0) return distribution;
  if (paths.length === 0) {
    throw new LeminSolveError('No paths to distribute ants over', 'no-path');
  }

  let remaining = antCount;
  while (remaining > 0) {
    let minTurns = Number.POSITIVE_INFINITY;
    let best = -1;

    for (let index = 0; index < paths.length; index += 1) {
      const path = paths[index];
      if (path === undefined) continue;
      const turns = path.rooms.length + (distribution[index] ?? 0);
      if (turns < minTurns) {
        minTurns = turns;
        best = index;
      }
    }

    if (best < 0) {
      throw new LeminSolveError('No path accepts more ants', 'no-path');
    }
    distribution[best] = (distribution[best] ?? 0) + 1;
    remaining -= 1;
  }

  return distribution;
}

/**
 * Plays the colony turn by turn (`Simulate`, `algorithm.go:22-38`).
 *
 * @param graph the parsed map, used for the start/end names and ant count.
 * @param paths the selected paths, in the order produced by `selectPaths`.
 * @throws {LeminSolveError} when the paths cannot carry every ant.
 */
export function schedule(graph: Graph, paths: readonly Path[]): Schedule {
  if (paths.length === 0) {
    throw new LeminSolveError(
      `No paths found from ${graph.start} to ${graph.end}`,
      'no-path',
    );
  }

  const distribution = distributeAnts(paths, graph.antCount);
  const remaining = distribution.slice();

  const antsByPath: AntState[][] = paths.map(() => []);
  const occupant = new Map<string, number>();
  const turns: Turn[] = [];

  let nextAnt = 0;
  let doneAnts = 0;

  // The Go loop trusts the scheduler to terminate; a generous bound keeps a
  // future caller from hanging the browser on a malformed path set.
  let longestPath = 1;
  for (const path of paths) {
    longestPath = Math.max(longestPath, path.rooms.length);
  }
  const maxTurns = graph.antCount + longestPath * (paths.length + 1) + 1;

  while (doneAnts < graph.antCount) {
    if (turns.length >= maxTurns) {
      throw new LeminSolveError(
        `Simulation did not finish in ${maxTurns} turns`,
        'stalled',
      );
    }

    const moves: Move[] = [];

    // Phase 1: move every ant in flight, oldest ant first (models.go:64-90).
    for (let index = 0; index < paths.length; index += 1) {
      const path = paths[index];
      if (path === undefined) continue;

      const ants = antsByPath[index] ?? [];
      for (const ant of ants) {
        const from = path.rooms[ant.position];
        if (from === undefined) {
          throw new LeminSolveError(
            `Ant L${ant.id} has position ${ant.position} outside its path`,
            'stalled',
          );
        }

        const nextPosition = ant.position + 1;
        const to = path.rooms[nextPosition];
        if (to === undefined) {
          // models.go:66-68: a live ant never rests on the last room.
          throw new LeminSolveError(
            `Ant L${ant.id} already reached the end of its path`,
            'stalled',
          );
        }

        // models.go:73-77: only the end room may be entered while occupied.
        if (to !== graph.end && occupant.has(to)) {
          throw new LeminSolveError(
            `Ant L${ant.id} is blocked moving ${from} -> ${to}`,
            'blocked',
          );
        }

        if (occupant.get(from) === ant.id) occupant.delete(from);
        ant.position = nextPosition;

        if (to === graph.end) {
          doneAnts += 1;
        } else {
          occupant.set(to, ant.id);
        }

        moves.push({ ant: ant.id, from, to });
      }

      // Arrived ants leave the path, as `UpdatePath` removes them
      // (findallpath.go:219-221). Only the last room of a path is the end.
      antsByPath[index] = ants.filter(
        (ant) => ant.position !== path.rooms.length - 1,
      );
    }

    // Phase 2: launch one ant per path with a quota (findbistbath.go:40-78).
    for (let index = 0; index < paths.length; index += 1) {
      if ((remaining[index] ?? 0) <= 0) continue;

      const path = paths[index];
      const firstRoom = path?.rooms[0];
      if (path === undefined || firstRoom === undefined) continue;

      nextAnt += 1;
      remaining[index] = (remaining[index] ?? 0) - 1;

      if (path.rooms.length === 1) {
        // Direct start-end tunnel: the ant is done on its launch turn
        // (findbistbath.go:49-62). The original does not stop the loop here
        // either, so the code below stays a direct translation.
        doneAnts += 1;
        moves.push({ ant: nextAnt, from: graph.start, to: firstRoom });
        continue;
      }

      // Newest ant last; the move loop walks the list from the front, which
      // is oldest first, exactly like `path.Ants` walked backwards.
      (antsByPath[index] ?? []).push({ id: nextAnt, position: 0 });
      moves.push({ ant: nextAnt, from: graph.start, to: firstRoom });

      if (nextAnt >= graph.antCount) break;
    }

    turns.push({ turn: turns.length + 1, moves });
  }

  return { paths, distribution, turns };
}

/**
 * One line of CLI output (`DisplayMovement`, `printant.go:6-8`): moves are
 * separated by one space and the Go trailing space is trimmed.
 */
export function formatTurn(turn: Turn): string {
  return turn.moves.map((move) => `L${move.ant}-${move.to}`).join(' ');
}

/** Canonical text output: one line per turn (`RunAlgorithm`, algorithm.go:11-18). */
export function formatTurns(turns: readonly Turn[]): string[] {
  return turns.map(formatTurn);
}

/** Convenience for the CLI shape: the whole schedule joined by newlines. */
export function formatTurnsText(turns: readonly Turn[]): string {
  return formatTurns(turns).join('\n');
}
