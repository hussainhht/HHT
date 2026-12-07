import { parseMap, type Graph } from './parse';
import { selectPaths } from './paths';
import { schedule, type Schedule } from './schedule';

export {
  LeminParseError,
  MAX_ANTS,
  neighbors,
  parseMap,
  type Graph,
  type LeminParseErrorCode,
  type Link,
  type Room,
} from './parse';

export {
  LeminSolveError,
  enumeratePaths,
  estimateRounds,
  selectPaths,
  type LeminSolveErrorCode,
  type Path,
} from './paths';

export {
  distributeAnts,
  formatTurn,
  formatTurns,
  formatTurnsText,
  schedule,
  type Move,
  type Schedule,
  type Turn,
} from './schedule';

/** A parsed map together with the schedule produced for it. */
export interface LeminSolution extends Schedule {
  readonly graph: Graph;
}

/**
 * Parses a map, selects its paths and plays every turn.
 *
 * @throws {LeminParseError} for invalid input, {LeminSolveError} when no route
 * exists or the scheduler cannot place every ant.
 */
export function solve(text: string): LeminSolution {
  const graph = parseMap(text);
  const paths = selectPaths(graph);
  return { graph, ...schedule(graph, paths) };
}
