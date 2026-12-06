# Task Graph

| ID | Task | Agent / model | Isolation | Depends | Status |
|---|---|---|---|---|---|
| R0 | Skills, stack versions, design inspiration | Gemini 4 Neon (medium) | shared (vault only) | — | **done** |
| R1 | GitHub breadth inventory, tiers, live-demo verification | Claude Sonnet 5.5 (high) | shared (vault only) | — | running |
| R2 | Flagship deep dives: Spatial Network, Devil Patrick, GridDominion, The Other Me, Guidely | Codex GPT-6.2 Sol (high) | shared (vault only) | — | **failed** (API 400) after 4/5 files; spatial-network → R2b |
| R3 | Tier-2 deep dives: Bombing Bad, LinearLab, Guild Hall, RTF, Tetris, GSAP | Codex GPT-6.2 Sol (high) | shared (vault only) | — | **failed** (API 400) after 5/6 files; bombing-bad → R2b |
| R2b | Spatial Network + Bombing Bad deep dives (retry) | Claude Sonnet 5.5 (high) | shared (vault only) | — | running |
| R4 | LinkedIn + public footprint | Claude Sonnet 5.5 (medium) | shared (vault only) | — | **done** (LinkedIn HTTP 999 — gaps logged) |
| R5 | CV extraction + public-safe CV PDF | Claude Sonnet 5.5 (medium) | shared (vault + public/cv) | — | **done** (verified: no phone, clean metadata) |
| OC1 | Tetris optimizer TS port + tests (`src/lib/algorithms/tetris`) | OpenCode DeepSeek V4.1 Flash Free (high) — capability probe | shared | — | running |
| OC2 | Exact fractions + RREF TS port + tests (`src/lib/algorithms/linear`) | OpenCode Big Pickle — capability probe | shared | — | running |
| AG1 | GridDominion filler TS port + simulator + tests (`src/lib/algorithms/filler`) | Antigravity Claude Opus 5.5 (high) | shared | — | running |
| AG2 | Guidely RAG engine + synthetic corpus + tests (`src/lib/algorithms/rag`, `src/lib/data/guidely`) | Antigravity Gemini 4 Neon (high) | shared | — | running |
| F0 | Foundation: scaffold, tokens, chrome, components, layouts, schemas, tests, CI | Claude Opus 5.5 (high) | worktree `agent/F0` | — | running |
| S1 | Synthesis: PROFILE_MASTER, SKILL_PROJECT_MAP, tiers, discrepancies | leader | — | R1–R5 | todo |
| C1 | Content: project MDX + profile data + copy | TBD | worktree | S1, F0 | todo |
| H1 | Homepage (orrery hero, selected work, about, skills, journey, contact) + /work catalog | TBD | worktree | F0, C1 | todo |
| W* | Project worlds (Spatial Network 3D, Devil Patrick, GridDominion, Guidely RAG, The Other Me, T2 set) | TBD | worktrees | F0, S1 | todo |
| P1 | Playground | TBD | worktree | W* | todo |
| Q1 | QA: e2e matrix, axe, overflow, Lighthouse | TBD | worktree | H1, W* | todo |
| V1 | Independent visual + technical review | different model, fresh context | read-only | Q1 | todo |
| G1 | Fixes, deployment verification, FINAL_REPORT | leader + agents | — | V1 | todo |
