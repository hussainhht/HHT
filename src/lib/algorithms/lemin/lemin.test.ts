import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  distributeAnts,
  enumeratePaths,
  estimateRounds,
  formatTurn,
  formatTurns,
  formatTurnsText,
  LeminParseError,
  LeminSolveError,
  parseMap,
  schedule,
  selectPaths,
  solve,
  trySolve,
  type Graph,
  type LeminParseErrorCode,
  type Schedule,
} from './index';

/**
 * Golden fixtures: the turn count and canonical output of the real Go binary
 * (`go build .` from hussainhht/3d-lim-in-solver@630309b), run once per map in
 * the upstream `test/` directory. The `map` field is the upstream input, so
 * the fixtures do not depend on the research cache.
 */
interface Fixture {
  readonly source: string;
  readonly file: string;
  readonly antCount: number;
  readonly turns: number;
  readonly map: string;
  readonly output: readonly string[];
}

const fixtureDirectory = new URL('./fixtures/', import.meta.url);

const fixtures: Fixture[] = readdirSync(fixtureDirectory)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => {
    return JSON.parse(readFileSync(new URL(name, fixtureDirectory), 'utf8')) as Fixture;
  });

/** Canonical key of an undirected tunnel. */
function tunnelKey(first: string, second: string): string {
  return first < second ? `${first}\u0000${second}` : `${second}\u0000${first}`;
}

/**
 * Independent replay of the lem-in rules against a schedule, so the golden
 * comparison is not the only proof. Returns the list of violations; an empty
 * list means the schedule is legal.
 */
function validateSchedule(graph: Graph, result: Schedule): string[] {
  const violations: string[] = [];
  const tunnels = new Set(graph.links.map((link) => tunnelKey(link.a, link.b)));

  const position = new Map<number, string>();
  for (let id = 1; id <= graph.antCount; id += 1) {
    position.set(id, graph.start);
  }

  const everMoved = new Set<number>();

  result.turns.forEach((turn, index) => {
    if (turn.turn !== index + 1) {
      violations.push(`turn ${index + 1} is labelled ${turn.turn}`);
    }

    const moved = new Set<number>();
    const used = new Set<string>();

    for (const move of turn.moves) {
      const from = position.get(move.ant);
      if (from === undefined) {
        violations.push(`turn ${turn.turn}: unknown ant L${move.ant}`);
        continue;
      }
      if (from !== move.from) {
        violations.push(
          `turn ${turn.turn}: L${move.ant} leaves ${move.from} but stands in ${from}`,
        );
      }
      if (moved.has(move.ant)) {
        violations.push(`turn ${turn.turn}: L${move.ant} moves twice`);
      }
      moved.add(move.ant);
      everMoved.add(move.ant);

      const key = tunnelKey(move.from, move.to);
      if (!tunnels.has(key)) {
        violations.push(
          `turn ${turn.turn}: L${move.ant} moves ${move.from} -> ${move.to} without a tunnel`,
        );
      }
      if (used.has(key)) {
        violations.push(`turn ${turn.turn}: tunnel ${move.from}-${move.to} used twice`);
      }
      used.add(key);

      position.set(move.ant, move.to);
    }

    const occupants = new Map<string, number>();
    for (const [id, room] of position) {
      if (room === graph.start || room === graph.end) continue;
      const other = occupants.get(room);
      if (other !== undefined) {
        violations.push(
          `turn ${turn.turn}: room ${room} holds L${other} and L${id}`,
        );
      }
      occupants.set(room, id);
    }
  });

  for (const [id, room] of position) {
    if (room !== graph.end) {
      violations.push(`L${id} finished in ${room}`);
    }
  }

  for (let id = 1; id <= graph.antCount; id += 1) {
    if (!everMoved.has(id)) violations.push(`L${id} never moved`);
  }

  return violations;
}

/** Selected paths must not share a room other than the end room. */
function assertDisjoint(paths: ReturnType<typeof selectPaths>): void {
  const seen = new Map<string, number>();
  paths.forEach((path, index) => {
    for (const room of path.rooms.slice(0, Math.max(0, path.rooms.length - 1))) {
      const other = seen.get(room);
      expect(other).toBeUndefined();
      seen.set(room, index);
    }
  });
}

const smallMaps = {
  direct: '3\n##start\ns 0 0\n##end\ne 1 0\ns-e\n',
  singleAnt: '1\n##start\ns 0 0\na 1 0\n##end\ne 2 0\ns-a\na-e\n',
  bottleneck:
    '5\n##start\ns 0 0\nm 1 0\na 2 1\nb 2 -1\n##end\ne 3 0\ns-m\nm-a\nm-b\na-e\nb-e\n',
  twoRoutes:
    '4\n##start\ns 0 0\na 1 0\nb 1 1\nc 2 0\nd 2 1\n##end\ne 3 0\ns-a\ns-b\na-c\na-d\nb-d\nc-e\nd-e\n',
} as const;

