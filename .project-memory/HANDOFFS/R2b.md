# Handoff — R2b: GitHub deep dives (Spatial Network + "Bombing Bad")

- **Status:** Complete. No commits made. No other repo files edited.
- **Files written (repo):**
  - `.project-memory/RESEARCH/projects/spatial-network.md` (167 lines, 14 sections, `architectureGraph` and `planetThemes` JSON blocks)
  - `.project-memory/RESEARCH/projects/bombing-bad.md` (11 lines — NOT FOUND)
  - `.project-memory/RESEARCH/projects/reboot-fighter.md` (110 lines — deep dive of `make-your-game`, per leader's fallback instruction)
  - `.project-memory/HANDOFFS/R2b.md` (this file)
- **Files written (cache, outside repo):** `C:/Users/hanwd/.t3/hht-research-cache/`
  - `assets/spatial-network/` — extended: 8 `theme-<planet>.jpg` (Playwright captures of the public demo's Settings page with each planet stored), `planet-themes.json`, `pr-timeline.json`; manifest.json corrected (Earth/Saturn GLB licences) and extended. Total ≈13 MB.
  - `assets/reboot-fighter/` — new, 4.2 MB, manifest.json with licence notes. `assets/bombing-bad/NOTE.txt` marks the old folder as misfiled REBOOT captures.
  - `r2b/` — `merges.json` (58 Gitea merge commits with branch authors), `prs-merged.json` (GitHub PRs), `prTimeline.json`, `areas.json` (file-touch counts per area per author), GLB metadata helpers. Scripts in `tools/r2b-*.py|cjs`.

## Key findings

**Spatial Network**
- Live demo: `https://hussainhht.github.io/Spacial-Network/` = static backend-free **demo** (DEMO badge, fictional users); `https://social.l3acler.com/` = **full app** (Go backend, real sign-in, Cloudflare). Recommend the Pages demo for the portfolio.
- VERIFIED: 4-person team (+ `l3acler` deploy account); ~4-week work window (W35–W38); Hussain = 291/545 commits (both identities, 213 non-merge), merged 53 of 58 Gitea PRs; 62 merged PRs total (58 Gitea + 4 GitHub). README's "70+ PRs" is the highest PR number (#77), not the merged count (CONFLICT). He authored (branch-dominant proxy) 23, not 50.
- VERIFIED: groups, invitations, join requests, events end-to-end (migrations `d9cbcca`, `groups/*.go` 117/125 file-touches, `features/groups` 333/357, `transactions.go` 188/188 blame lines); transactional membership with `WHERE status='pending'` guard; space layer and eight planet themes (Earth, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Sun) with 9 CSS tokens each; shared with Bader Alafoo in `PlanetBackground`/`AppearanceSettings`.
- Leadership artefacts by him: TODO split (Aug 28), master timeline, Git workflow deck, branching strategy. "Ran meetings" stays USER-REPORTED.
- **AI involvement is substantial and must be disclosed:** four-agent "Universe Home v1" package (`agents/`, commit `b5cbc24`, later deleted), AI handoff/audit docs in `docs/ai-handoff|project-review|runtime-review`. No co-author trailers.
- UNVERIFIED: "shortlisted for Project of the Month" (not in repo; keep as shortlisted, never winner).
- Licence risks: all nine GLBs carry CC-BY-4.0 attribution requirements (authors recorded in the md); **Venus and Uranus models have no recoverable author or licence**. Repo has no licence.

**Bombing Bad**
- NOT FOUND anywhere (hussainhht, l3acler, teammates; repos, commits, PRs, code). `make-your-game` is **REBOOT**, a DOM 2D fighting game (formerly "DOM Kombat"), no multiplayer. Real dev history lives in `l3acler/make-your-game` (87 commits, Oct 2025–Feb 2026): author name `hussainali7` 69 (GitHub accounts `Coder1002` 67 + `hussainhht` 2), Bader Alafoo 16, Hoor Darwish 2 (docs).
- **Attribution flag:** the 4-commit import in `hussainhht/make-your-game` and 67 commits upstream are attributed by GitHub to account `Coder1002`, whose commit email matches neither of his known emails. Probably his, UNVERIFIED — owner must confirm.
- **Content flag:** the game's Story stage 1 villain is "HITLER BOT" with a Nazi-styled portrait and an "Adolf Hitler.mp3" sound (README sanitises it as "robotic enforcer"). Excluded from staging; recommend not featuring it and telling the owner.
- 60 fps UNVERIFIED (no measurement); sprite/portrait/audio sources unrecorded (some portraits look AI-generated).

## Decisions
- Counted all three of his Spatial-Network git identities as him (per leader); did not name any email.
- Used merge-commit analysis for the Gitea-era PRs (GitHub only holds #1–#4); PR "authorship" is a dominant-branch-committer proxy and is labelled as such.
- Used file-touch counts rather than line numstat (partial clone made numstat fetch blobs one by one and was stopped).
- Did not copy the private-looking local paths (a teammate's directory) from Spatial-Network docs.

## Checks run
- `git shortlog`, `git log --merges/--numstat-free name-only`, `git blame` on seven key files, `gh pr list`, `gh api` contributors, `gh repo list/search` (repos, commits, PRs, code), HTTP status of five URLs, Playwright (8 theme captures; Mars capture visually inspected, accent recolour confirmed), GLB header JSON read for 9 models, regex extraction of `modelsRegistry.ts` into `planet-themes.json`. No builds or test runs (Go/Node app not built on this host). Email grep on all written md files: none found.

## Evidence locations
`repos/Spacial-Network`, `repos/make-your-game`, `repos/make-your-game-l3acler`, `r2b/*.json`, `assets/spatial-network/manifest.json`, `assets/reboot-fighter/manifest.json`.

## Open questions / risks
1. Is `Coder1002` the owner's other GitHub account? 2. Does a real "Bombing Bad" project exist? 3. Who are `ahmedhasan1`/Bader Alafoo on GitHub (only needed if linking)? 4. Is `l3acler` a fifth person or a teammate's alias? 5. Remove or keep the Hitler-themed assets (owner decision; portfolio must not show them). 6. Portfolio reuse of CC-BY GLBs needs visible attribution; Venus/Uranus must be replaced. 7. Shortlist claim needs an owner-supplied source.
