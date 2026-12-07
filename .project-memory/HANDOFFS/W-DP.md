# W-DP · Devil Patrick

## Status

Implemented the bespoke static world at `/work/devil-patrick/` on `agent/W-DP`. Implementation commit `18830fa`.

## Files

- `src/worlds/devil-patrick/` renders the research page, responsive SVG timeline, report attribution bars, gallery, and public-game CTA. The prose is pulled from the six sections of the existing MDX entry.
- `src/lib/data/devil-patrick/` holds the cited agent roster, task offsets, lead checkpoints, bug attributions, accepted test stages, and timeline math. Six Vitest cases check the published figures and timeline boundaries.
- `tests/e2e/worlds/devil-patrick.spec.ts` covers desktop and mobile rendering, keyboard and milestone jumps, playback, reduced motion, 390 px overflow, and the no-JavaScript view.
- `.project-memory/QA/W-DP/` holds four reviewed fold captures.

## Evidence decisions

- The public clone at `b5394a4` has 43 bug ledger rows. The portfolio entry and independent audit use 35. The timeline uses the first 35 rows, `BUG-001`–`BUG-008` and `BUG-101`–`BUG-127`. The reporter breakdown reconciles to 26 other-model, eight same-model, and one process report. The page discloses the larger ledger.
- Task intervals use the corrected assignment and completion-notice timestamps from `AGENT_TASKS.csv`. The run origin is the 13:22:33 UTC prompt timestamp from `PROJECT_TIMELINE.csv` EV-042. Lead ticks show logged events. Published milestone positions are 0:55, 3:31, 4:05, and 5:12.
- The independent test CSV covers earlier checkpoints. The test figures on the page come from the accepted `01bebb7` saved suite and match the content entry. All nine stages passed, including 74 unit, 18 gameplay, nine UI, and 14 regression checks.
- Hussain is credited with experiment design, specification and the stop decision. The game implementation is labeled AI-generated throughout. The artifact showcase uses supplied repository captures. The optional Three.js vignette was omitted to keep the page lightweight. Gzipped timeline JS is 1,892 bytes.

## Verification

- `npm ci` completed. The pinned sitemap package emitted a Node engine advisory for the installed Node 22.19.0.
- `npm run check` passed with zero errors, warnings, or hints.
- `npm run test` passed once with 245 passing and two pre-existing skips. Later runs, including a one-worker retry, failed the existing RAG corpus timing assertion at 166, 427, and 745 ms against its 150 ms limit. Those runs had 244 passes and two skips. All six W-DP tests passed on each run.
- `npm run test -- src/lib/data/devil-patrick/evidence.test.ts` passed all six focused tests on the final implementation.
- `npm run build` and `npm run build:subpath` each built 20 pages.
- `npx playwright test tests/e2e/worlds/devil-patrick.spec.ts --workers=2` passed all 10 cases using an isolated preview port.
- Axe found zero WCAG 2 A, 2 AA or 2.1 AA violations in the world’s main content at 390 and 1440 px.
- This checkout lacks `scripts/check-links.mjs`. A local build-output check resolved 59 document, script, stylesheet and image references per build, including the `/HHT/` next-project path.

## Reviewed folds

- `.project-memory/QA/W-DP/work_devil-patrick-1440-fold.png`
- `.project-memory/QA/W-DP/work_devil-patrick-390-fold.png`
- `.project-memory/QA/W-DP/timeline-1440-fold.png`
- `.project-memory/QA/W-DP/timeline-390-fold.png`

The final folds show the larger mobile game title, the filled experiment record, and the independent-audit selection on the timeline.

## Risks and integration

- The asset manifest records unverified screenshot reuse terms. The page preserves source links for each capture.
- The page places plain-text MDX paragraphs by their current section headings. If the content entry adds richer Markdown or changes its headings, update the local rendering alongside it.
- The world registers automatically. No shared-component changes are needed.