describe('parseMap', () => {
  it('reads ants, coordinates, start/end and tunnels in input order', () => {
    const graph = parseMap(smallMaps.twoRoutes);

    expect(graph.antCount).toBe(4);
    expect(graph.start).toBe('s');
    expect(graph.end).toBe('e');
    expect([...graph.rooms.keys()]).toEqual(['s', 'a', 'b', 'c', 'd', 'e']);
    expect(graph.rooms.get('b')).toEqual({ name: 'b', x: 1, y: 1 });
    expect(graph.links).toEqual([
      { a: 's', b: 'a' },
      { a: 's', b: 'b' },
      { a: 'a', b: 'c' },
      { a: 'a', b: 'd' },
      { a: 'b', b: 'd' },
      { a: 'c', b: 'e' },
      { a: 'd', b: 'e' },
    ]);
    expect(graph.adjacency.get('a')).toEqual(['s', 'c', 'd']);
    expect(graph.adjacency.get('d')).toEqual(['a', 'b', 'e']);
  });

  it('skips comments, empty lines and CRLF line endings', () => {
    const graph = parseMap(
      '# header\r\n\r\n3\r\n##start\r\ns 0 0\r\n##end\r\ne 1 0\r\ns-e\r\n',
    );
    expect(graph.antCount).toBe(3);
    expect(graph.rooms.size).toBe(2);
  });

  it('ignores commands that appear before the ant count (Go quirk)', () => {
    // exportinfo.go:49-52 skips every "#..." line until the ant count, so the
    // first ##start is dead and the second one claims room s.
    const graph = parseMap(
      '##start\n4\n##start\ns 0 0\n##end\ne 1 0\ns-e\n',
    );
    expect(graph.start).toBe('s');
    expect(graph.end).toBe('e');
  });

  it('accepts signed coordinates and keeps the first spelling of a room', () => {
    const graph = parseMap('2\n##start\ns +0 -0\n##end\ne 1 0\ns-e\n');
    expect(graph.rooms.get('s')).toEqual({ name: 's', x: 0, y: 0 });
  });

  const rejected: ReadonlyArray<[string, string, LeminParseErrorCode]> = [
    ['zero ants', '0\n##start\ns 0 0\n##end\ne 1 0\ns-e\n', 'invalid-ants'],
    ['not a number', 'abc\n##start\ns 0 0\n##end\ne 1 0\ns-e\n', 'invalid-ants'],
    ['negative ants', '-3\n##start\ns 0 0\n##end\ne 1 0\ns-e\n', 'invalid-ants'],
    [
      'too many ants',
      '1000001\n##start\ns 0 0\n##end\ne 1 0\ns-e\n',
      'too-many-ants',
    ],
    ['no start', '3\ns 0 0\n##end\ne 1 0\ns-e\n', 'missing-start'],
    ['no end', '3\n##start\ns 0 0\ne 1 0\ns-e\n', 'missing-end'],
    ['empty file', '', 'missing-ants'],
    [
      'duplicate room',
      '3\n##start\ns 0 0\n##end\ne 1 0\ne 2 2\ns-e\n',
      'duplicate-room',
    ],
    [
      'duplicate coordinates',
      '3\n##start\ns 0 0\n##end\ne 0 0\ns-e\n',
      'duplicate-coordinates',
    ],
    [
      'room starts with L',
      '3\n##start\ns 0 0\n##end\ne 1 0\nLx 3 3\ns-e\n',
      'invalid-room-name',
    ],
    [
      'unknown room in link',
      '3\n##start\ns 0 0\n##end\ne 1 0\ns-x\n',
      'link-unknown-room',
    ],
    ['self loop', '3\n##start\ns 0 0\n##end\ne 1 0\ns-s\ns-e\n', 'self-loop'],
    [
      'duplicate link',
      '3\n##start\ns 0 0\n##end\ne 1 0\ns-e\ne-s\n',
      'duplicate-link',
    ],
    [
      'room after links',
      '3\n##start\ns 0 0\n##end\ne 1 0\ns-e\nz 5 5\n',
      'room-after-links',
    ],
    [
      'duplicate start',
      '3\n##start\ns 0 0\n##start\nt 2 2\n##end\ne 1 0\ns-e\n',
      'duplicate-start',
    ],
    [
      'duplicate end',
      '3\n##start\ns 0 0\n##end\ne 1 0\n##end\nf 2 2\ns-e\n',
      'duplicate-end',
    ],
    [
      'command after links',
      '3\n##start\ns 0 0\n##end\ne 1 0\ns-e\n##start\n',
      'command-after-links',
    ],
    [
      'link where a room was expected',
      '3\n##start\ns 0 0\ne 1 0\n##end\ns-e\n',
      'expected-room-after-command',
    ],
    [
      'room without coordinates',
      '3\n##start\ns 0 0\n##end\ne 1 0\nfoo\ns-e\n',
      'invalid-room-format',
    ],
    [
      'non-numeric coordinate',
      '3\n##start\ns 0 0\n##end\ne 1 x\ns-e\n',
      'invalid-coordinates',
    ],
    [
      'upstream badexample00',
      '0\n4 5 4\n##start\n0 1 4\n1 3 6\n##end\n5 6 4\n2 3 4\n3 3 1\n0-1\n2-4\n1-4\n0-2\n4-5\n3-0\n4-3\n',
      'invalid-ants',
    ],
    [
      'upstream badexample01',
      '20\n##start\n0 2 0\n1 7 0\n2 13 0\n3 18 0\n##end\n4 23 0\n5 7 6\n6 10 6\n7 13 6\n8 16 6\n9 7 2\n10 7 4\n11 13 2\n12 15 2\n13 17 2\n14 19 2\n15 21 2\n16 9 4\n0-1\n0-5\n0-9\n0-10\n1-2\n2-3\n3-3\n',
      'self-loop',
    ],
  ];

  for (const [name, text, code] of rejected) {
    it(`rejects ${name}`, () => {
      try {
        parseMap(text);
        expect.unreachable('map was accepted');
      } catch (error) {
        expect(error).toBeInstanceOf(LeminParseError);
        expect((error as LeminParseError).code).toBe(code);
      }
    });
  }

  it('reports the line number of the failing line', () => {
    expect(() => parseMap('2\n##start\ns 0 0\n##end\ne 1 0\ns-x\n')).toThrow(
      'line 6: Link references unknown room: s-x',
    );
  });
});

