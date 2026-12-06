# Decisions

| # | Date | Decision | Why |
|---|---|---|---|
| D1 | 2026-12-07 | Original CV kept in gitignored `private/`; public CV = redacted copy (no phone, clean metadata) | User: no unauthorised personal data public |
| D2 | 2026-12-07 | Research clones live outside repo: `C:/Users/hanwd/.t3/hht-research-cache/` (partial clones `--filter=blob:none`) | Keep repo clean; avoid test runners picking up foreign tests |
| D3 | 2026-12-07 | Private repos: inventory metadata only; never link source or copy code/assets; flagged for owner decision | Confidentiality |
| D4 | 2026-12-07 | UniPlan deprioritised (archive at most) | User directive |
| D5 | 2026-12-07 | Only the leader commits/pushes during parallel phases; agents write only their owned files | Avoid index-lock races & conflicting writes |
