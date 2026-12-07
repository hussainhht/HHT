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
import { LM_PRESETS, LM_SEARCH_BUDGET } from './fixtures';
import {
  buildRouteIndex,
  COLONY_VIEW,
  computeColonyLayout,
  computeViewMetrics,
  describeStep,
  describeTurn,
  initialPlayback,
  placeAnts,
  reducePlayback,
  replayAnts,
  solveMapText,
  summarisePaths,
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

    // Distance ratios survive the fit: richard(0,6) → gilfoyle(6,3) is twice
    // dinish(6,9) → gilfoyle(6,3) in x, and the sqrt(45)/6 ratio in the plane.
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
  it('keeps rooms and labels at a constant optical size while the frame scales', () => {
    const layout = computeColonyLayout(parseMap(example05.map));
    const wide = computeViewMetrics(layout, desktop);
    const narrow = computeViewMetrics(layout, mobile);

    // Room radius in device pixels is the same at both widths.
    expect(wide.roomRadius * wide.pxPerUnit).toBeCloseTo(6.4, 1);
    expect(narrow.roomRadius * narrow.pxPerUnit).toBeCloseTo(6.4, 1);
    expect(wide.pxPerUnit).toBeCloseTo(desktop / COLONY_VIEW.width, 5);
    expect(narrow.pxPerUnit).toBeCloseTo(mobile / COLONY_VIEW.width, 5);

    for (const metrics of [wide, narrow]) {
      const labelPx = metrics.labelSize * metrics.pxPerUnit;
      const antPx = metrics.antRadius * metrics.pxPerUnit;
      expect(labelPx).toBeGreaterThanOrEqual(6.1);
      expect(labelPx).toBeLessThanOrEqual(11.1);
      expect(antPx).toBeGreaterThanOrEqual(1.3);
      expect(antPx).toBeLessThanOrEqual(3.5);
    }
  });

  it('shrinks rooms when the map is dense and falls back on a zero width', () => {
    const line = Array.from({ length: 40 }, (_, index) => `r${index} ${index} 0`).join('\n');
    const dense = computeColonyLayout(parseMap(`2\n##start\n${line}\n##end\nr39-end 39 1`));
    const metrics = computeViewMetrics(dense, desktop);
    expect(metrics.roomRadius * metrics.pxPerUnit).toBeLessThan(6.4);

    const fallback = computeViewMetrics(dense, 0);
    expect(fallback.pxPerUnit).toBe(1);
    expect(fallback.roomRadius).toBe(6.4);
  });
});

describe('ant playback state', () => {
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

  it('counts start, tunnel and arrived ants for every single turn', () => {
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

  it('places crowded ants apart and tints rooms by route', () => {
    const layout = computeColonyLayout(graph);
    const metrics = computeViewMetrics(layout, desktop);
    const routes = buildRouteIndex(graph, solved.result.paths);
    const state = replayAnts(graph, solved.result, 0);
    const ants = placeAnts(graph, layout, state, metrics, routes);

    expect(ants).toHaveLength(4);
    const unique = new Set(ants.map((ant) => `${ant.x},${ant.y}`));
    expect(unique.size).toBe(4);
    expect(ants.every((ant) => ant.phase === 'start')).toBe(true);
    expect(ants.every((ant) => ant.routeIndex === null)).toBe(true);

    const capped = placeAnts(graph, layout, state, metrics, routes, 2);
    expect(capped).toHaveLength(2);

    // A travelling ant sits on the centre line of its room.
    const mid = replayAnts(graph, solved.result, 1);
    const travelling = placeAnts(graph, layout, mid, metrics, routes);
    const room = layout.rooms.find((candidate) => candidate.name === '2');
    const ant = travelling.find((candidate) => candidate.id === 1);
    expect(ant?.phase).toBe('transit');
    expect(ant?.routeIndex).toBe(0);
    expect(ant?.x).toBeCloseTo(room?.x ?? -1, 0);
    expect(ant?.y).toBeCloseTo(room?.y ?? -1, 0);
  });

  it('formats the canonical turn line and path summaries', () => {
    expect(turnLine(solved.result, 0)).toBe('');
    expect(turnLine(solved.result, 1)).toBe(example00.output[0]);
    expect(turnLine(solved.result, 2)).toBe(example00.output[1]);

    const paths = summarisePaths(solved.result, () => '#62DEC2');
    expect(paths).toHaveLength(1);
    expect(paths[0]).toMatchObject({ tunnels: 2, ants: 4, hue: '#62DEC2' });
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

describe('solving the editor input', () => {
  it('reproduces the golden output of every preset', () => {
    for (const preset of LM_PRESETS) {
      const outcome = solveMapText(preset.map);
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) continue;
      expect(outcome.result.turns).toHaveLength(preset.turns);
      expect(outcome.graph.antCount).toBe(preset.ants);
    }

    const outcome = solveMapText(example05.map);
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
  });

  it('stops a runaway path enumeration when the budget is spent', () => {
    const rooms = Array.from({ length: 11 }, (_, index) => `n${index} ${index} ${index % 3}`);
    const links: string[] = [];
    for (let a = 0; a < rooms.length; a += 1) {
      for (let b = a + 1; b < rooms.length; b += 1) links.push(`n${a}-n${b}`);
    }
    const map = `2\n##start\n${rooms[0]}\n${rooms.slice(1, -1).join('\n')}\n##end\n${rooms[rooms.length - 1]}\n${links.join('\n')}`;

    expect(() => selectPaths(parseMap(map))).not.toThrow();
    let error: unknown = null;
    try {
      selectPaths(parseMap(map), { maxPaths: 600 });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(LeminSolveError);
    expect((error as LeminSolveError).code).toBe('budget-exceeded');
    expect((error as LeminSolveError).message).toContain('600 candidate paths');
  });

  it('stops the subset search when the budget is spent, and the default budget keeps the fixture result', () => {
    const graph = parseMap(example05.map);
    expect(() => selectPaths(graph, { maxExpansions: 2 })).toThrow(LeminSolveError);

    const bounded = solveMapText(example05.map, LM_SEARCH_BUDGET);
    expect(bounded.ok).toBe(true);
    if (!bounded.ok) return;
    expect(formatTurns(bounded.result.turns)).toEqual(example05.output);

    const outcome = solveMapText(example05.map, { maxExpansions: 2 });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.code).toBe('budget-exceeded');
    expect(enumeratePaths(graph)).toHaveLength(87);
  });
});

function solveOrThrow(map: string) {
  const outcome = solveMapText(map);
  if (!outcome.ok) throw new Error(outcome.message);
  return outcome.result;
}
