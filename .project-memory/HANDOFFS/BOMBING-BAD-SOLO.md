# Bombing Bad solo lobby · 2026-12-25

Status complete. Branch `feature/bombing-bad-solo-lobby` from origin/master efb978e. Implementation 8138f9d. Local only.

## Changes and evidence

- Updated the hero and restaurant guidance in src/worlds/bombing-bad/World.astro, gallery descriptions in data.ts and source credits in src/content/projects/bombing-bad.mdx. Added both entry names to tests/e2e/worlds/bombing-bad.spec.ts and refreshed .project-memory/RESEARCH/projects/bombing-bad.md.
- Checked bomberman-dom main d50f3dd (8d3f512) and the published game. Replaced the old modes and chat shots with the title and solo lobby, then refreshed the ballot. Actual captures in src/assets/projects/bombing-bad/shot-{start,room,vote}.jpg. Kept the existing six-image viewer and earlier explicitly labelled silent video.
- Verified both paths in Chromium. Quick Start still asks for rules. Enter Lobby allows changing board size and difficulty before starting. On the local /HHT/ build, tapped through the real embedded game on a 390 px viewport to Classic and map voting, then closed it. Desktop film playback, seek and fullscreen checked.
- Local evidence in %TEMP%/bb-hero-{1440,768,390}.jpg and %TEMP%/bb-live-mobile.jpg. Logs in %TEMP%/bb-*.log.

## Checks

- npm run check passed with one unrelated hint. npm test passed 604, skipped 2.
- Root and /HHT/ builds passed. Both link checks passed with 2,836 internal URLs and zero broken links each. Public repository, game and three documentation links returned 200.
- Playwright bombing-bad.spec.ts passed 35 and skipped 3 at each base (/ and /HHT/). Includes both themes, axe, keyboard viewer, responsive layout, reduced motion and no-JS content.

## Risks

The game is hosted separately and can change independently. The historical film shows the earlier two-arena build. No deployment performed.
