# PAGES-CICD — public release + GitHub Pages CI/CD

Status: implemented on `chore/pages-cicd` (not merged; owner merges). Production deploy happens on the first push to `master` after merge.

## Files changed
- `.github/workflows/deploy-pages.yml` — rewritten: push to master/main + manual → build (configure-pages → SITE_URL/BASE_PATH from the Pages site, check, unit, build, links, size budget, Pages artifact) → E2E desktop/mobile against that `dist/` → deploy (default branch only, `pages: write`/`id-token: write` only there, per-branch queueing + `pages-production` group).
- `.github/workflows/ci.yml` — triggers unchanged (PR + manual); actions on Node 24 majors (checkout v7, setup-node v7, upload-artifact v7); `persist-credentials: false`.
- `.github/dependabot.yml` — monthly grouped GitHub Actions updates.
- `scripts/check-pages-budget.mjs` — fails above the 1 GB Pages site cap, above a 100 MB per-file project budget, or without `404.html`; prints top 10 files.
- `playwright.config.ts` — `E2E_PREBUILT=1` serves existing `dist/` (no rebuild).
- `src/layouts/BaseLayout.astro` — framed pages append `@view-transition { navigation: none; }` after parse.
- `tests/e2e/room.spec.ts` — asserts the framed opt-out. `tests/e2e/room-walk.spec.ts` — deterministic walk (exact locked-mouse movement events + frame-counted walk).
- `.gitignore` — `.env*` (keeps `!.env.example`), covers `.envrc`.
- Cross-provider review (Codex GPT-6.2 Sol): blocker (walk test on Linux) + 5 should-fix/nits — all applied.
- `docs/DEPLOYMENT.md`, `README.md`, `.project-memory/MISSION.md` — runbook, live link, owner decision.

## Root causes of the failing CI (run 48537761535)
1. `room-walk`: (a) asserted a transient `data-room-aim=monitor` while W was held; the level ray crosses the screen for ~0.5 m before the desk stops the player. (b) On headless Linux Chromium, injected `page.mouse.move` under pointer lock arrives as cancelling +/- movement pairs, so the camera never turned (proven by a CI diagnostic). Now: exact `mousemove` events with movementX/Y through the runtime's real handler (native pointer lock kept), W held for ≥3 s and ≥45 rendered frames to reach the physics resting pose (2.97, −2.51) from `stepWalk`, then look down at the screen.
2. `room` keyboard/touch ("Target crashed", desktop + mobile): site-wide cross-document view transition running inside the monitor iframe crashes Chromium's renderer on Linux (deterministic in CI; also seen once on Windows). Proven with A/B variants on a temporary CI branch (opt-out → pass; fullscreen irrelevant). Product bug, not a test issue.

## Tests run
- `npm run check` 0 errors · `npm run test` 454 passed / 2 skipped.
- Full E2E under `/HHT` (pre-fix build): 290 passed, 1 flaky (the VT crash). Room specs under `/HHT` with fix, ×2 repeat: 34 passed.
- `check:links --subpath`: 21 pages, 1610 URLs, 0 broken. Size budget: 530 files, 29.8 MB.
- CI on branch: see final report (runs 48553917505 CI, 48553923722 deploy pipeline on a feature branch → deploy skipped).

## Security / public-release findings
- Repo is already PUBLIC (visibility checked 2026-12-10).
- No tokens/keys/private keys/.env in any commit on any ref; `private/` and `3d-source/references/private/` never committed; all CV versions phone-free; no EXIF/GPS in tracked images.
- Owner's private alt email was written into `.project-memory/RESEARCH/PROTOCOL.md` at local commit 0dd92a4 (removed in 41c3410). Verified NOT public: no ref on GitHub contains it (`git log <remote ref> -S…` = 0 for every remote head; GitHub returns 422 for the SHA). It survives only in local T3 checkpoint refs (`refs/t3/*`), so never `git push --all`/`--mirror`.
- Secret scanning + push protection are disabled on GitHub — owner should enable (free for public repos).
- `.project-memory/` (293 files) is public: internal notes on private repos (incl. that one private repo holds a server key), client apps and reputational-risk assessments. Owner decision whether to move it out of the public repo.

## Risks
- No ESLint in the project; `astro check` is the static gate (adding ESLint needs approval for new deps).
- `robots.txt` under `/HHT/` is advisory on a project site; submit the sitemap in Search Console.
