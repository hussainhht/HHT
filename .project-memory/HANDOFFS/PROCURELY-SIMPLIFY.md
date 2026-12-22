# PROCURELY-SIMPLIFY

**Status:** implemented, awaiting owner approval. Not committed, not deployed. Supersedes the page described in `PROCURELY-CASE-STUDY.md`.

## Files
- Rewritten: `src/worlds/procurely/{World.astro,world.css,data.ts,data.test.ts}`, `components/DemoVideo.astro`, `tests/e2e/worlds/procurely.spec.ts`
- Added: `components/Architecture.astro`, `components/Screenshots.astro`, `icons.ts` (Simple Icons, CC0), `src/assets/projects/procurely/dataset.png` (frame at 0:36 of the owner's recording)
- Removed: `components/ArchitectureDiagram.tsx`, `components/ScreenshotsGallery.tsx`

## Root causes
- **Video missing:** the long-running `astro dev` process served a stale `data.ts` without the video path, and `DemoVideo` rendered nothing when the path was undefined. `src` is now a required prop.
- **Gallery empty:** in the same dev process React islands crash on hydration (`jsxDEV is not a function`), and React then removes the server-rendered images. Gallery and diagram are now static HTML plus a small script.

## Decisions
- 3,817 to 565 words; 17,984 to about 5,520 px tall at 1440 px.
- Player is capped to viewport height so its controls are visible after "Watch Demo".
- Architecture follows `backend/agent.py`; follow-ups rejoin at schema validation, as in the Procurely README.

## Risks
- Editing `data.ts` may again need a dev-server restart.
- Playwright's bundled Chromium may lack H.264; the playback test skips there. Playback was checked in installed Chrome.
