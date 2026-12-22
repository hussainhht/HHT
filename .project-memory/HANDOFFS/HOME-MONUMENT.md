# HOME-MONUMENT

Status: **complete, committed locally, not pushed.** Branch `feature/home-monument`.

The homepage is a scroll-driven walk through the HHT monogram, built as a crimson building in the sea. Each featured project has a room made from its own numbers. The theme switch is a time of day.

## Files

- Page: `src/pages/index.astro`, `src/styles/home.css`, `src/components/monument/`
- Runtime: `src/lib/monument/` (with unit tests)
- Assets: `public/monument/` (model, seven light textures, 40 stills)
- Pipeline: `3d-source/monument/` (Blender build, bake, pack, stills). Its `out/` folder is ignored.
- Tests: `tests/e2e/pages/{home,core}.spec.ts`, `tests/e2e/{room,webgl}.spec.ts`, `tests/e2e/worlds/procurely.spec.ts`
- Removed: `src/components/HomeProjectCard.astro` (no users left)
- Docs: `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `ASSET_REGISTRY.md`, `DECISIONS.md` (D15)

## Decisions

- The page is complete HTML. The live scene is an addition; stills replace it for reduced motion, Save-Data, no WebGL 2, software renderers, no JavaScript and the 3D room's monitor.
- Every count in the building is a project fact: 386 slabs, 111 columns, 8 planet themes, 8 windows. The GridDominion floor replays a simulated match from the browser port, and the plate says so.
- Water, planets and the match can be paused. Walking and the theme still work while paused.
- Portrait screens have their own camera at every stop, including the closing aerial view.

## Found and fixed in the last pass

| Problem | Fix | Effect |
| --- | --- | --- |
| three.js compiled every shader twice and swapped programs every frame, because it keys them on output colour space | Declare linear output; the shaders encode sRGB themselves | Full walk 41 → 58 fps |
| A throwaway WebGL context tested the GPU, then a second one drew | One context for both, opened after the first paint is on screen | Worst single stall about 640 → 145 ms |
| Night sea stayed daylight grey in GridDominion, Guidely and Procurely after a theme switch | Those rooms now mirror the sky alone | Correct live and in the stills |
| Closing view cut off the H on phones | New portrait camera | Whole monogram in frame |

## Speed

Production build, Radeon integrated graphics, headless Chromium, 1440×900. Raw numbers in `QA/HOME-MONUMENT/`.

| Measure | Result |
| --- | --- |
| Lighthouse desktop | Performance 99, accessibility, best practices and SEO 100 |
| Lighthouse mobile, three runs | Performance 73, 87, 86. Accessibility, best practices and SEO 100 every time |
| Largest contentful paint | 0.75 s desktop, 1.6 s mobile |
| Full walk in six seconds | 58 fps |
| Pointer moving at the gate | 60 fps |
| Standing still / paused | 30 fps / 0 fps, by design |
| Initial JavaScript | 55 KiB gzip of a 60 KiB budget; Three.js is not in it |

## Tests

| Check | Result |
| --- | --- |
| `npm run check` | 0 errors, 0 warnings, 1 unrelated hint |
| `npm run test` | 40 files, 509 passed, 2 skipped |
| Both builds and link checks | 26 pages, 1,949 URLs, 0 broken at `/` and `/HHT` |
| Full browser suite at `/` | 480 passed, 47 skipped, 5 failed on other pages: four 45 s timeouts and one image not loaded yet, with 8 browsers on one machine. Those tests then passed 28 of 28 with 3 browsers |
| Browser tests at `/HHT` | 73 passed, 3 skipped (`base-path`, `smoke`, `home`) |

## Evidence

`.project-memory/QA/HOME-MONUMENT/`: contact sheets for wide and phone in both themes, a tablet without the live scene, `lighthouse.json`, `webgl.json`.

## Risks and open points

- **Lighthouse mobile performance is below the 90 target for `/`.** The rest is first layout, which every page pays, and the 3.6 s sunrise, which Lighthouse counts as slow loading. Shortening the sunrise is the next lever.
- No real phone was tested. Phone results come from emulation on this machine.
- The hero says "Hussain Ali H. Hameed". Other pages say "Hussain Ali Hassan". This was already so before this work.
- Earlier staged edits (About, Achievements, Contact, older handoffs and QA images) are not part of this commit and are still staged.
