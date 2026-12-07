import { LeminParseError, parseMap, type Graph, type LeminParseErrorCode } from './parse';
import {
  LeminSolveError,
  selectPaths,
  type LeminSolveErrorCode,
  type SearchBudget,
} from './paths';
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
  type SearchBudget,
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

/** Typed result returned by `trySolve` so callers can handle parse or budget limits without catching. */
export type SolveResult =
  | { readonly ok: true; readonly solution: LeminSolution }
  | {
      readonly ok: false;
      readonly kind: 'parse';
      readonly code: LeminParseErrorCode;
      readonly message: string;
      readonly line: number | null;
    }
  | {
      readonly ok: false;
      readonly kind: 'budget-exceeded';
      readonly code: 'budget-exceeded';
      readonly message: string;
    }
  | {
      readonly ok: false;
      readonly kind: 'solve';
      readonly code: Exclude<LeminSolveErrorCode, 'budget-exceeded'>;
      readonly message: string;
    };

/**
 * Parses a map, selects its paths and plays every turn.
 *
 * @throws {LeminParseError} for invalid input, {LeminSolveError} when no route
 * exists, the scheduler cannot place every ant, or a `budget` runs out.
 */
export function solve(text: string, budget?: SearchBudget): LeminSolution {
  const graph = parseMap(text);
  const paths = budget === undefined ? selectPaths(graph) : selectPaths(graph, budget);
  return { graph, ...schedule(graph, paths) };
}

/**
 * Parses and solves map text, returning a typed discriminated union including
 * `{ ok: false, kind: 'budget-exceeded', code: 'budget-exceeded', message }`
 * when a search cap trips.
 */
export function trySolve(text: string, budget?: SearchBudget): SolveResult {
  let graph: Graph;
  try {
    graph = parseMap(text);
  } catch (error) {
    if (error instanceof LeminParseError) {
      return {
        ok: false,
        kind: 'parse',
        code: error.code,
        message: error.message,
        line: error.line,
      };
    }
    throw error;
  }

  try {
    const paths = budget === undefined ? selectPaths(graph) : selectPaths(graph, budget);
    return { ok: true, solution: { graph, ...schedule(graph, paths) } };
  } catch (error) {
    if (error instanceof LeminSolveError) {
      if (error.code === 'budget-exceeded') {
        return {
          ok: false,
          kind: 'budget-exceeded',
          code: 'budget-exceeded',
          message: error.message,
        };
      }
      return {
        ok: false,
        kind: 'solve',
        code: error.code,
        message: error.message,
      };
    }
    throw error;
  }
}
