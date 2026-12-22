import { simulate } from '../algorithms/filler';
import type { Match } from './props';

/**
 * One real game between the TypeScript port of the bot and the port's greedy opponent, played at build time.
 * Seed 4 is a contested one: the bot ends on 92 cells, its opponent on 74. The replay stops at the last piece placed.
 */
export function replay(): Match {
  const { initial, final, turns } = simulate({ seed: 4, width: 20, height: 15, players: ['bot', 'greedy'] });
  const owner = final.cells.map((c) => (c === '@' || c === 'a' ? 1 : c === '$' || c === 's' ? 2 : 0));
  const turn = owner.map((side, i) =>
    side && initial[i] === '.' ? turns.findIndex(({ board }) => board[i] !== '.') + 1 : 0,
  );
  return { turns: Math.max(...turn), owner, turn };
}
