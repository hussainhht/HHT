import { describe, expect, it } from 'vitest';
import {
  enumeratePaths,
  formatTurns,
  LeminSolveError,
  parseMap,
  selectPaths,
} from '@/lib/algorithms/lemin';
import example00 from '@/lib/algorithms/lemin/fixtures/example00.json';
import example04 from '@/lib/algorithms/lemin/fixtures/example04.json';
import example05 from '@/lib/algorithms/lemin/fixtures/example05.json';
import { buildAntsComparison } from './comparison';
import { LM_PRESETS, LM_SEARCH_BUDGET } from './fixtures';
import {
  activeTunnelKeys,
  buildPathEdgeIndex,
  buildRouteIndex,
  COLONY_VIEW,
  computeAntFrame,
  computeColonyLayout,
  computeViewMetrics,
  describeOutcomeFailure,
  describeStep,
  describeTurn,
  initialPlayback,
  placeAnts,
  reducePlayback,
  replayAnts,
  solveMapText,
  summarisePaths,
  tunnelKey,
  turnLine,
  type PlaybackState,
} from './simulator-helpers';

const desktop = 1100;
const mobile = 350;

describe('colony layout', () => {
  it('fits every room inside the design box and preserves distances', () => {
    const graph = parseMap(example04.map);
    const layout = computeColonyLayout(graph);

    expect(layout.width).toBe(COLONY_VIEW.width);
    expect(layout.height).toBe(COLONY_VIEW.height);
    expect(layout.rooms).toHaveLength(graph.rooms.size);
    expect(layout.edges).toHaveLength(graph.links.length);

    for (const room of layout.rooms) {
      expect(room.x).toBeGreaterThanOrEqual(COLONY_VIEW.pad - 0.5);
      expect(room.x).toBeLessThanOrEqual(COLONY_VIEW.width - COLONY_VIEW.pad + 0.5);
      expect(room.y).toBeGreaterThanOrEqual(COLONY_VIEW.pad - 0.5);
      expect(room.y).toBeLessThanOrEqual(COLONY_VIEW.height - COLONY_VIEW.pad + 0.5);
    }

    // Distance ratios survive the fit: richard(0,6) → gilfoyle(6,3) vs dinish(6,9) → gilfoyle(6,3).
    const byName = new Map(layout.rooms.map((room) => [room.name, room]));
    const richard = byName.get('richard');
    const gilfoyle = byName.get('gilfoyle');
    const dinish = byName.get('dinish');
    expect(richard && gilfoyle && dinish).toBeTruthy();
    if (!richard || !gilfoyle || !dinish) return;

    const horizontal = Math.hypot(richard.x - gilfoyle.x, richard.y - gilfoyle.y);
    const vertical = Math.hypot(dinish.x - gilfoyle.x, dinish.y - gilfoyle.y);
    expect(horizontal / vertical).toBeCloseTo(Math.sqrt(45) / 6, 2);
  });

  it('writes the outermost rooms on their outside edge', () => {
    const layout = computeColonyLayout(parseMap(example04.map));
    const byName = new Map(layout.rooms.map((room) => [room.name, room]));
    expect(byName.get('richard')?.labelSide).toBe('left');
    expect(byName.get('peter')?.labelSide).toBe('right');
    expect(byName.get('richard')?.isStart).toBe(true);
    expect(byName.get('peter')?.isEnd).toBe(true);
  });

  it('centres a flat map vertically instead of dividing by a zero span', () => {
    const layout = computeColonyLayout(parseMap('2\n##start\na 0 4\nb 8 4\n##end\nc 16 4\na-b\nb-c'));
    expect(layout.rooms.map((room) => room.name)).toEqual(['a', 'b', 'c']);
    for (const room of layout.rooms) {
      expect(Number.isFinite(room.x)).toBe(true);
      expect(Number.isFinite(room.y)).toBe(true);
      expect(room.y).toBeCloseTo(COLONY_VIEW.height / 2, 0);
    }
    expect(layout.rooms[0]?.x).toBeLessThan(layout.rooms[1]?.x ?? 0);
  });
});