describe('path selection', () => {
  it('enumerates simple paths in BFS order', () => {
    const graph = parseMap(smallMaps.twoRoutes);
    expect(enumeratePaths(graph).map((path) => path.rooms.join('-'))).toEqual([
      'a-c-e',
      'a-d-e',
      'b-d-e',
      'b-d-a-c-e',
    ]);
  });

  it('picks the disjoint set with the fewest estimated rounds', () => {
    const graph = parseMap(smallMaps.twoRoutes);
    const paths = selectPaths(graph);

    expect(paths.map((path) => path.rooms.join('-'))).toEqual([
      'a-c-e',
      'b-d-e',
    ]);
    assertDisjoint(paths);
    expect(estimateRounds(paths, graph.antCount)).toBe(3);
  });

  it('never shares an intermediate room', () => {
    for (const fixture of fixtures) {
      assertDisjoint(selectPaths(parseMap(fixture.map)));
    }
  });

  it('keeps the longest path first', () => {
    for (const fixture of fixtures) {
      const paths = selectPaths(parseMap(fixture.map));
      for (let index = 1; index < paths.length; index += 1) {
        expect(paths[index - 1]!.rooms.length).toBeGreaterThanOrEqual(
          paths[index]!.rooms.length,
        );
      }
    }
  });

  it('refuses a map whose end room is unreachable', () => {
    const graph = parseMap(
      '2\n##start\ns 0 0\na 1 0\n##end\ne 5 0\ns-a\n',
    );
    expect(() => selectPaths(graph)).toThrow(LeminSolveError);
    expect(() => selectPaths(graph)).toThrow(/No paths found/);
  });

  it('returns a typed budget-exceeded result when maxPaths, maxCandidatePaths or maxExpansions is spent', () => {
    // Complete graph K9 has thousands of simple paths; cap queued paths tightly.
    const rooms = Array.from({ length: 9 }, (_, i) => `r${i} ${i} ${i % 3}`);
    const links: string[] = [];
    for (let a = 0; a < rooms.length; a += 1) {
      for (let b = a + 1; b < rooms.length; b += 1) links.push(`r${a}-r${b}`);
    }
    const denseMap = `4\n##start\n${rooms[0]}\n${rooms.slice(1, -1).join('\n')}\n##end\n${rooms[rooms.length - 1]}\n${links.join('\n')}`;

    const queued = trySolve(denseMap, { maxPaths: 200 });
    expect(queued.ok).toBe(false);
    if (!queued.ok) {
      expect(queued.kind).toBe('budget-exceeded');
      expect(queued.code).toBe('budget-exceeded');
      expect(queued.message).toContain('200 queued paths');
    }

    const candidates = trySolve(denseMap, { maxPaths: 50_000, maxCandidatePaths: 20 });
    expect(candidates.ok).toBe(false);
    if (!candidates.ok) {
      expect(candidates.kind).toBe('budget-exceeded');
      expect(candidates.code).toBe('budget-exceeded');
      expect(candidates.message).toContain('20 candidate paths');
    }

    const ex05 = fixtures.find((f) => f.file === 'example05.txt');
    expect(ex05).toBeDefined();
    if (!ex05) return;
    const expansions = trySolve(ex05.map, { maxExpansions: 2 });
    expect(expansions.ok).toBe(false);
    if (!expansions.ok) {
      expect(expansions.kind).toBe('budget-exceeded');
      expect(expansions.code).toBe('budget-exceeded');
      expect(expansions.message).toContain('2 scored subsets');
    }

    const ok = trySolve(ex05.map, { maxPaths: 8_000, maxCandidatePaths: 256, maxExpansions: 120_000 });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(formatTurns(ok.solution.turns)).toEqual([...ex05.output]);
    }
  });
});

