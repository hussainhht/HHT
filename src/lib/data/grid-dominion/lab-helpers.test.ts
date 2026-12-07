import { describe, expect, it } from 'vitest';
import { simulate } from '@/lib/algorithms/filler';
import {
  buildAlgorithmPanels,
  buildTurnInspection,
  cellAtPointer,
  computeBoardViewport,
  finalizeMatchRunner,
  formatDistance,
  getTerritoryForOrigin,
  initMatchRunner,
  rankColor,
  stepMatchChunk,
} from './lab-helpers';
import { GD_PALETTE } from './fixtures';

describe('grid-dominion lab helpers', () => {
  it('computes crisp integer viewport and maps pointer coordinates back to cells', () => {
    const vp = computeBoardViewport(640, 480, 20, 15, 12);
    expect(Number.isInteger(vp.cellSize)).toBe(true);
    expect(vp.cellSize).toBeGreaterThanOrEqual(20);
    expect(vp.gridWidth).toBe(20 * vp.cellSize);
    expect(vp.gridHeight).toBe(15 * vp.cellSize);

    expect(cellAtPointer(vp.gridX - 1, vp.gridY, vp, 20, 15)).toBeNull();
    expect(cellAtPointer(vp.gridX + 2, vp.gridY + 2, vp, 20, 15)).toEqual({ row: 0, column: 0 });
    expect(cellAtPointer(vp.gridX + vp.cellSize * 5 + 3, vp.gridY + vp.cellSize * 4 + 3, vp, 20, 15)).toEqual({
      row: 4,
      column: 5,
    });
    expect(cellAtPointer(vp.gridX + vp.gridWidth, vp.gridY + 2, vp, 20, 15)).toBeNull();
  });

  it('assigns gold to rank 1 and mint/slate to subsequent ranks', () => {
    expect(rankColor(1, 10)).toBe(GD_PALETTE.selected);
    expect(rankColor(2, 10)).toBe(GD_PALETTE.fresh);
    expect(rankColor(10, 10)).toBe(GD_PALETTE.valid);
  });

  it('chunked match runner matches simulate() output identically', () => {
    const opts = { seed: 42, width: 20, height: 15, players: ['bot', 'random'] as const, maxTurns: 400, topN: 10 };
    const expected = simulate(opts);

    const runner = initMatchRunner(opts);
    let clock = 0;
    let chunks = 0;
    while (!runner.done) {
      // Force single-turn chunks to verify slicing preserves exact RNG and turn state
      stepMatchChunk(runner, 0, () => clock++);
      chunks++;
    }
    const actual = finalizeMatchRunner(runner);

    expect(chunks).toBe(expected.turns.length);
    expect(actual).toEqual(expected);
  });

  it('inspects any legal origin and computes cached territory maps on demand', () => {
    const sim = simulate({ seed: 42, width: 20, height: 15, players: ['bot', 'random'], maxTurns: 20, topN: 10 });
    const playableIndex = sim.turns.findIndex((t) => t.legal > 0);
    expect(playableIndex).toBeGreaterThanOrEqual(0);
    const turn = sim.turns[playableIndex];
    expect(turn).toBeDefined();
    if (!turn) return;

    const boardCells = playableIndex === 0 ? sim.initial : (sim.turns[playableIndex - 1]?.board ?? sim.initial);
    const boardBefore = { width: sim.width, height: sim.height, cells: Array.from(boardCells) };
    const inspection = buildTurnInspection(boardBefore, turn.piece, turn.player);
    expect(inspection.legalOrigins.length).toBeGreaterThan(0);
    expect(inspection.candidates.length).toBe(inspection.legalOrigins.length);

    const chosen = inspection.candidates[0];
    expect(chosen).toBeDefined();
    if (chosen) {
      const owners = getTerritoryForOrigin(inspection, chosen.x, chosen.y);
      expect(owners).toBeInstanceOf(Uint8Array);
      expect(owners?.length).toBe(sim.width * sim.height);
    }
  });

  it('builds 4 algorithm illustration panels from the real Filler engine', () => {
    const panels = buildAlgorithmPanels();
    expect(panels.width).toBe(8);
    expect(panels.height).toBe(6);
    expect(panels.legalOrigins.length).toBeGreaterThan(1);
    expect(panels.distances.length).toBe(48);
    expect(panels.bestOwners.length).toBe(48);
    expect(panels.rankedCandidates[0]?.rank).toBe(1);
    expect(panels.bestOverlapIndices.length).toBe(1);
    expect(formatDistance(Number.POSITIVE_INFINITY)).toBe('∞');
    expect(formatDistance(4)).toBe('4');
  });
});
