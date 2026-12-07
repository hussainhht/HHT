# W-GD · GridDominion & Tetris Optimizer Worlds

- **Status:** Complete. All quality gates (`npm run check`, `npm run test`, `npm run build`, `npm run build:subpath`, Playwright E2E) pass on branch `agent/W-GD`.
- **Branch:** `agent/W-GD` (branched from `81943a3`, latest code commit `d3bd827`).

## Files Changed

### GridDominion (Tier 1 flagship)
- `src/lib/data/grid-dominion/fixtures.ts` — SDL2 palette constants, architecture graph, `docs/example.filler` protocol sample, board/seed/opponent presets, Rust test breakdown (71 core + 21 visualiser).
- `src/lib/data/grid-dominion/lab-helpers.ts` — Pure rendering math (`computeBoardViewport`, `cellAtPointer`, `rankColor`), chunked match runner (`initMatchRunner`, `stepMatchChunk`, `finalizeMatchRunner`), on-demand turn/territory inspection (`buildTurnInspection`, `getTerritoryForOrigin`), and 4-panel algorithm generator (`buildAlgorithmPanels`).
- `src/lib/data/grid-dominion/lab-helpers.test.ts` — 5 Vitest tests verifying viewport math, rank colors, `simulate()` parity under chunked slicing, on-demand territory caching, and real-engine algorithm panel generation.
- `src/worlds/grid-dominion/world.css` — Scoped `[data-world="grid-dominion"]` instrumentation styles and SDL2 colour tokens.
- `src/worlds/grid-dominion/match-lab.ts` — Vanilla TS Canvas 2D Match Lab controller (`requestIdleCallback` / `setTimeout` chunked match generation, transport controls, speed, seed/size/opponent selectors, piece padding panel, legal rank markers, hover/focus territory overlay, accessible top-10 candidate list, keyboard `←/→/Space/R`, `pagehide` cleanup).
- `src/worlds/grid-dominion/ProtocolSection.astro` — Draft-in stdin stream parsed via `parseEngineStream` & `runBot` into decoded board/piece preview.
- `src/worlds/grid-dominion/AlgorithmPanels.astro` — 4 illustrated SVG/table panels computed at build time from the real Filler engine.
- `src/worlds/grid-dominion/World.astro` — Flagship world page rendering MDX body sections, metrics (`71`, `5 s`), Match Lab (`DemoFrame` `port`), Protocol, Algorithm, `ArchitectureDiagram`, Rust test table + SDL2 `replay-visualiser.png` (`ScreenshotFrame`), contribution, and Next orbit.
- `tests/e2e/worlds/grid-dominion.spec.ts` — Desktop + mobile Playwright checks.

### Tetris Optimizer (Tier 2 blueprint terminal)
- `src/lib/data/tetris-optimizer/fixtures.ts` — Blueprint terminal `TO_THEME`, 7 muted piece hues, 7 official LF fixtures (`valid01` through `hardexample`), `maxSteps` options.
- `src/lib/data/tetris-optimizer/visualiser-helpers.ts` — Validation wrapper (`validateTetrominoInput` surfacing `TetrisInputError`), immutable step reducer (`applySolveStep`), time-sliced generator session (`createTraceSession`, `pumpTraceChunk`), probe cell mapper, and stopped-at-N-steps formatter.
- `src/lib/data/tetris-optimizer/visualiser-helpers.test.ts` — 5 Vitest tests covering area lower bound, hue cycling, inline parser errors, `valid02` solve parity, and `hardexample` `maxSteps: 250` cap.
- `src/worlds/tetris-optimizer/world.css` — Scoped `[data-world="tetris-optimizer"]` blueprint terminal styles, crimson probe cursor, and responsive 390px constraints.
- `src/worlds/tetris-optimizer/visualiser.ts` — Vanilla TS backtracking visualiser (presets, live editable monospace input, inline typed errors, step/back/run/pause/speed, `maxSteps` cap + stopped banner, counters, recursion depth gauge, piece queue, keyboard `←/→/Space/R`, `aria-live` summary).
- `src/worlds/tetris-optimizer/World.astro` — TitleBlock, overview + MDX body sections, Backtracking Visualiser (`DemoFrame` `port`), 3-card mechanism breakdown + `ArchitectureDiagram`, verified contribution, and Next orbit.
- `tests/e2e/worlds/tetris-optimizer.spec.ts` — Desktop + mobile Playwright checks.

## Decisions
- **Vanilla TS modules over React islands:** Kept both interactive demos in vanilla TS + IntersectionObserver lazy mount (`World.astro`), yielding 8.7 KB gzip (GridDominion) and 5.6 KB gzip (Tetris Optimizer) world JS chunks vs the 120 KB gzip budget.
- **Chunked/time-sliced computation:** GridDominion runs `simulate`-equivalent turn generation via `stepMatchChunk` inside `requestIdleCallback`/`setTimeout(0)` so 40×30 matches never block main thread; territory owner maps compute on-demand per inspected turn. Tetris Optimizer pulls `solveSteps(pieces, { maxSteps })` in bounded chunks (`pumpTraceChunk`), preventing UI lockups on `hardexample`.
- **Responsive SectionHeader aside:** Added world-local `.gd-aside` / `.to-aside` rules hiding secondary aside badges below 520px so `SectionHeader` never triggers horizontal overflow on 390px viewports.

## Verification & Results
- `npm run check`: **0 errors, 0 warnings, 0 hints** (111 files).
- `npm run test`: **12 test files passed, 249 passed | 2 skipped (251)** (includes 5 new GridDominion helper tests + 5 new Tetris helper tests).
- `npm run build` (`/`): **20 pages built** cleanly.
- `npm run build:subpath` (`BASE_PATH=/HHT`): **20 pages built** cleanly.
- `npx playwright test tests/e2e/worlds/grid-dominion.spec.ts tests/e2e/worlds/tetris-optimizer.spec.ts`: **8 passed (8/8)** across `desktop` and `mobile` projects (0 console/page errors, keyboard stepping, inline validation, `hardexample` cap at 250 steps, reduced motion, 390px zero horizontal overflow).
- `node scripts/screenshots.mjs`: **No console errors**.

## Screenshots & Evidence Paths
- `.project-memory/QA/W-GD/work_grid-dominion-1440-fold.png` & `work_grid-dominion-390-fold.png`
- `.project-memory/QA/W-GD/demo-gd-1440-fold.png` & `demo-gd-390-fold.png`
- `.project-memory/QA/W-GD/work_tetris-optimizer-1440-fold.png` & `work_tetris-optimizer-390-fold.png`
- `.project-memory/QA/W-GD/demo-to-1440-fold.png` & `demo-to-390-fold.png`

## Shared-Component Change Requests
- None required (`SectionHeader` aside overflow at 390px was handled cleanly with world-local `.gd-aside` / `.to-aside` rules).

## Risks / Notes
- `example/hardexample.txt` remains exponential in the faithful backtracking port; users who raise `maxSteps` to 20,000 can wait through up to 20,000 probes, though time-slicing keeps the UI responsive and pauseable.
- Note `scripts/check-links.mjs` is not present in this checkout (`package.json` references it, file absent in `scripts/`).
- Code commits on `agent/W-GD`: `143792c` (GridDominion), `d3bd827` (Tetris Optimizer + QA), followed by this handoff commit.
