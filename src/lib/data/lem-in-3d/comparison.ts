/**
 * Build-time illustration for the mechanism section: on the same map, how many
 * turns does the engine's chosen route set need compared with forcing every
 * disjoint route? Numbers are computed here with the ported engine, so the
 * prose cannot drift from the solver.
 *
 * Server-only: imported by World.astro's frontmatter, never by the browser
 * island (the subset enumeration is exponential and has no place in a bundle).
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
  readonly chosenRoutes: number;
  readonly chosenTurns: number;
  readonly forcedRoutes: number;
  readonly forcedTurns: number;
}

export interface AntsComparison {
  readonly map: string;
  readonly file: string;
  readonly rows: readonly AntsComparisonRow[];
}

function sharesIntermediateRoom(a: readonly Path[], b: readonly Path[]): boolean {
  const used = new Set<string>();
  for (const path of a) for (const room of path.rooms.slice(0, -1)) used.add(room);
  for (const path of b) for (const room of path.rooms.slice(0, -1)) if (used.has(room)) return true;
  return false;
}

/** Every maximal room-disjoint set of simple paths (the "use them all" plan). */
function maximalSets(paths: readonly Path[]): Path[][] {
  const sets: Path[][] = [];
  const walk = (index: number, chosen: Path[]): void => {
    if (index === paths.length) {
      sets.push(chosen);
      return;
    }
    walk(index + 1, chosen);
    const candidate = paths[index];
    if (candidate && !sharesIntermediateRoom(chosen, [candidate])) walk(index + 1, [...chosen, candidate]);
  };
  walk(0, []);
  const largest = Math.max(0, ...sets.map((set) => set.length));
  return sets.filter((set) => set.length === largest);
}

function turnsFor(graph: Graph, paths: readonly Path[]): { turns: number; moves: number } | null {
  try {
    const result = schedule(graph, paths);
    return { turns: result.turns.length, moves: result.turns.reduce((sum, turn) => sum + turn.moves.length, 0) };
  } catch {
    return null;
  }
}

/** example05 overridden to fewer ants than the fixture ships with. */
export function buildAntsComparison(
  antCounts: readonly number[] = [1, 4, 9],
): AntsComparison {
  const base = parseMap(example05.map);
  const rows: AntsComparisonRow[] = [];

  for (const ants of antCounts) {
    const graph: Graph = { ...base, antCount: ants };
    const chosen = selectPaths(graph);
    const chosenResult = turnsFor(graph, chosen);
    if (!chosenResult) continue;

    let bestForced: { turns: number; moves: number; routes: number } | null = null;
    for (const set of maximalSets(enumeratePaths(graph))) {
      const attempted = turnsFor(graph, set);
      if (!attempted) continue;
      const better =
        !bestForced ||
        attempted.turns < bestForced.turns ||
        (attempted.turns === bestForced.turns && attempted.moves < bestForced.moves);
      if (better) bestForced = { ...attempted, routes: set.length };
    }
    if (!bestForced) continue;

    rows.push({
      ants,
      chosenRoutes: chosen.length,
      chosenTurns: chosenResult.turns,
      forcedRoutes: bestForced.routes,
      forcedTurns: bestForced.turns,
    });
  }

  return { map: example05.map, file: example05.file, rows };
}
