# Resource Usage & Model Routing

Measurements: T3 does not expose per-agent token counts to the leader; entries below are **assignments + outcomes**, not measured tokens, unless stated.

## Routing policy (updated 2026-12-07 after user added OpenCode)
| Work type | Primary | Fallback |
|---|---|---|
| Architecture, creative direction, synthesis decisions, final acceptance | Leader (Claude Opus 5.5, Claude Pro) | — |
| Pure-logic ports with tests, routine components, asset optimisation, link/inventory scripts | OpenCode free models (after probe passes) | Antigravity Gemini 4 / Sonnet |
| Complex/creative implementation (3D worlds, homepage, design-critical UI) | Antigravity Claude Opus 5.5 / Gemini 4 Neon (separate quota) | Claude Pro Opus/Sonnet, Codex |
| Research / repo analysis | Claude Sonnet 5.5, Codex | Antigravity Gemini |
| Independent review | a different provider than the implementer | — |
Privacy: unverified providers (OpenCode) receive only public-repo-derived material; never the original CV, `private/`, or credentials.

## Constraints observed
- Antigravity **third-party (Claude) quota exhausted** at ~02:22 (reset ≈ 07:10). Gemini models on Antigravity still available.
- Codex GPT-6.2 Sol: two research runs ended with API 400 near the end (cause unknown; possibly large image input) — retrying on code-only work.

- **Codex intermittently returns API 400 Bad Request at task start** (2026-12-07 ~11:20); retry once, then switch provider.
- **Antigravity Claude models unavailable for ~159 h** (from 2026-12-07 ~10:50). Use Antigravity only for Gemini models from now on.

