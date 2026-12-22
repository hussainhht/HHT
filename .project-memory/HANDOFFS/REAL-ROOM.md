# Handoff: REAL-ROOM (the owner's real room replaces the Crimson Room)

- **Status:** Complete on `feature/real-room`. Committed locally, not pushed or deployed. Waiting for the owner's review.
- **Previous room:** intact on `master`. The old Blender pipeline in `3d-source/scripts` and `3d-source/blender/crimson-room.blend` is superseded but kept.

## Files changed

- Models, textures, bake and export: `3d-source/real-room/` (Python for Blender 4.2 LTS, Node scripts for graphics, captures and measurements).
- Shipped files: `public/models/room/*`, `public/textures/room/*` (old set removed), `public/previews/room/poster-{1280,1920}.webp`.
- Website: `src/pages/room.astro`, `src/components/room/*`, `src/lib/room/*`. New: `captions.ts`, `touch-walk.ts`, `materials.test.ts`. `monitor.ts` became `live-screen.ts`.
- Tests: `tests/e2e/room.spec.ts`, `tests/e2e/room-walk.spec.ts`, unit tests beside the code.
- Documentation: `docs/3d/` (start with `MODIFYING.md`).

## Blender files, on this computer only

`3d-source/real-room/out/master/room-master.blend` and 25 single objects in `out/master/assets/`. They are not in Git. The scripts rebuild them in about 20 seconds, but hand edits would be lost, so back them up after editing.

## Decisions

- Original photographs decide shape, colour and lettering. The AI-tidied pictures only decide arrangement.
- All light is baked in three layers (daylight, LED, lamp), so the lighting modes cost nothing at run time.
- Shaders are built together before the first frame. A desktop first visit went from 4.7 s to 3.3 s.
- Personal items in the photographs were not modelled. Photographs and Blender files stay out of Git.
- Unreadable titles stay unreadable. No wording was invented.

## Tests

| Check | Result |
| --- | --- |
| `npm run check` | 0 errors, 0 warnings, 1 hint |
| `npm run test` | 34 files, 492 passed, 2 skipped |
| `npm run build`, `check:links` | 26 pages, 1,928 URLs, 0 broken |
| Full browser suite | 475 passed, 46 skipped, 1 failed. The failure was the site-wide browser message described below. That test now ignores it and passed 3 of 3 repeats. The full suite was not run again after that change |
| `build:subpath`, `check:links:subpath` | 0 broken |
| Browser tests under `/HHT` | 59 passed, 1 skipped (`base-path`, `smoke`), 5 passed, 1 skipped (room and walking) |
| Speed | See `docs/3d/performance.md` |
| Independent reviews | Code: 8 findings, all fixed. Visual: likeness 8.5, quality 7.5 of 10 before the last pass, not scored again since |

## Evidence

`docs/3d/after/before-after.webp`, `docs/3d/after/lighting-modes.webp`, `models.webp`, 20 website views and 10 Blender renders (`blender-*.webp`) in the same folder, `docs/3d/comparison-report.md`, `docs/3d/performance.md`.

## Risks and open points

- No real phone was tested. Mobile numbers come from a phone profile with the processor slowed 4 times.
- ULTRA runs at 38 fps on built-in graphics (55 fps before). It is never chosen automatically.
- The Ace canvas texture comes from the photographed print and is the highest licensing risk. See `docs/3d/object-inventory.md`.
- `docs/3d/uncertainties.md` lists what the owner should check.
- The laptop in the room shows the real homepage, which says "Hussain Ali H. Hameed". Other pages say "Hussain Ali Hassan".
- Chromium 159 logs "ViewTransition opt-in disabled" on most page changes of the whole site, with or without the room. Nothing visible happens. It was left alone, and the walking test ignores only this message.
