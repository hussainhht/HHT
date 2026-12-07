import { describe, expect, it } from 'vitest';
import { formatTurns, solve, trySolve } from '@/lib/algorithms/lemin';
import example00 from '@/lib/algorithms/lemin/fixtures/example00.json';
import example02 from '@/lib/algorithms/lemin/fixtures/example02.json';
import example04 from '@/lib/algorithms/lemin/fixtures/example04.json';
import example05 from '@/lib/algorithms/lemin/fixtures/example05.json';
import { LM_PRESETS, LM_SEARCH_BUDGET } from './fixtures';
import {
  activeTunnelKeys,
  colonyPlot,
  COLONY_VIEW,
  computeColonyLayout,
  initialPlayback,
  reducePlayback,
  replayAnts,
  tunnelKey,
} from './simulator-helpers';

describe('colony simulator', () => {
  const corridor = solve(example00.map);

  it.each(LM_PRESETS)('solves $file using the browser budget', (preset) => {
    const outcome = trySolve(preset.map, LM_SEARCH_BUDGET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.solution.turns).toHaveLength(preset.turns);
    expect(outcome.solution.graph.antCount).toBe(preset.ants);
  });

  it('preserves the Go replay output for the default map under the browser budget', () => {
    expect(formatTurns(solve(example05.map, LM_SEARCH_BUDGET).turns)).toEqual(example05.output);
  });

  it('fits the original coordinates without stretching either axis', () => {
    const { graph } = solve(example04.map);
    const { rooms, edges } = computeColonyLayout(graph);
    expect(rooms).toHaveLength(graph.rooms.size);
    expect(edges).toHaveLength(graph.links.length);

    for (const { x, y } of rooms) {
      expect(x).toBeGreaterThanOrEqual(COLONY_VIEW.pad);
      expect(x).toBeLessThanOrEqual(COLONY_VIEW.width - COLONY_VIEW.pad);
      expect(y).toBeGreaterThanOrEqual(COLONY_VIEW.pad);
      expect(y).toBeLessThanOrEqual(COLONY_VIEW.height - COLONY_VIEW.pad);
    }
    const byName = new Map(rooms.map((room) => [room.name, room]));
    const richard = byName.get('richard')!;
    const gilfoyle = byName.get('gilfoyle')!;
    const dinish = byName.get('dinish')!;
    const distanceA = Math.hypot(richard.x - gilfoyle.x, richard.y - gilfoyle.y);
    const distanceB = Math.hypot(dinish.x - gilfoyle.x, dinish.y - gilfoyle.y);
    expect(distanceA / distanceB).toBeCloseTo(Math.sqrt(45) / 6, 3);
  });

  it('marks endpoints, chosen paths and the tunnels used in a step', () => {
    const { graph } = corridor;
    const plot = colonyPlot(graph, corridor);
    expect(plot.routes).toEqual([{
      hue: '#62DEC2', rooms: '0 → 2 → 3 → 1', tunnels: 3, ants: 4,
    }]);
    expect(plot.rooms.filter((room) => room.endpoint).map((room) => room.name)).toEqual(['0', '1']);
    expect(plot.edges.every((edge) => edge.hue)).toBe(true);
    expect(activeTunnelKeys(corridor, 0).size).toBe(0);
    expect(activeTunnelKeys(corridor, 1)).toEqual(new Set([tunnelKey('2', '0')]));
  });

  it('replays every move and accounts for all ants including direct arrivals', () => {
    const { graph } = corridor;
    expect(replayAnts(graph, corridor, 0)).toEqual({ inTransit: new Map(), waiting: 4, arrived: 0 });
    expect(replayAnts(graph, corridor, 1)).toEqual({ inTransit: new Map([[1, '2']]), waiting: 3, arrived: 0 });
    expect(replayAnts(graph, corridor, 6)).toEqual({ inTransit: new Map(), waiting: 0, arrived: 4 });

    const direct = solve(example02.map);
    for (let turn = 0; turn <= direct.turns.length; turn += 1) {
      const { waiting, arrived, inTransit } = replayAnts(direct.graph, direct, turn);
      expect(waiting + arrived + inTransit.size).toBe(direct.graph.antCount);
    }
    expect(replayAnts(direct.graph, direct, 1).arrived).toBe(1);
  });
});

describe('colony transport', () => {
  it('clamps steps and pauses when the user steps back', () => {
    const start = initialPlayback(1);
    expect(reducePlayback(start, { type: 'prev' })).toEqual(start);
    const end = reducePlayback(start, { type: 'next' });
    expect(reducePlayback(end, { type: 'next' })).toEqual(end);
    expect(reducePlayback({ ...end, playing: true }, { type: 'prev' })).toEqual(start);
  });

  it('stops on the last turn and starts over when played again', () => {
    const start = initialPlayback(1);
    const playing = reducePlayback(start, { type: 'toggle' });
    const complete = reducePlayback(playing, { type: 'tick' });
    expect(complete).toEqual({ turn: 1, total: 1, playing: false });
    expect(reducePlayback(complete, { type: 'tick' })).toEqual(complete);
    expect(reducePlayback(complete, { type: 'toggle' })).toEqual(playing);
    expect(reducePlayback(playing, { type: 'toggle' })).toEqual(start);
  });

  it('pauses and returns to the start when reset or loaded', () => {
    const playing = { turn: 3, total: 8, playing: true };
    expect(reducePlayback(playing, { type: 'reset' })).toEqual(initialPlayback(8));
    expect(reducePlayback(playing, { type: 'load', total: 5 })).toEqual(initialPlayback(5));
  });
});
