/**
 * Build-time comparison for the path-selection section: on the same upstream
 * map (`example05.txt`), compares turns needed by:
 *   1. single shortest path (1 route),
 *   2. the solver's chosen room-disjoint subset (minimum rounds), and
 *   3. forcing a maximal disjoint set (maximum possible route count = 4).
 *
 * All numbers are computed directly with the ported engine at build time so
 * the table cannot drift from the solver.
 */
import {
  enumeratePaths,
  parseMap,
  schedule,
  selectPaths,
  type Graph,
  type Path,
} from '@/lib/algorithms/lemin';
import example05 from '@/lib/algorithms/lemin/fixtures/example05.json';

export interface AntsComparisonRow {
  readonly ants: number;
  readonly singleTurns: number;
  readonly singleTunnels: number;
  readonly chosenRoutes: number;
  readonly chosenTurns: number;
  readonly chosenTunnels: readonly number[];
  readonly forcedRoutes: number;
  readonly forcedTurns: number;
  readonly forcedTunnels: readonly number[];
}

export interface AntsComparison {
  readonly map: string;
  readonly file: string;
  readonly rows: readonly AntsComparisonRow[];
}

function sharesIntermediateRoom(a: readonly Path[], b: readonly Path[]): boolean {
  const used = new Set<string>();
  for (const path of a) {
    for (const room of path.rooms.slice(0, -1)) used.add(room);
  }
  for (const path of b) {
    for (const room of path.rooms.slice(0, -1)) {
      if (used.has(room)) return true;
    }
  }
  return false;
}

/** Every maximal-cardinality room-disjoint set of simple paths ("use the most routes"). */
function maximalCardinalitySets(paths: readonly Path[]): Path[][] {
  const sets: Path[][] = [];
  const walk = (index: number, chosen: Path[]): void => {
    if (index === paths.length) {
      sets.push(chosen);
      return;
    }
    walk(index + 1, chosen);
    const candidate = paths[index];
    if (candidate && !sharesIntermediateRoom(chosen, [candidate])) {
      walk(index + 1, [...chosen, candidate]);
    }
  };
  walk(0, []);
  const largest = Math.max(0, ...sets.map((set) => set.length));
  return sets.filter((set) => set.length === largest);
}

function tunnelLengths(paths: readonly Path[]): number[] {
  // Each path excludes start and includes end, so tunnels = rooms.length.
  return paths.map((p) => p.rooms.length);
}

function turnsFor(graph: Graph, paths: readonly Path[]): { turns: number; moves: number } | null {
  try {
    const result = schedule(graph, paths);
    return {
      turns: result.turns.length,
      moves: result.turns.reduce((sum, turn) => sum + turn.moves.length, 0),
    };
  } catch {
    return null;
  }
}

/**
 * Runs the real engine on `example05.txt` across increasing colony sizes.
 * Highlights 4 ants, where packing 4 disjoint routes forces longer detours
 * (7 turns) than the solver's balanced 2-route choice (6 turns).
 */
export function buildAntsComparison(
  antCounts: readonly number[] = [1, 4, 9, 20],
): AntsComparison {
  const base = parseMap(example05.map);
  const allPaths = enumeratePaths(base);
  const shortestPath = allPaths[0];
  const maxSets = maximalCardinalitySets(allPaths);
  const rows: AntsComparisonRow[] = [];

  for (const ants of antCounts) {
    const graph: Graph = { ...base, antCount: ants };
    const chosen = selectPaths(graph);
    const chosenResult = turnsFor(graph, chosen);
    const singleResult = shortestPath ? turnsFor(graph, [shortestPath]) : null;
    if (!chosenResult || !singleResult || !shortestPath) continue;

    let bestForced: { turns: number; moves: number; paths: Path[] } | null = null;
    for (const set of maxSets) {
      const sorted = [...set].sort((a, b) => b.rooms.length - a.rooms.length);
      const attempted = turnsFor(graph, sorted);
      if (!attempted) continue;
      const better =
        !bestForced ||
        attempted.turns < bestForced.turns ||
        (attempted.turns === bestForced.turns && attempted.moves < bestForced.moves);
      if (better) bestForced = { ...attempted, paths: sorted };
    }
    if (!bestForced) continue;

    rows.push({
      ants,
      singleTurns: singleResult.turns,
      singleTunnels: shortestPath.rooms.length,
      chosenRoutes: chosen.length,
      chosenTurns: chosenResult.turns,
      chosenTunnels: tunnelLengths(chosen),
      forcedRoutes: bestForced.paths.length,
      forcedTurns: bestForced.turns,
      forcedTunnels: tunnelLengths(bestForced.paths),
    });
  }

  return { map: example05.map, file: example05.file, rows };
}
