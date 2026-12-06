# Decisions

| # | Date | Decision | Why |
|---|---|---|---|
| D1 | 2026-12-07 | Original CV kept in gitignored `private/`; public CV = redacted copy (no phone, clean metadata) | User: no unauthorised personal data public |
| D2 | 2026-12-07 | Research clones live outside repo: `C:/Users/hanwd/.t3/hht-research-cache/` (partial clones `--filter=blob:none`) | Keep repo clean; avoid test runners picking up foreign tests |
| D3 | 2026-12-07 | Private repos: inventory metadata only; never link source or copy code/assets; flagged for owner decision | Confidentiality |
| D4 | 2026-12-07 | UniPlan deprioritised (archive at most) | User directive |
| D5 | 2026-12-07 | Only the leader commits/pushes during parallel phases; agents write only their owned files | Avoid index-lock races & conflicting writes |
| D6 | 2026-12-07 | Pin **Astro 6.4.x** (not 7.x) + TypeScript ^5.9; Node 22 (`engines >=22.12`) | Astro 7 needs Node ≥22.23.4; local is 22.19.0 and system-wide upgrades are out of scope. @astrojs/check peers TS ^5‖^6 |
| D7 | 2026-12-07 | Skills installed project-scoped: frontend-design, webapp-testing (anthropics/skills), gsap-scrolltrigger (greensock), threejs-fundamentals (CloudAI-X) — leader reviewed: docs only, no fetch/override instructions | R0 recommendation; low context overhead, progressive disclosure |
| D8 | 2026-12-07 | Catalog tiers, attribution rules and resolved profile facts fixed in CATALOG_DECISIONS.md; discrepancies in RESEARCH/discrepancies.md | S1 synthesis |
| D9 | 2026-12-07 | Private repos widing-app/GameRevive excluded by default (owner decision); Bombing Bad omitted (no repo) | Confidentiality, IP risk, no evidence |
| D10 | 2026-12-07 | `Coder1002` treated as the user's older commit identity | LinearLab_ PR #1 (opened by hussainhht) contains 31 Coder1002 commits under same git name |
