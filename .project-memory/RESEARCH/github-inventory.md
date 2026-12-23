# GitHub inventory (R1) — hussainhht · generated 2026-12-07

Source of truth: `.project-memory/PROJECT_INVENTORY.json` (46 repos: 35 public, 11 private). Demo evidence: `LIVE_DEMOS.md`.
Tier proposal counts: **T1 3 · T2 11 · T3 18 · EXCLUDE 14** (leader decides). Status tags: V=verified (repo/API/HTTP), U=unverified.

## Identity & attribution caveats (important)
- Public GitHub: `hussainhht` (name "HUSSAIN ALI H. ALI", created 2024-09-06, no public orgs). Git author name on most commits: `hussainali7` (also his Reboot01 + Netlify handle). A separate GitHub account `Hussainali7` (created 2019, 5 repos) exists — U whether his; not used.
- **`Coder1002`** (GitHub account created 2013, 1 public repo) authored many commits in his repos with git author name `hussainali7` but a *different email hash* from `hussainhht` commits: 3d-lim-in-solver 41, LinearLab_ 39, learn-GSAP- 16, ai-founder 7, roted-tree 9, itcs214-projet 10, AI-Muraqaba 5, DB-MS-05 18, ascii-art-web 5, make-your-game 4 (+67 in l3acler/make-your-game) etc. Probable second account of the same person (U). By login alone `hussainhht` shows 0 commits in learn-GSAP-, ai-founder, AI-Muraqaba, itcs214-projet, roted-tree. JSON keeps `userCommits` (login) and `userCommitsViaAltLogin` separate. **Owner must confirm Coder1002 before any "my work" claim on those repos.**
- Unlinked git names `HUSSAIN ALI` (name match only) appear in 6 repos (e.g. Forum, Reboot-Guild-Hall); counted separately.
- Hash check (no emails written): the email the protocol lists as "alt-email" matches commits authored by teammate `NawraaSayed` in real-time-forum. Do not rely on that email for attribution; leader should verify.

## Overview (repo · tier · lang · team/solo · demo · purpose)
| Repo | Tier | Lang | T/S | Demo | Purpose |
|---|---|---|---|---|---|
| Spacial-Network | T1 | TS/Go | team 4 (user 224 of 531) | ✔ social.l3acler.com + gh-pages preview | Social network + 3D solar-system UI; shortlisted |
| Devil-Patrick | T1 | JS | solo (AI-built) | ✔ gh-pages | 3D game by AI agents; academic experiment |
| GridDominion | T1 | Rust | solo (14/14) | — | Filler bot, BFS territory |
| Past-Future (The Other Me) | T2 | GDScript | team 2 (user 44, Claude 23) | — | Reboot game jam 3D co-op |
| LinearLab_ | T2 | TS | solo+alt | ✔ gh-pages | Linear-algebra course + exact solver |
| make-your-game (REBOOT) | T2 | JS | solo+alt | ✔ (redirect) | Vanilla-JS fighting game (NOT Bomberman) |
| Reboot-Guild-Hall | T2 | JS | solo (47/50) | ✔ netlify (login) | GraphQL profile as guild hall |
| real-time-forum | T2 | JS/Go | team 2 | — | WebSocket forum SPA |
| 3d-lim-in-solver | T2 | Go | team 3 | ✔ gh-pages (WASM) | Lem-in solver + 3D replay |
| HHT.js | T2 | JS | solo (37/37) | — | Zero-dep UI framework |
| Forum---A-Programming… | T2 | Go/CSS | team 4 (user 194/304) | ✔ gh-pages preview | Go forum "Null Pointer" |
| fils-pay (fork) | T2 | PLpgSQL/TS | team | — | FinTech hackathon, AI-heavy |
| LocalBeat | T2 | Kotlin | solo | — | Android music player; 100% AI vibe-coded |
| widing-app (PRIV) | T2* | TS | solo + Claude | ✔ vercel | Zomoroda wedding app; owner decision |
| GameRevive (PRIV) | T3* | TS | team 2 | ✔ gh-pages | Game catalogue; IP risk |
| UniPlan (PRIV) | T3* | TS | solo | — | Deprioritised per directive |
| ascii-art-web · net-cat · tetris-optimizer · atm-management-system | T3 | Go/Go/Go/C | team/team/solo/solo | ascii ✔ | Reboot01/academic exercises |
| shot_share · DATABASE-MANAGEMENT-SYSTEMS-05 · itcs214-projet | T3 | PHP/Go/Java | team | — | University of Bahrain course projects |
| Finding-exoplanets (fork) · live-support-hub · famle-tree · AI-Muraqaba · wain-garagna · ai-founder · AI-Gaming · learn-GSAP- · roted-tree(PRIV) | T3 | mixed | mostly solo | learn-GSAP- ✘ dead | Small/learning/prototype |
| EXCLUDE (14) | — | — | — | — | LinearLab (empty), leetcode (empty), SolveProblem(+m), java-hht-, hussainhht (profile), HHT, gsap-cc-starter (fork), real-time-forum-old / Coding-Forum / my.md / maths / itcs333-lap / itcs333-study (private) |

