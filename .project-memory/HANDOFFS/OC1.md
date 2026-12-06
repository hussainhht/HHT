# OC1 — Port Go backtracking tetris solver to TypeScript

- **Status:** DONE. 46/46 tests pass; strict `tsc` clean. No commit made; no files outside the assigned set touched.
- **Branch:** `master` (shared checkout), working tree contains other agents' changes — none of them mine.

## Files added

- `src/lib/algorithms/tetris/parse.ts` — `parseTetrominoes(text)`, `TetrisInputError` (`code` + exact Go message), `Cell`, `Piece`.
- `src/lib/algorithms/tetris/solver.ts` — `solve(pieces)`, `solveSteps(pieces, { maxSteps })`, `TetrisSolveError`, event types.
- `src/lib/algorithms/tetris/index.ts` — re-exports.
- `src/lib/algorithms/tetris/tetris.test.ts` — Vitest suite (46 tests).
- `.project-memory/HANDOFFS/OC1.md` — this file.

## Semantics: how each rule maps to the Go source (commit 1ba7cd7)

Parsing (`tetris/parser.go`):

- CRLF rejected first: `parser.go:17` → code `crlf`, message `invalid: CRLF detected`.
- Split on LF, drop **one** trailing empty element, empty input rejected: `parser.go:21-31`.
- Line count must satisfy `5k - 1`: `parser.go:34-36` (note the Go comment says 5k; the code and README's "5N-1" win, as the research note records).
- One empty separator required between blocks: `parser.go:46-50` (`invalid: missing or invalid separator`).
- Four rows per block: `parser.go:64-66`; per-row byte length must be 4: `parser.go:70-73`; only `.`/`#`: `parser.go:75-81`.
- Exactly four `#`: `parser.go:85-87`.
- Connectivity as summed cardinal-neighbour count 6 or 8: `parser.go:106-130`.
- Normalise with min-x/min-y subtraction, cell order preserved (row-major input order): `parser.go:134-154`; label `'A' + index`: `parser.go:99`.
- Line length is measured in **UTF-8 bytes** (`utf8ByteLength`), because Go checks `len(line)` on `[]byte`. Verified against the Go binary on `...é` (5 bytes → length error) and `é#.` (4 bytes → character error).

Solving (`tetris/solver.go`):

- Empty piece list throws `no tetrominoes to solve` (`solver.go:10-12`).
- Start side `ceil(sqrt(4 * n))`, grow by one through 26, first feasible square wins (`solver.go:15-23`).
- Depth-first search in input order, rows then columns; place → recurse → remove on failure (`solver.go:29-50`).
- Occupancy/bounds check per cell in cell order, then place/clear the four cells (`solver.go:54-87`).
- No rotations, no memoisation, no partial-placement heuristics were added.
- The internal board is a flat `Uint16Array` (0 = empty, `index+1` = piece) and the scan is clamped to the piece bounding box. A placement excluded by that clamp would fail the Go bounds check anyway, so the set and order of *successful* placements is unchanged — this is only a constant-factor optimisation.

Visualiser (`solveSteps`):

- `grow` per candidate size; `try` for **every** board position probed row-major (literal Go loops); `place` / `remove` around recursion; `done` on the solution; `aborted` when the probe budget is spent.
- `board` snapshots are emitted only on `place`, `remove`, `done`; `piece`/`x`/`y` are the placement origin.
- `maxSteps` counts `try` probes only (default unlimited), so `place`/`remove` stay balanced and an abort never leaves a half-applied event stream. `maxSteps: 0` yields `[grow, aborted]`.
- Behaviour is deterministic; the generator throws `TetrisSolveError` for no pieces / no solution.

## Verification

Go goldens: built the unmodified repo (`go 1.24.2`) at HEAD `1ba7cd7` to a temp dir, ran it on LF copies of every fixture (committed content is `i/lf`; this Windows checkout shows `w/crlf` due to autocrlf, which the parser rejects by design). Its stdout is the `expected` board text in the test file.

```
npx -y vitest@5.1.2 run src/lib/algorithms/tetris

 Test Files  1 passed (1)
      Tests  46 passed (46)
   Duration  37.21s (tests 99%)
```

Coverage: all 11 valid fixtures (exact Go boards) · all 13 invalid fixtures plus CRLF, double trailing newline, whitespace-only, multi-byte length cases (exact Go messages + codes) · normalisation/order · A/B/C labels · one optional terminal LF · `solveSteps` final board === `solve` board (valid01/02/complex) · grow starts at the area bound · place/remove balance equals piece count at `done` · snapshots only on place/remove/done · determinism · `maxSteps: 5` and `maxSteps: 0` aborts · empty piece list.

```
npx -y -p typescript@5.9 tsc --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --target es2022 --module esnext --moduleResolution bundler src/lib/algorithms/tetris/index.ts
tsc exit=0
```

## Risks / notes for the UI task

- `example/hardexample.txt` is intrinsically slow: the Go binary needs **102.7 s** for it, our port about **40 s** (test timeout set to 240 s). Every other fixture solves in milliseconds. The demo must cap autoplay for large fixtures via `maxSteps` rather than calling `solve()` unbounded in the main thread.
- Labels follow Go byte arithmetic (`String.fromCharCode(65 + index)`); past 26 pieces they stop being `A–Z`. Demo presets should stay within `A–Z`.
- Repository fixtures are CRLF in this checkout; the module intentionally rejects CRLF like the original, so UI examples must build LF text.
- `parseTetrominoes` operates on text, not files, so the Go "cannot read file" error has no analogue.
