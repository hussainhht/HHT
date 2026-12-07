# OC3 — Lem-in parser, path selection and ant scheduling port

**Status:** complete. Branch `agent/OC3` (from `4d44866`), code commit
`ad2551b0124691e4f2232e0506baedd933a337cb`. Never pushed.

## Files

- `src/lib/algorithms/lemin/parse.ts` — strict map parser (`parseMap`),
  `Graph`/`Room`/`Link` types, `LeminParseError` with 19 stable codes.
- `src/lib/algorithms/lemin/paths.ts` — `enumeratePaths` (BFS),
  `selectPaths` (disjoint-subset round search), `estimateRounds`,
  `LeminSolveError`.
- `src/lib/algorithms/lemin/schedule.ts` — `distributeAnts`, `schedule`,
  `formatTurn` / `formatTurns` / `formatTurnsText`, `Move`/`Turn`/`Schedule`.
- `src/lib/algorithms/lemin/index.ts` — re-exports plus `solve(text)`, which
  returns `{ graph, paths, distribution, turns }`.
- `src/lib/algorithms/lemin/fixtures/example00..07.json` — golden fixtures
  (`map`, `antCount`, `turns`, canonical `output`), see below.
- `src/lib/algorithms/lemin/lemin.test.ts` — 48 Vitest cases.
- `.project-memory/HANDOFFS/OC3.md` — this file.

## Parity notes (source `hussainhht/3d-lim-in-solver@630309b`)

Parser (`handles/exportinfo.go`), order of checks preserved:

- first non-comment line is the ant count (`:49-67`); `#`/`##` lines before it
  are skipped, so a leading `##start` is silently discarded (Go quirk, tested);
- ant count must be `> 0`; `> 1_000_000` is reported as `too-many-ants`;
- `##start`/`##end` are rejected after the first tunnel (`:72-75`), duplicates
  rejected once the room is bound (`:80-92`), the other expectation is reset;
- tunnel detection has no whitespace and exactly one `-` (`:246-258`);
- unknown room in a tunnel is reported *before* a pending
  `##start`/`##end` gets its "expected room" error (`:110-128`), and
  `addLink` (self-loop, duplicate) runs before that check too;
- room parsing checks column count, name rules (`L` prefix, `-`), duplicate
  name, integer coordinates, duplicate coordinates, in that order
  (`:139-181`); rooms are stored in definition order;
- end-of-file order is missing ants → missing start → missing end →
  dangling command (`:188-203`). The last branch is unreachable in the Go
  logic too (a dangling `##start` when a start exists is a duplicate first);
  it is kept for parity as `unexpected-eof`.

Deviations: `too-many-ants` is a typed error where Go calls `log.Fatal`
(`:60-62`); coordinates must be safe integers (Go `int64` accepts beyond
2^53 — only affects absurd coordinates); `-0` is normalised to `0` as
`strconv.Atoi` does. Messages keep the Go wording and add a 1-based line.

Path selection (`handles/algorithm.go:50-89`, `handles/findallpath.go`):

- BFS over partial room lists, start excluded, end included, neighbours in
  tunnel-insertion order, no room revisited (`paths.ts` parity comments);
- overlap ignores the final room only (`pathsOverlap`, `:66-79`); start is
  not in a path at all;
- subset search is exclude-first in path-index order and replaces the best
  set only on a strictly smaller round estimate (`:167-210`), so ties resolve
  to the earliest subset — this is what makes the golden output identical;
- round estimate is the original binary search with its early-exit safety net
  (`:90-153`), including the branch that returns `high` unproven;
- final order is descending `rooms.length` (`:24-26`); `Array#sort` is stable,
  and Go's pdqsort uses stable insertion sort below 12 paths, so the eight
  fixtures agree element by element. A denser map could in principle differ
  only in the order of equally long paths.
- The recursive `tryPath` is an explicit stack with the same visit order, so
  hundreds of paths cannot overflow the JS call stack.

Scheduling (`handles/algorithm.go:22-38`, `handles/findbistbath.go:40-78`,
`handles/models.go:64-90`):

- distribution scores a path `rooms.length + assigned` (not true remaining
  turns) and breaks ties by the first path in order (`:96-134`) — preserved;
