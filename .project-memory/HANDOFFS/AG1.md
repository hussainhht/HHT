# AG1 · GridDominion Filler TypeScript port

**Status** — AG1 and AG1b complete in the shared `master` checkout. HEAD at verification was `2b8d4cd`. The port and this handoff are uncommitted. Runtime code is dependency-free and DOM-free.

## Files and Rust parity

Rust references are relative to the read-only GridDominion checkout at `b2323b8`.

| TypeScript file | Rust reference and behavior |
| --- | --- |
| `types.ts:5` | `src/game.rs:1–40` and `src/main.rs:51–52`. Player markers, occupied offsets, flat row-major board, and column-first output coordinates. |
| `parse.ts:88`, `:196`, `:256` | `src/parser.rs:5–108`, `src/main.rs:17–72`, `src/visualizer/source.rs:50–117,242–279`. Third-token player detection, CRLF support, board and piece widths, typed errors, engine stream recovery, and legacy text replay. |
| `legal.ts:31` | `src/game.rs:42–91`. Exactly one own overlap, zero enemy overlaps, occupied-cell bounds, and row-major enumeration. Empty trailing margins may extend beyond the board. |
| `distance.ts:12` | `src/strategy.rs:93–143`. Enemy markers and the two-pass Manhattan transform. JavaScript uses `Infinity` for Rust's saturating unreachable value. |
| `territory.ts:26`, `:63` | `src/strategy.rs:172–269`. One FIFO with fresh cells, own edges, then enemy edges. Empty neighbours retain up/down/left/right order. Equal-distance conflicts propagate `Tied`. Only positive-distance cells contribute to lead. |
| `strategy.ts:66`, `:87`, `:173` | `src/strategy.rs:19–90` and `src/main.rs:45–54`. Stable closest-first scoring, then highest lead, shortest distance, and earliest row-major origin. `formatMove` writes `X Y\n` or `0 0\n`. `chooseMove` exposes scores and optional owner maps, including for the sole legal move Rust returns directly. |
| `simulate.ts:102`, `:170` | `src/visualizer/state.rs:73–91` supplies the latest-piece marker convention. `docs/TECHNICAL.md:32` describes elimination on a failed placement. This portfolio simulation supplies its own seeded boards, pieces, player policies, and turn cap. AG1b documents the cap. |
| `index.ts:1`, `filler.test.ts` | Entry point and attribution header from AG1. Tests cover Rust fixtures, independent references, recorded turns, simulation, and performance. AG1b added five cases and corrected the match fixture. |

## Diagnosis and changes

- The baseline Vitest rerun reported 87/89 passing. The 20×14 simulator test failed at `finished === true`. Its seed-7 bot-vs-random match reached the default 280-turn cap with only player one out. A legal singleton can overlap an own cell without growing territory, so board area does not bound the number of legal turns. The complete-match test now supplies a 1,120-turn cap. Its three pairings finish after 466, 584, and 584 turns. A separate singleton-only fixture verifies that reaching the default cap returns `finished: false`.
- The 40×30 frontier turn itself passed at 93.19 ms worst in the baseline Vitest rerun. The same test then ran a 952-turn bot-vs-bot match in 14,777.5 ms and exceeded Vitest's five-second timeout. The FIFO and board buffers were already reused. The hot work was repeated neighbour calculation and flooding, including scoring the same empty fresh set for every legal origin on singleton turns. The 40×30 replay included 421 singleton turns.
- `territory.ts` precomputes ordered empty neighbours and edge seeds once per turn. `strategy.ts` reuses the zero-fresh lead, copies the shared zero-fresh map into independent result arrays, and builds the enemy distance field only when a candidate has fresh cells. All scored origins still appear in the same order with the same rank and lead. The performance cases now measure the frontier turn and matches individually. A regression asserts at most two floods for the scored zero-growth candidates with maps enabled.
- The optional strategy budget now starts before turn preparation, matching Rust's deadline placement. The closest-first loop scores its first candidate and checks the deadline between candidates. Default browser scoring evaluates the full set. Wall-clock budgets can produce different prefix lengths across runtimes.

## Node 22.19.0 timings

Direct Node measurements use the same fixtures before and after, with the TypeScript compiled to temporary CommonJS output. Turn results use seven measured runs after warm-up. The 20×15 match uses seed 5, two bots, a 1,200-turn cap, and five measured runs.

| Work | Before | After |
| --- | ---: | ---: |
| 40×30 legal enumeration, median | 0.04 ms | 0.08 ms |
| 40×30 enemy scan and distance transform, median | 0.77 ms | 1.02 ms |
| 40×30 territory BFS for 205 candidates, median | 11.82 ms | 7.29 ms |
| 40×30 complete frontier turn, median / worst | 14.17 / 15.76 ms | 10.03 / 12.77 ms |
| 40×30 singleton turn with two owner maps, median | 5.15 ms | 0.54 ms |
| 20×15 full bot-vs-bot match, median / worst, 550 turns | 271.04 / 335.37 ms | 95.15 / 141.35 ms |
| 40×30 full bot-vs-bot match, one run, 952 turns | 4,291.49 ms | 851.28 ms |

The targeted Vitest run measured 53.03 ms worst for the frontier turn, 211.5 ms for the 20×15 match, and 3,382.4 ms for the 40×30 match. The complete replays matched the baseline, including scores of 206–89 and 804–363.

## Verification and evidence

```text
npx -y vitest@5.1.2 run src/lib/algorithms/filler
Test Files 1 passed (1). Tests 94 passed (94). Duration 6.61 s.

npx -y -p typescript@5.9 tsc --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --target es2022 --module esnext --moduleResolution bundler src/lib/algorithms/filler/index.ts
Exit 0. No diagnostics.
```

- The in-repo suite includes a Rust fixture transcription, independent territory and move references, and the four-turn `docs/example.filler` replay. An additional Node comparison matched moves, rankings, counts, and owner maps exactly in 2,000 comparisons across 500 boards, both players, and uncapped or capped scoring.
- Evidence scripts and compiled before/after copies are under `%TEMP%/hht-ag1b-filler-8c61be/` (`bench.cjs` and `parity.cjs`). The durable evidence is the test suite and command summaries above.
- The 40×30 full-match regression uses Vitest's wall-clock timeout and can be sensitive to host load. Simulations with many zero-growth turns can reach their configured cap and return a partial replay.
