# Task Graph (updated 2026-12-08 ~20:10 Bahrain)

| ID | Task | Agent / model | Isolation | Status |
|---|---|---|---|---|
| R0–R6, OC1, OC2, AG1/AG1b, AG2, A1, S1 | Research, catalog, algorithm engines, assets, synthesis | see RESOURCE_USAGE ledger | — | **done** |
| C1 | Content: 27 project MDX + profile JSON + copy decks | Claude Sonnet 5.5 | worktree | **done** (validated by leader: check 0 errors, build OK) |
| F0 | Foundation (scaffold, tokens, components, layouts, schemas, scripts, e2e, CI, deploy) | Claude Opus 5.5 | `agent/F0` | **done**, merged 2c8faed (CI limited to PR/manual by leader) |
| H1 | Home (production orrery) + /work catalog + about/achievements/contact/404/playground shell | Antigravity Gemini 4 Neon (high) | `agent/H1` | **done**, merged 881b459 (leader resolved 3 conflicts with F0, fixed copy) |
| W-SN | Spatial Network world (procedural Three.js planets, switcher, membership machine, PR chart) | Codex GPT-6.2 Sol (high) | `agent/W-SN` | **done**, merged ab6b85b |
| W-GD | GridDominion (Match Lab) + Tetris Optimizer (backtracking visualiser) worlds | Antigravity Gemini 4 Hydrogen (high) | `agent/W-GD` | **done**, merged b4c3fc5 (leader: folds reviewed; check 0/0, 249 tests, 20 pages) |
| W-GU | Guidely (RAG Pipeline Explorer) + LinearLab (RREF Lab) worlds | Antigravity Claude Sonnet 5.5 → **W-GU2 Claude Sonnet 5.5** (quota) | `agent/W-GU2` | **done**, merged ffbe2bf |
| C1b | Editorial voice polish of all content (remove audit-speak, keep facts) | Claude Sonnet 5.5 (medium) | `agent/C1b` | **done**, merged d67b6f7 |
| W-DP | Devil Patrick research world + data from repo CSVs | Codex GPT-6.2 Sol (high) | `agent/W-DP` | **done**, merged 1e50300 |
| W-T2a | Reboot Guild Hall + Real-Time Forum worlds | OpenCode Big Pickle (ended without result; leader finished) | `agent/W-T2a` | **done**, merged 5f52906 |
| W-T2b1 | The Other Me (time seam) + HHT.js (Framework Lab running his real source) worlds | Antigravity Gemini 4 Hydrogen (high) | `agent/W-T2b1` | **done**, merged a0cad8b; leader fixed OM diagram a11y + HHT.js overflow in ac36a65 |
| W-NP | Null Pointer world (request lifecycle stepper, category themes) | Codex (API 400 ×2) → Antigravity Gemini 4 Carbon (quota after finishing; leader verified) | `agent/W-NP2` | **done**, merged 1e33b4e |
| OC3 | Lem-in TS port | OpenCode DeepSeek V4.1 Flash Free | `agent/OC3` | **done**, merged 2380da6 (exact Go output parity, 8 maps) |
| W-LM | Lem-in 3D world (colony simulator) + path-search budget | OpenCode DeepSeek (stopped early) → Antigravity Gemini 4 Neon (quota) → **W-LM3 Codex GPT-6.2 Sol (high)** (one API 400, resumed) | `agent/W-LM3` | **done**, merged a00abed |
| HOME-CLEANUP | **Owner request (2026-12-07):** simplify homepage — no hero tech sentence, no metric blocks / low-value badges, screenshot-led cards | Codex GPT-6.2 Sol in the owner's thread (failed before commit) → leader verified | `agent/HOME-CLEANUP` | **done**, f900f7c (ff to master) |
| P1 | Playground assembly (compact islands, click-to-launch) | Antigravity Gemini 4 Hydrogen (quota, WIP 2746cc2) → **P2 Claude Sonnet 5.5 (high)** (Claude 5-h limit, WIP 41ec579, resumed 2026-12-08) | `agent/P2` | running |
| Q1 | QA: e2e matrix 360–1920, axe, overflow, Lighthouse | leader | master | **in progress** — full suite 263/263 on master a00abed; Lighthouse runner added (356de30); home mobile 71→93 after cleanup, SN 70→78 (1ba52f4) |
| V1 | Independent review: **V1a visual/UX** (Antigravity Gemini 4 Neon) + **V1b technical** (Codex GPT-6.2 Sol) | fresh context, report-only | `agent/V1a`, `agent/V1b` | running |
| G1 | Fixes, deploy config verification, FINAL_REPORT, scorecard | leader + agents | — | last |

Merge rule after history scrub (D11): agent branches created from old base `81943a3` (wave 1) are replayed with
`git branch tmp-X agent/X && git rebase --onto master 81943a3 tmp-X` (F0: `--onto master 63a54e5`), then `git merge --no-ff tmp-X`. Never merge the old-history branch directly.