\* private → `ownerDecisionNeeded: true`; never link source.

## Collaborative repos outside the account (V via API)
- `l3acler/Forum` (hussainhht 111, Coder1002 81, l3acler 66, basayed 35, shalkaabi 6), `l3acler/lem-in` (hussainhht 5), `l3acler/make-your-game` (hussainhht 2), `l3acler/Netcat`, `l3acler/ascii-art-web` — teammate-org mirrors of Reboot01 group projects; teammate `l3acler` also hosts the Spatial Network prod domain.
- `mohaabdulla/Finding-exoplanets` (3 user commits; upstream of his fork; README doesn't say "NASA Space Apps" — U) and `MJ5-byte/fils-pay` (user PR #11 open; fork PR #1 merged).
- `gh search prs`: 31 PRs (30 in own repos: AI-Gaming 12 from codex/*, LinearLab_ 6, Past-Future 9, Spacial-Network 2, fils-pay 1; plus upstream #11). Public events: only Spacial-Network/Devil-Patrick pushes. **No separate Spatial Network team repo exists.** Bombing Bad was not in this scan (searched repos, l3acler, code, GameRevive catalogue: boomtown, maze-wars-cs, ninjago-tournament, popcorn-from-the-cinema, super-nico-bros, reboot, the-other-me); the owner supplied it on 2026-12-23: `hussainhht/bomberman-dom`, see `projects/bombing-bad.md`. Guidely: no repo found (U — probably private/internal at Reboot01).

## Hidden gems
LocalBeat (only mobile/Kotlin; honest vibe-coding badge) · 3d-lim-in-solver (real Go solver compiled to WASM, live) · HHT.js (framework internals, all his) · net-cat (concurrency + admin TUI) · Forum (Null Pointer: 194 commits, live static demo) · ascii-art-web (themed Go web app, live) · DATABASE-MANAGEMENT-SYSTEMS-05 (SQL/DB report) · atm-management-system (C) · shot_share (PHP+MySQL, team) · itcs214-projet (Java) · famle-tree (File System Access API) · AI-Muraqaba / wain-garagna / live-support-hub / ai-founder (breadth; weak READMEs) · GameRevive & widing-app (private but shipped; owner call).

## Technology frequency (non-excluded repos; hand-tagged + GitHub language API)
- Go 10: Spacial-Network, 3d-lim-in-solver, Forum, ascii-art-web, real-time-forum, live-support-hub, DB-MS-05, net-cat, tetris-optimizer, AI-Gaming. JavaScript 9 · TypeScript 7 (UniPlan, widing-app, Spacial-Network, fils-pay, GameRevive, LinearLab_, ai-founder) · Python 5 (minor) · Rust 1 (GridDominion) · Kotlin 1 · C 1 · Java 1 · PHP 1 · GDScript 1.
- React 6 (Spacial-Network, fils-pay, 3d-lim-in-solver, Reboot-Guild-Hall, learn-GSAP-, AI-Gaming) · Next.js 5 (widing-app, Spacial-Network, GameRevive, LinearLab_, ai-founder) · Vite 8 · Three.js 3 (Devil-Patrick, Spacial-Network, 3d-lim-in-solver) · GSAP 2 (learn-GSAP-, gsap-cc-starter) · Tailwind 3.
- Backend/data: SQLite 4 (Spacial-Network, Forum, real-time-forum, wain-garagna) · PostgreSQL (fils-pay) · MySQL (shot_share) · Drizzle 2 (UniPlan, widing-app) · WebSocket 3 (Spacial-Network, real-time-forum, live-support-hub) · GraphQL/JWT (Reboot-Guild-Hall) · Fastify (fils-pay).
- Tooling/infra: Docker 5 (Spacial-Network, fils-pay, Forum, ascii-art-web, GridDominion) · Playwright 3 · Vitest 3 · GitHub Pages/Actions 4 · Vercel/Netlify/Cloudflare/Proxmox (widing-app, Reboot-Guild-Hall, Spacial-Network) · WebAssembly (3d-lim-in-solver) · Godot/ENet (Past-Future) · SDL2/BFS (GridDominion).
- AI-assisted indicators (U/V per repo): Claude trailers or agent files in Devil-Patrick, Past-Future, widing-app, fils-pay, LinearLab_; Codex PR branches in AI-Gaming; Copilot in DB-MS-05 and Finding-exoplanets; LocalBeat declares 100% vibe-coded. Hand-written claims: HHT.js, GridDominion, real-time-forum, make-your-game ("~7,400 lines hand-written").

## Timeline (first repo → now; created dates)
- 2024-09-06 GitHub account. 2025-02-23 `java-hht-` (hello.py) → 2025-06-28 AI-Gaming (Codex, 12 PRs) → 2025-08 Reboot01 era (SolveProblem, net-cat 2025-08-03, Forum 2025-08-25, lem-in 2025-08-21) → 2025-09 ascii-art-web → 2025-10 Finding-exoplanets (10-03..05), wain-garagna, LinearLab (10-23), AI-Muraqaba, itcs214 (11-13) → 2025-12 famle-tree.
- 2026-01 real-time-forum-old (01-18) → 02 atm-management-system, make-your-game, tetris-optimizer → 03 ai-founder, GSAP learning → 04–05 DB-MS-05, Forum finishing, net-cat final → 06–07 real-time-forum rebuild, live-support-hub, ITCS333 labs, shot_share (07-30) → 08 Spatial Network work begins (first commit 2026-08-22), Reboot-Guild-Hall (08-18) → 09-29 account repos created for Spacial-Network/profile README → 10 GridDominion, HHT.js (09-20..10-28), LinearLab_ rebuild (10-02), widing-app, Past-Future (10-19..22), GameRevive, FilsPay hackathon (10-29..11-02) → 11 LocalBeat (11-02..04), Spatial Network final pushes (11-08) → 12 UniPlan (12-04), Devil-Patrick (12-05..06), HHT portfolio repo (12-06).

## Open questions (owner/leader)
1. Confirm `Coder1002` and `Hussainali7` accounts are his (affects authorship counts and "Contributions" claims).
2. Spatial Network: link social.l3acler.com (teammate-hosted) or the Pages preview only? Confirm team-lead role and the four-person roster (U beyond README/profile).
3. Guidely repo? NASA Space Apps 2025 team/Finding-exoplanets role? None found. (Bombing Bad repo: supplied 2026-12-23.)
4. Private-but-live: widing-app (Zomoroda) and GameRevive (LEGO restoration) — publish or hide?
5. make-your-game README link redirects via meta-refresh with a console error; HHT.js/GridDominion have no demo — build a portfolio-native world instead of linking?
6. Profile README says "Computer Science Student"; mission headline is Full-Stack Developer — align copy.
7. Reboot Guild Hall `<title>` is "graphql" (default); the live app needs Reboot01 login — acceptable to feature as screenshots only?
