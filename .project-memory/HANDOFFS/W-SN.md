# W-SN · Spatial Network

Implemented and verified on `agent/W-SN`. Implementation commit `c1f43e20c414b9021b0979de22e8671af288a3f0`.

## Files and decisions

- `src/worlds/spatial-network/` contains the case study, original planet artwork and WebGL renderer, scoped styles, and membership simulation. The page reads its facts and prose from the existing project entry and places each body section alongside its corresponding diagram or demo.
- `src/lib/data/spatial-network/` contains the research architecture graph, the eight nine-token palettes and scene parameters, weekly merge counts, and theme mapping tests. The chart measures merges by integrator.
- The hero and Planets section share one saved selection. The scene loads through the foundation mount helper, which handles visibility, DPR, reduced motion, and page teardown. The SVG poster follows the same palette.
- The membership simulation represents one prospective member. Two clients can read the same pending attempt, then the guarded update commits for one client and rolls back for the other. The transition logic is pure TypeScript.
- `tests/e2e/worlds/spatial-network.spec.ts` exercises the desktop and mobile routes by keyboard, verifies the active SVG state, checks WebGL fallback and still frames, and checks the 390 px viewport.

## Verification

| Gate | Result |
| --- | --- |
| `npm ci` | Installed under Node 22.19.0. npm reported existing package engine and audit notices. |
| `npm run check` | 112 files checked with 0 errors, warnings, or hints. |
| `npm run test` | 246 passed, 2 skipped across 12 files. The existing RAG timing test passed when run without concurrent build load. |
| `npm run build` and `npm run build:subpath` | Both passed with 20 pages. |
| `npx playwright test tests/e2e/worlds/spatial-network.spec.ts --workers=2` | 8 passed. |
| axe WCAG A/AA in `main` at 390 px | 0 violations. |
| Root browser link check | 11 internal destinations resolved. Used browser verification because the checkout lacks `scripts/check-links.mjs`. |
| `/HHT/` browser smoke test | 11 internal destinations resolved. The animated scene paused offscreen, the no-JavaScript poster rendered, and eight viewport widths from 360 to 1920 px fit without horizontal overflow. |
| JavaScript budget | 61,196 gzip bytes across the route's modules excluding Three.js. The world controller, membership demo, procedural scene, and lazy mount account for 9,572 bytes. |
| Fold captures | Reviewed at 1440 × 900 and 390 × 844. Screenshot script reported zero console errors. |

## Evidence

- [Desktop hero](../QA/W-SN/work_spatial-network-1440-fold.png)
- [Mobile hero](../QA/W-SN/work_spatial-network-390-fold.png)
- [Saturn theme and keyboard focus](../QA/W-SN/saturn-1440-fold.png)
- [Membership race result](../QA/W-SN/membership-1440-fold.png)

GPU verification used Chromium with SwiftShader. Physical-device frame rates are unmeasured. The world uses higher-specificity palette selectors because the shared palette defaults load after the page's inline theme. No shared changes are required for this route.