describe('schedule', () => {
  it('sends ants straight through a start-end tunnel, one per turn', () => {
    const result = solve(smallMaps.direct);
    expect(result.paths).toEqual([{ rooms: ['e'] }]);
    expect(result.distribution).toEqual([3]);
    expect(formatTurns(result.turns)).toEqual(['L1-e', 'L2-e', 'L3-e']);
  });

  it('walks a two-room path: launch, then arrival', () => {
    const result = solve(smallMaps.singleAnt);
    expect(formatTurns(result.turns)).toEqual(['L1-a', 'L1-e']);
    expect(validateSchedule(result.graph, result)).toEqual([]);
  });

  it('serialises ants on a shared bottleneck', () => {
    const result = solve(smallMaps.bottleneck);
    expect(result.turns).toHaveLength(7);
    expect(formatTurns(result.turns)).toEqual([
      'L1-m',
      'L1-b L2-m',
      'L1-e L2-b L3-m',
      'L2-e L3-b L4-m',
      'L3-e L4-b L5-m',
      'L4-e L5-b',
      'L5-e',
    ]);
    expect(validateSchedule(result.graph, result)).toEqual([]);
  });

  it('pipelines two disjoint routes', () => {
    const result = solve(smallMaps.twoRoutes);
    expect(result.distribution).toEqual([2, 2]);
    expect(formatTurns(result.turns)).toEqual([
      'L1-a L2-b',
      'L1-c L2-d L3-a L4-b',
      'L1-e L3-c L2-e L4-d',
      'L3-e L4-e',
    ]);
    expect(validateSchedule(result.graph, result)).toEqual([]);
  });

  it('distributes ants by the Go greedy rule', () => {
    // lengths 3 and 2: the shorter path takes the first and third ant.
    const paths = [{ rooms: ['a', 'b', 'e'] }, { rooms: ['c', 'e'] }];
    expect(distributeAnts(paths, 6)).toEqual([3, 3]);
    expect(distributeAnts(paths, 1)).toEqual([0, 1]);
    expect(distributeAnts(paths, 0)).toEqual([0, 0]);
  });

  it('formats one turn and the whole schedule', () => {
    const result = solve(smallMaps.twoRoutes);
    expect(formatTurn(result.turns[1]!)).toBe('L1-c L2-d L3-a L4-b');
    expect(formatTurnsText(result.turns)).toBe(formatTurns(result.turns).join('\n'));
    expect(formatTurnsText(result.turns).split('\n')).toHaveLength(4);
  });

  it('schedules every valid example legally', () => {
    for (const fixture of fixtures) {
      const graph = parseMap(fixture.map);
      const result = schedule(graph, selectPaths(graph));
      expect(validateSchedule(graph, result)).toEqual([]);
    }
  });
});

describe('golden fixtures from the Go binary', () => {
  it('found every upstream example', () => {
    expect(fixtures.map((fixture) => fixture.file)).toEqual([
      'example00.txt',
      'example01.txt',
      'example02.txt',
      'example03.txt',
      'example04.txt',
      'example05.txt',
      'example06.txt',
      'example07.txt',
    ]);
  });

  for (const fixture of fixtures) {
    it(`matches ${fixture.file}`, () => {
      // Timings are recorded per example; anything above the budget is only
      // asserted when SLOW=1 so a loaded CI box does not fail on noise.
      const started = performance.now();
      const result = solve(fixture.map);
      const elapsed = performance.now() - started;

      expect(result.graph.antCount).toBe(fixture.antCount);
      expect(result.turns).toHaveLength(fixture.turns);
      expect(validateSchedule(result.graph, result)).toEqual([]);
      expect(formatTurns(result.turns)).toEqual([...fixture.output]);

      if (process.env['SLOW'] !== '1') {
        expect(elapsed).toBeLessThan(process.env['PERF'] === '1' ? 200 : 2000); // strict budget with PERF=1
      }
    });
  }
});