describe('view metrics', () => {
  it('keeps rooms and labels at a readable optical size across widths', () => {
    const layout = computeColonyLayout(parseMap(example05.map));
    const wide = computeViewMetrics(layout, desktop);
    const narrow = computeViewMetrics(layout, mobile);

    expect(wide.pxPerUnit).toBeCloseTo(desktop / COLONY_VIEW.width, 5);
    expect(narrow.pxPerUnit).toBeCloseTo(mobile / COLONY_VIEW.width, 5);

    for (const metrics of [wide, narrow]) {
      const roomPx = metrics.roomRadius * metrics.pxPerUnit;
      const labelPx = metrics.labelSize * metrics.pxPerUnit;
      const antPx = metrics.antRadius * metrics.pxPerUnit;
      expect(roomPx).toBeGreaterThanOrEqual(2.9);
      expect(roomPx).toBeLessThanOrEqual(9.1);
      expect(labelPx).toBeGreaterThanOrEqual(8.4);
      expect(labelPx).toBeLessThanOrEqual(12.1);
      expect(antPx).toBeGreaterThanOrEqual(2.1);
      expect(antPx).toBeLessThanOrEqual(4.5);
    }
  });

  it('shrinks rooms on dense maps and falls back safely on a zero width', () => {
    const line = Array.from({ length: 60 }, (_, index) => `r${index} ${index} 0`).join('\n');
    const dense = computeColonyLayout(parseMap(`2\n##start\n${line}\n##end\nendroom 60 0\nr0-endroom`));
    const metrics = computeViewMetrics(dense, desktop);
    expect(metrics.roomRadius * metrics.pxPerUnit).toBeLessThan(7.5);

    const fallback = computeViewMetrics(dense, 0);
    expect(fallback.pxPerUnit).toBe(1);
    expect(fallback.roomRadius).toBeGreaterThanOrEqual(3);
  });
});

describe('ant playback state & tunnel interpolation', () => {
  const graph = parseMap(example00.map);
  const solved = solveMapText(example00.map);
  if (!solved.ok) throw new Error('example00 must solve');

  it('starts every ant at the start room and walks moves forward', () => {
    const before = replayAnts(graph, solved.result, 0);
    expect([...before.positions.values()].every((room) => room === graph.start)).toBe(true);
    expect(before.launched.size).toBe(0);

    const afterFirst = replayAnts(graph, solved.result, 1);
    expect(afterFirst.positions.get(1)).toBe('2');
    expect(afterFirst.launched.has(1)).toBe(true);
    expect(afterFirst.launched.size).toBe(1);

    const afterAll = replayAnts(graph, solved.result, 99);
    expect([...afterAll.positions.values()].every((room) => room === graph.end)).toBe(true);
  });

  it('counts start, tunnel and arrived ants for every turn', () => {
    for (let turn = 0; turn <= solved.result.turns.length; turn += 1) {
      const stats = describeTurn(graph, solved.result, turn);
      expect(stats.atStart + stats.inTunnels + stats.arrived).toBe(graph.antCount);
      expect(stats.total).toBe(example00.turns);
    }
    expect(describeTurn(graph, solved.result, 0)).toEqual({
      turn: 0,
      total: 6,
      atStart: 4,
      inTunnels: 0,
      arrived: 0,
    });
    expect(describeTurn(graph, solved.result, 6).arrived).toBe(4);
  });

  it('places crowded ants apart, interpolates along tunnels, and marks active edges', () => {
    const layout = computeColonyLayout(graph);
    const metrics = computeViewMetrics(layout, desktop);
    const routes = buildRouteIndex(graph, solved.result.paths);
    const edgeRoutes = buildPathEdgeIndex(graph, solved.result.paths);

    expect(edgeRoutes.get(tunnelKey('0', '2'))).toBe(0);
    expect(activeTunnelKeys(solved.result, 1).has(tunnelKey('0', '2'))).toBe(true);

    const state = replayAnts(graph, solved.result, 0);
    const ants = placeAnts(graph, layout, state, metrics, routes);
    expect(ants).toHaveLength(4);
    expect(new Set(ants.map((ant) => `${ant.x},${ant.y}`)).size).toBe(4);
    expect(placeAnts(graph, layout, state, metrics, routes, 2)).toHaveLength(2);

    // Mid-turn interpolation places ant L1 halfway between room '0' and room '2'.
    const r0 = layout.rooms.find((r) => r.name === '0')!;
    const r2 = layout.rooms.find((r) => r.name === '2')!;
    const midFrame = computeAntFrame(graph, layout, solved.result, 1, 0.5, metrics, routes, edgeRoutes);
    const ant1 = midFrame.find((a) => a.id === 1)!;
    expect(ant1.moving).toBe(true);
    expect(ant1.phase).toBe('transit');
    expect(ant1.x).toBeCloseTo((r0.x + r2.x) / 2, 1);
    expect(ant1.y).toBeCloseTo((r0.y + r2.y) / 2, 1);

    // Completed frame puts ant L1 squarely on room '2'.
    const endFrame = computeAntFrame(graph, layout, solved.result, 1, 1, metrics, routes, edgeRoutes);
    const arrived1 = endFrame.find((a) => a.id === 1)!;
    expect(arrived1.x).toBeCloseTo(r2.x, 0);
    expect(arrived1.y).toBeCloseTo(r2.y, 0);
  });

  it('formats the canonical turn line and path summaries (tunnels = hop count)', () => {
    expect(turnLine(solved.result, 0)).toBe('');
    expect(turnLine(solved.result, 1)).toBe(example00.output[0]);
    expect(turnLine(solved.result, 2)).toBe(example00.output[1]);

    // example00 path is start(0) -> 2 -> 3 -> 1(end): 3 tunnel hops.
    const paths = summarisePaths(solved.result, () => '#62DEC2');
    expect(paths).toHaveLength(1);
    expect(paths[0]).toMatchObject({ tunnels: 3, ants: 4, hue: '#62DEC2' });
  });
});