- each turn moves every ant already in flight (paths in selection order,
  oldest ant first) and only then launches one ant per path with a quota;
- a launched ant is recorded in `rooms[0]`, not the start room; a path of
  length 1 is a direct tunnel and finishes on its launch turn, and the
  original does not break the launch loop in that branch (kept verbatim);
- the end room admits any number of ants, other rooms do not. A blocked move,
  which the original would print as a repeated "no move", is reported as
  `LeminSolveError('blocked')`: it cannot happen for a disjoint path set;
- `resetVisited`/`Room.Visited` are unused in Go and were dropped;
- a turn bound (`antCount + longestPath * (paths + 1) + 1`) and a stall error
  replace Go's reliance on termination.

## Golden fixtures

Built from a read-only temp copy of the clone (the clone itself untouched):
`GOFLAGS=-mod=mod go build -o lemin.exe .` with go1.24.2, then
`lemin.exe test/exampleNN.txt` twice per map (identical output, no map-order
nondeterminism observed). Fixtures normalise one trailing space per line that
`DisplayMovement` prints; moves are otherwise byte-identical.

| map | ants | turns | output lines |
|---|---|---|---|
| example00 | 4 | 6 | 6 |
| example01 | 10 | 8 | 8 |
| example02 | 20 | 11 | 11 |
| example03 | 4 | 6 | 6 |
| example04 | 9 | 6 | 6 |
| example05 | 9 | 8 | 8 |
| example06 | 100 | 52 | 52 |
| example07 | 1000 | 502 | 502 |

The TS port reproduces the Go output exactly for all eight maps (no
order-difference fallback needed). Note the upstream `result/` files are
stale: `result04.txt`/`result05.txt` show different ant-to-path assignments
and `result02.txt` contains a `L16 -1` typo; the binary output is the
fixture source. `test/badexample00` (ant count 0) and `badexample01`
(self-loop `3-3`) are asserted to fail parsing with `invalid-ants` and
`self-loop`.

## Tests and timings

```
npx vitest run src/lib/algorithms/lemin
→ Test Files 1 passed (1); Tests 48 passed (48); Duration 1.42 s
```

Coverage: 22 parse-rejection cases (codes + one message/line assertion),
parse order/CRLF/comment/signed-coordinate quirks, BFS order, disjointness,
longest-first order, unreachable end, the four upstream `TestSmallMaps` maps
with exact move lines (6/2/7/4 turns), greedy distribution, formatting, an
independent schedule validator (tunnel exists, one move per ant per turn, one
ant per tunnel per turn, ≤1 ant per room per turn, every ant arrives), and
the eight golden fixtures.

Per-fixture `solve()` time under Vitest: 2–6 ms, example07 29 ms; the
`< 200 ms` assertion runs by default and is relaxed only when
`process.env['SLOW'] === '1'`.

Gate `npm run check`: 0 errors, 0 warnings, 0 hints (102 files).
Gate `npm run test`: recorded pass 287 passed / 2 skipped (289).

## Risks

- Path enumeration and the subset search are exponential, as upstream. There
  is no path-count/search budget here (the browser build added one in
  `origin/livedemo:handles/browser.go`); add caps before exposing an
  arbitrary-map editor.
- A stable sort is assumed for equal-length paths. All fixtures match; a map
  with several equally long selected paths could order them differently from
  Go while staying equally valid and using the same number of turns.
- `schedule()` rejects non-disjoint or dead-ending path sets with
  `blocked`/`stalled` instead of printing the Go "waiting" line — callers
  should pass `selectPaths()` output.
- Two pre-existing wall-clock tests elsewhere in the repo are load-sensitive
  on this machine: `src/lib/algorithms/rag/rag.test.ts:311-316` (index build
  < 150 ms, saw 198.5 ms once) and `src/lib/algorithms/filler/filler.test.ts:990`
  (worst < 200 ms). Observed 1 failure in 9 full-suite runs with the lemin
  directory removed and 2 in 9 with it; both tests pass in isolation.
- Upstream has no detected licence (vault §3): this is a reimplementation with
  cited `file:line` parity notes, not copied Go text.

**Commit:** `ad2551b0124691e4f2232e0506baedd933a337cb` (code and fixtures);
this handoff is committed separately on `agent/OC3`.
