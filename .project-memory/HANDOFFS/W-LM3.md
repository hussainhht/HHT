# W-LM3 · Lem-in 3D

## Status

Complete on `agent/W-LM3`. Implementation head `02862e4` includes the earlier `agent/W-LM2` merge at `b3ab3a2` and the scaffold checkpoint at `cc69df4`. The QA handoff is committed separately.

## Files and decisions

- `src/worlds/lem-in-3d/{World.astro,world.css,simulator.ts}` renders the world at `/work/lem-in-3d/`. The build renders the initial SVG and route list. A lazy-loaded browser module solves each selected map with the TypeScript port and replays the returned turns. Endpoint numbers show the waiting and arrived ants. White dots identify ants in transit.
- `src/lib/data/lem-in-3d/{fixtures,simulator-helpers,simulator-helpers.test}.ts` supplies five upstream presets and shares plot data between the static and interactive renderers. Removed the unused draft comparison and map editor helpers.
- `src/lib/algorithms/lemin/{index,paths,lemin.test}.ts` carries forward the optional search budget and typed failure from the merge. The unbudgeted solver matches all eight Go fixtures. The preset tests exercise the browser budget, and the default map also matches the Go output turn for turn under that budget.
- `tests/e2e/worlds/lem-in-3d.spec.ts` covers preset changes, replay, reset, keyboard input, instant reduced-motion steps, the no-JavaScript view and the link to the original playground. The on-page view uses SVG and presets. The WebAssembly playground provides map editing and 3D playback.

## Gates

| Gate | Result |
| --- | --- |
| `npm run check` | 221 files, 0 errors, 0 warnings, 0 hints |
| `npm run test` | 24 files, 404 passed, 2 skipped |
| `npm run build` and `npm run build:subpath` | 20 static pages each |
| Root and `/HHT` link checks | 1,538 internal URLs per base, 0 broken links |
| World spec on port 4561 | 6 passed across desktop and mobile |
| Shared axe and layout specs on port 4561 | 3 passed, 1 mobile layout duplicate skipped. Zero serious or critical axe findings. Layout passed at 360, 390, 768, 1024, 1440 and 1920 px |
| Screenshots against Astro preview on port 4562 | 2 fold captures reviewed, zero console errors |

The simulator chunk is 6,808 bytes gzip. The muted text is 7.48:1 or higher across the dark UI surfaces, and the toolbar’s enabled control borders are at least 3.14:1.

The final Playwright runs used two workers against the fresh root build. A six-worker run during the subpath build reached reset in the mobile replay case before hitting the overall timeout.

## Evidence

- [390 × 844 fold](../QA/W-LM/work_lem-in-3d-390-fold.png)
- [1440 × 900 fold](../QA/W-LM/work_lem-in-3d-1440-fold.png)

## Risks

The browser replay is bounded to the bundled maps. The live playground link depends on the upstream GitHub Pages deployment. Both static builds emit the existing Guidely Vite import warnings.