describe('transport reducer', () => {
  const base = initialPlayback(6);

  it('steps and clamps at both ends', () => {
    let state: PlaybackState = base;
    for (let index = 0; index < 9; index += 1) state = reducePlayback(state, { type: 'next' });
    expect(state.turn).toBe(6);
    expect(state.playing).toBe(false);

    for (let index = 0; index < 9; index += 1) state = reducePlayback(state, { type: 'prev' });
    expect(state.turn).toBe(0);
  });

  it('seeks to the nearest integer inside the range', () => {
    expect(reducePlayback(base, { type: 'seek', turn: 4.4 }).turn).toBe(4);
    expect(reducePlayback(base, { type: 'seek', turn: 99 }).turn).toBe(6);
    expect(reducePlayback(base, { type: 'seek', turn: -3 }).turn).toBe(0);
    expect(reducePlayback(base, { type: 'seek', turn: Number.NaN }).turn).toBe(0);
  });

  it('auto-advances without pausing and stops on the last turn', () => {
    let state = reducePlayback(base, { type: 'play' });
    expect(state.playing).toBe(true);
    for (let index = 0; index < 6; index += 1) state = reducePlayback(state, { type: 'tick' });
    expect(state.turn).toBe(6);
    expect(state.playing).toBe(true);
    state = reducePlayback(state, { type: 'tick' });
    expect(state.turn).toBe(6);
    expect(state.playing).toBe(false);
  });

  it('restarts from turn zero when play is pressed on the last turn', () => {
    const done: PlaybackState = { turn: 6, total: 6, playing: false };
    expect(reducePlayback(done, { type: 'play' })).toEqual({ turn: 0, total: 6, playing: true });
    expect(reducePlayback(done, { type: 'toggle' }).playing).toBe(true);
    expect(reducePlayback(initialPlayback(0), { type: 'play' })).toEqual({ turn: 0, total: 0, playing: false });
    expect(reducePlayback({ ...base, playing: true }, { type: 'toggle' }).playing).toBe(false);
  });

  it('resets the transport when a new map loads', () => {
    const loaded = reducePlayback({ turn: 3, total: 8, playing: true }, { type: 'load', total: 5 });
    expect(loaded).toEqual({ turn: 0, total: 5, playing: false });
  });
});

