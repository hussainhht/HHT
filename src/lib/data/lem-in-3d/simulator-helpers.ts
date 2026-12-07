import {
  type Graph,
  type Path,
  type Schedule,
} from '@/lib/algorithms/lemin';
import { routeHue } from './fixtures';

/** Design space of the SVG stage; user units, scaled by the rendered width. */
export const COLONY_VIEW = { width: 1000, height: 520, pad: 76 } as const;

export interface LayoutRoom {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly isStart: boolean;
  readonly isEnd: boolean;
}

export interface LayoutEdge {
  readonly key: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface ColonyLayout {
  readonly width: number;
  readonly height: number;
  readonly rooms: readonly LayoutRoom[];
  readonly edges: readonly LayoutEdge[];
}

/** Canonical undirected key for a tunnel between two rooms. */
export function tunnelKey(a: string, b: string): string {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

/**
 * Fits the map's real coordinates into the design box, preserving distance
 * ratios.
 */
export function computeColonyLayout(graph: Graph): ColonyLayout {
  const rooms = [...graph.rooms.values()];
  if (rooms.length === 0) {
    return { width: COLONY_VIEW.width, height: COLONY_VIEW.height, rooms: [], edges: [] };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const room of rooms) {
    if (room.x < minX) minX = room.x;
    if (room.x > maxX) maxX = room.x;
    if (room.y < minY) minY = room.y;
    if (room.y > maxY) maxY = room.y;
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const innerW = COLONY_VIEW.width - 2 * COLONY_VIEW.pad;
  const innerH = COLONY_VIEW.height - 2 * COLONY_VIEW.pad;
  const scale = Math.min(
    spanX > 0 ? innerW / spanX : innerW,
    spanY > 0 ? innerH / spanY : innerH,
    150,
  );

  const offsetX = (COLONY_VIEW.width - spanX * scale) / 2 - minX * scale;
  const offsetY = (COLONY_VIEW.height - spanY * scale) / 2 - minY * scale;

  const project = (x: number, y: number): { x: number; y: number } => ({
    x: round(x * scale + offsetX),
    y: round(y * scale + offsetY),
  });

  const placed = new Map<string, LayoutRoom>();
  for (const room of rooms) {
    const point = project(room.x, room.y);
    placed.set(room.name, {
      name: room.name,
      x: point.x,
      y: point.y,
      isStart: room.name === graph.start,
      isEnd: room.name === graph.end,
    });
  }

  const edges: LayoutEdge[] = [];
  for (const link of graph.links) {
    const from = placed.get(link.a);
    const to = placed.get(link.b);
    if (!from || !to) continue;
    edges.push({
      key: tunnelKey(link.a, link.b),
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
    });
  }

  return {
    width: COLONY_VIEW.width,
    height: COLONY_VIEW.height,
    rooms: [...placed.values()],
    edges,
  };
}

/** Room → selected-path index. Start and end are shared and get no single tint. */
function buildRouteIndex(graph: Graph, paths: readonly Path[]): ReadonlyMap<string, number> {
  const index = new Map<string, number>();
  paths.forEach((path, pathIndex) => {
    for (const room of path.rooms) {
      if (room === graph.end || room === graph.start) continue;
      if (!index.has(room)) index.set(room, pathIndex);
    }
  });
  return index;
}

/** Undirected tunnel key → selected-path index (0..k-1). */
export function buildPathEdgeIndex(graph: Graph, paths: readonly Path[]): ReadonlyMap<string, number> {
  const index = new Map<string, number>();
  paths.forEach((path, pathIndex) => {
    let prev = graph.start;
    for (const room of path.rooms) {
      const key = tunnelKey(prev, room);
      if (!index.has(key)) index.set(key, pathIndex);
      prev = room;
    }
  });
  return index;
}

/** Undirected tunnel keys actively traversed on `turnIndex` (1-based). */
export function activeTunnelKeys(result: Schedule, turnIndex: number): ReadonlySet<string> {
  const active = new Set<string>();
  const turn = result.turns[turnIndex - 1];
  if (!turn) return active;
  for (const move of turn.moves) {
    active.add(tunnelKey(move.from, move.to));
  }
  return active;
}

/** Shared plot data for the static first render and preset changes. */
export function colonyPlot(graph: Graph, result: Schedule) {
  const layout = computeColonyLayout(graph);
  const edgeRoutes = buildPathEdgeIndex(graph, result.paths);
  const roomRoutes = buildRouteIndex(graph, result.paths);
  const rooms = layout.rooms.map((room) => {
    const endpoint = room.isStart ? 'start' : room.isEnd ? 'end' : undefined;
    const route = roomRoutes.get(room.name);
    return {
      ...room,
      endpoint,
      hue: endpoint === 'start' ? 'var(--w-accent)' : endpoint === 'end' ? 'var(--w-accent-2)'
        : route === undefined ? undefined : routeHue(route),
    };
  });
  const edges = layout.edges.map(({ key, ...coordinates }) => {
    const route = edgeRoutes.get(key);
    return { key, coordinates, hue: route === undefined ? undefined : routeHue(route) };
  });
  // Draw the chosen routes over unused tunnels, especially at crossings.
  edges.sort((a, b) => Number(Boolean(a.hue)) - Number(Boolean(b.hue)));
  const routes = result.paths.map((path, index) => ({
    hue: routeHue(index),
    rooms: [graph.start, ...path.rooms].join(' → '),
    tunnels: path.rooms.length,
    ants: result.distribution[index] ?? 0,
  }));
  return { rooms, edges, routes };
}

export function replayAnts(graph: Graph, result: Schedule, turn: number) {
  const inTransit = new Map<number, string>();
  let waiting = graph.antCount;
  let arrived = 0;

  for (const round of result.turns.slice(0, turn)) {
    for (const move of round.moves) {
      if (move.from === graph.start) waiting -= 1;
      if (move.to === graph.end) {
        arrived += 1;
        inTransit.delete(move.ant);
      } else {
        inTransit.set(move.ant, move.to);
      }
    }
  }

  return { inTransit, waiting, arrived };
}

export interface PlaybackState {
  readonly turn: number;
  readonly total: number;
  readonly playing: boolean;
}

export type PlaybackAction =
  | { readonly type: 'load'; readonly total: number }
  | { readonly type: 'next' }
  | { readonly type: 'prev' }
  | { readonly type: 'reset' }
  | { readonly type: 'tick' }
  | { readonly type: 'play' }
  | { readonly type: 'pause' }
  | { readonly type: 'toggle' };

export function initialPlayback(total = 0): PlaybackState {
  return { turn: 0, total: Math.max(0, Math.floor(total)), playing: false };
}

/** Clamping transport reducer. A manual step always pauses the replay. */
export function reducePlayback(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case 'load':
      return { turn: 0, total: Math.max(0, Math.floor(action.total)), playing: false };
    case 'next':
      return { ...state, turn: Math.min(state.total, state.turn + 1), playing: false };
    case 'prev':
      return { ...state, turn: Math.max(0, state.turn - 1), playing: false };
    case 'reset':
      return initialPlayback(state.total);
    case 'tick':
      if (!state.playing) return state;
      const turn = Math.min(state.turn + 1, state.total);
      return { ...state, turn, playing: turn < state.total };
    case 'play':
      if (state.total === 0) return { ...state, playing: false };
      return { turn: state.turn >= state.total ? 0 : state.turn, total: state.total, playing: true };
    case 'pause':
      return { ...state, playing: false };
    case 'toggle':
      return reducePlayback(state, { type: state.playing ? 'pause' : 'play' });
  }
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