## Ledger
| Agent | Provider / model | Outcome |
|---|---|---|
| R0 | Antigravity Gemini 4 Neon (medium) | done — good quality |
| R1 | Claude Sonnet 5.5 (high) | done — 46 repos, 11 live demos verified, excellent attribution caveats |
| R6 | Antigravity Gemini 4 Hydrogen (high) | done — 3 deep dives, ran original Go/node tests; good quality → eligible |
| C1 | Claude Sonnet 5.5 (high) | output complete, run cut by Claude Pro 5-h limit before handoff; leader validated (check 0 errors, 239 tests, 20 pages) and merged |
| A1 | OpenCode Big Pickle | done — 36 images / 2.86 MB from 14 MB, manifest with alt text; leader spot-checked visuals |
| R2, R3 | Codex GPT-6.2 Sol (high) | both failed with API 400 Bad Request near the end (9 of 11 files written, good quality) |
| R2b | Claude Sonnet 5.5 (high) | done — flagship spatial-network.md (291/545 commits, 53/58 PRs merged), REBOOT content risk found |
| R4 | Claude Sonnet 5.5 (medium) | done — LinkedIn blocked (HTTP 999) |
| R5 | Claude Sonnet 5.5 (medium) | done — verified |
| F0 | Claude Opus 5.5 (high), worktree | done after one Claude Pro 5-h limit stop (resumed); e2e 94 pass/22 skip, /HHT 29 pass; leader fixed link checker same-host bug + CI triggers |
| OC1 | OpenCode DeepSeek V4.1 Flash Free (high) | **probe passed** — 46/46 tests (leader re-ran), goldens generated from the real Go binary; slow case gated behind SLOW=1 by leader → eligible |
| OC2 | OpenCode Big Pickle | **probe passed** — 21/21 tests (leader re-ran), strict tsc clean, parity comments with original file:line; good code quality → eligible for routine + moderate logic tasks |
| AG1 | Antigravity Claude Opus 5.5 (high) | **quota exhausted** (Antigravity third-party quota; resets ~4h50m from 02:22) after writing full module — 87/89 tests, 2 timeouts → AG1b |
| AG1b | Codex GPT-6.2 Sol (high) | done — 94/94 (leader re-ran); 2,000-case before/after parity; 20×15 match 271→95 ms; no API errors on code-only work |
| AG2 | Antigravity Gemini 4 Neon (high) | done — 13/13 tests (leader re-ran), recall@4 0.95, 20-doc original corpus |
| C1b | Claude Sonnet 5.5 (medium), worktree | done — 30 files polished, no numbers added, key frontmatter unchanged (leader scripted diff check), build OK; merged d67b6f7 |
| H1 | Antigravity Gemini 4 Neon (high), worktree | done — strong; orrery 2.74 KB gz, 26 e2e (agent); 3 merge conflicts with F0 resolved by leader |
| W-SN | Codex GPT-6.2 Sol (high), worktree | done — excellent; 61.2 KB gz route JS excl. three; 8/8 e2e, axe clean (agent); leader reviewed folds |
| W-GD | Antigravity Gemini 4 Hydrogen (high), worktree | done — both worlds, 8/8 e2e (agent), leader re-ran check/test/build; Match Lab 8.7 KB gz, visualiser 5.6 KB gz |
| W-GU | Antigravity Claude Sonnet 5.5 (high), worktree | **failed: Antigravity third-party (Claude) weekly quota exhausted (resets in ~159 h)** after ~4.5k uncommitted lines; leader committed WIP 53033f8 and handed over to W-GU2 |
| W-GU2 | Claude Sonnet 5.5 (high), worktree | done — excellent: fixed inherited dark-on-dark + 183 px overflow, moved index to a Web Worker, built LinearLab; 30/30 e2e per world; found the world-theme specificity bug |
| W-DP | Codex GPT-6.2 Sol (high), worktree | done — strong; 10/10 e2e (agent); surfaced flaky RAG timing test (leader fixed) |
| W-T2a | OpenCode Big Pickle, worktree | **ended without a result** but both worlds were substantially built; leader removed scratch files, committed (05da473), merged master, fixed RT axe (label/contrast), a wrong figure (handler 57/85 → 57/142 lines) and the Personal chip on a team project; 28/28 e2e; merged 5f52906. Big Pickle: good UI, does not finish (no commit/handoff) |
| OC3 | OpenCode DeepSeek V4.1 Flash Free, worktree | done — excellent: goldens from real Go 1.24.2 binary, exact output parity on 8 maps, 48 tests (first launch rejected: OpenCode accepts only option `variant`) |
| W-T2b1 | Antigravity Gemini 4 Hydrogen (high), worktree | done — good; 8/8 e2e (agent) |
| W-NP | Codex GPT-6.2 Sol (high), worktree | **failed twice at start (API 400 Bad Request)**, no work produced → reassigned to W-NP2. Codex 400s now 4 total (R2, R3, W-NP×2); W-SN/W-DP/AG1b succeeded. Treat Codex as intermittent. |
| W-NP2 | Antigravity Gemini 4 Carbon (high), worktree | **Antigravity Gemini individual quota reached** (resets ~3h40m) right after finishing the world, before commit/handoff. Leader committed (dbe0c8f), ran gates (check 0/0, 12 unit, 9/9 e2e), reviewed folds, merged 1e33b4e. Gemini Carbon: strong UI |
| W-LM | OpenCode DeepSeek V4.1 Flash Free, worktree | **stopped without a result** after budget + helpers (no world); leader committed WIP ecfd338 → W-LM2. DeepSeek: excellent for pure logic (OC1, OC3), not yet for UI |
| W-LM2 | Antigravity Gemini 4 Neon (high), worktree | **Antigravity Gemini individual quota reached** mid-task (budget/helpers only, no world); leader committed 5b86725 → W-LM3 |
| P1 | Antigravity Gemini 4 Hydrogen (high), worktree | **Antigravity Gemini individual quota reached** mid-task (Match Lab extracted to Lab.astro, Motion Lab helpers); leader committed 2746cc2 → P2 |
| W-LM3 | Codex GPT-6.2 Sol (high), worktree | done — excellent: one API 400 mid-task (leader checkpointed cc69df4, resumed same thread); world + spec + handoff; leader verified facts and merged a00abed |
| HOME-CLEANUP | Codex GPT-6.2 Sol (owner's own thread) | work complete but run failed before commit; leader verified (check 0/0/0, 404 unit, 84 e2e) and committed f900f7c |
| P2 | Claude Sonnet 5.5 (high), worktree | **Claude 5-hour limit** after ~26 min of work (uncommitted); leader checkpointed 41ec579 and resumed the same thread on 2026-12-08 |
| V1a | Antigravity Gemini 4 Neon (high), worktree | running — independent visual/UX review (report only) |
| V1b | Codex GPT-6.2 Sol (high), worktree | running — independent technical review: test:all, Lighthouse, privacy, facts (report only) |