describe('solving the editor input & search budget', () => {
  it('reproduces the golden output of every preset under the default budget', () => {
    for (const preset of LM_PRESETS) {
      const outcome = solveMapText(preset.map, LM_SEARCH_BUDGET);
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) continue;
      expect(outcome.result.turns).toHaveLength(preset.turns);
      expect(outcome.graph.antCount).toBe(preset.ants);
    }

    const outcome = solveMapText(example05.map, LM_SEARCH_BUDGET);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(formatTurns(outcome.result.turns)).toEqual(example05.output);
  });

  it('reports parse errors with the line number', () => {
    const outcome = solveMapText('2\n##start\na 0 0\na-b');
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.kind).toBe('parse');
    expect(outcome.code).toBe('link-unknown-room');
    expect(outcome.line).toBe(4);

    const valid = solveOrThrow(example00.map);
    const stats = describeTurn(parseMap(example00.map), valid, 0);
    expect(describeStep(stats, '')).toContain('Turn 0 of 6');
  });

  it('reports an unreachable end as a solve error', () => {
    const outcome = solveMapText('2\n##start\na 0 0\nb 1 1\n##end\nc 2 2\na-b');
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.kind).toBe('solve');
    expect(outcome.code).toBe('no-path');
    expect(describeOutcomeFailure(outcome).code).toBe('NO ROUTE');
  });

  it('stops a runaway path enumeration when the budget is spent', () => {
    // Complete graph K9 has >100k simple paths; budget must terminate immediately.
    const rooms = Array.from({ length: 9 }, (_, index) => `n${index} ${index} ${index % 3}`);
    const links: string[] = [];
    for (let a = 0; a < rooms.length; a += 1) {
      for (let b = a + 1; b < rooms.length; b += 1) links.push(`n${a}-n${b}`);
    }
    const map = `2\n##start\n${rooms[0]}\n${rooms.slice(1, -1).join('\n')}\n##end\n${rooms[rooms.length - 1]}\n${links.join('\n')}`;

    const outcome = solveMapText(map, { maxPaths: 600 });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.kind).toBe('budget-exceeded');
    expect(outcome.code).toBe('budget-exceeded');
    expect(outcome.message).toContain('600 queued paths');
    expect(describeOutcomeFailure(outcome).code).toBe('SEARCH BUDGET');
  });

  it('stops the subset search when maxExpansions is spent', () => {
    const graph = parseMap(example05.map);
    expect(() => selectPaths(graph, { maxExpansions: 2 })).toThrow(LeminSolveError);

    const outcome = solveMapText(example05.map, { maxExpansions: 2 });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.kind).toBe('budget-exceeded');
    expect(outcome.code).toBe('budget-exceeded');
    expect(enumeratePaths(graph)).toHaveLength(87);
  });
});

describe('path-selection comparison (why more paths can be slower for few ants)', () => {
  it('proves on example05 that 4 forced routes take more turns than 2 chosen routes at 4 ants', () => {
    const comparison = buildAntsComparison([1, 4, 9, 20]);
    expect(comparison.file).toBe('example05.txt');
    expect(comparison.rows).toHaveLength(4);

    const at1 = comparison.rows.find((r) => r.ants === 1)!;
    expect(at1.chosenRoutes).toBe(1);
    expect(at1.chosenTurns).toBe(4);

    const at4 = comparison.rows.find((r) => r.ants === 4)!;
    expect(at4.chosenRoutes).toBe(2);
    expect(at4.chosenTurns).toBe(6);
    expect(at4.forcedRoutes).toBe(4);
    expect(at4.forcedTurns).toBe(7);
    expect(at4.chosenTurns).toBeLessThan(at4.forcedTurns);

    const at9 = comparison.rows.find((r) => r.ants === 9)!;
    expect(at9.chosenRoutes).toBe(3);
    expect(at9.chosenTurns).toBe(8);
    expect(at9.singleTurns).toBeGreaterThan(at9.chosenTurns);

    const at20 = comparison.rows.find((r) => r.ants === 20)!;
    expect(at20.chosenRoutes).toBe(4);
    expect(at20.chosenTurns).toBe(11);
    expect(at20.singleTurns).toBe(23);
  });
});

function solveOrThrow(map: string) {
  const outcome = solveMapText(map);
  if (!outcome.ok) throw new Error(outcome.message);
  return outcome.result;
}
