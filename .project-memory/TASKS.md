# Task Graph (updated 2026-12-07 ~12:40 Bahrain)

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
| W-LM | Lem-in 3D world (colony simulator) + path-search budget | OpenCode DeepSeek (stopped early) → Antigravity Gemini 4 Neon (quota) → **W-LM3 Codex GPT-6.2 Sol (high)** | `agent/W-LM3` | running |
| P1 | Playground assembly (compact islands, click-to-launch) | Antigravity Gemini 4 Hydrogen (quota, WIP 2746cc2) → **P2 Claude Sonnet 5.5 (high)** | `agent/P2` | running |
| Q1 | QA: e2e matrix 360–1920, axe, overflow, Lighthouse | TBD | worktree | after merges |
| V1 | Independent visual + technical review | different provider, fresh context | read-only | after Q1 |
| G1 | Fixes, deploy config verification, FINAL_REPORT, scorecard | leader + agents | — | last |

Merge rule after history scrub (D11): agent branches created from old base `81943a3` (wave 1) are replayed with
`git branch tmp-X agent/X && git rebase --onto master 81943a3 tmp-X` (F0: `--onto master 63a54e5`), then `git merge --no-ff tmp-X`. Never merge the old-history branch directly.
