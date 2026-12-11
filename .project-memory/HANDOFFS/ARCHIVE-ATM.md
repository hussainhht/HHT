# ARCHIVE-ATM — ATM Management System world

## Status
Complete. Audited and finished the previous run's WIP
(`t3-a4efadf0-b90352341828e3bb`: `World.astro`, `accounts.ts`, MDX) against the
upstream C source at commit `132f65c78c46fcbdb33982105985e34b615dc301`
(`hussainhht/atm-management-system`, `atm-system/src/**` only — beta design
proposals ignored). Honestly framed as a static browser simulation of a C
console application; no modern-banking claims.

## Files changed (owned only)
- `src/worlds/atm-management-system/World.astro` — rebuilt from WIP: wrapped in
  `ArchiveProjectLayout`, single `<h1>`, evidence chips, service menu, interactive
  simulation (account select, deposit/withdraw, interest estimate, reset),
  "From login to disk" walkthrough (register.c/auth.c/system.c explanations with
  line-links), interest table, honest-limitations section. Scoped CSS,
  `prefers-reduced-motion` block, no-JS fallback (form hidden, static snapshot shown).
- `src/worlds/atm-management-system/accounts.ts` — pure TS logic mirroring
  `system.c`: `getRate` (savings 7%, fixed01 4%, fixed02 5%, fixed03 8%, else 0),
  `isFixedType`, yearly-interest estimate, `applyTransaction` (fixed-blocked →
  non-positive → deposit ceiling 10^15 dollars → insufficient-funds), opening-deposit
  validation, register.c username/password/nextUserId rules. Synthetic demo
  accounts only; no phones, names, countries or credentials.
- `src/worlds/atm-management-system/atm.test.ts` — canonical unit suite (see below).
- `tests/unit/atm-management-system.test.ts` — task-specified path; re-registers the
  canonical suite (vitest.config.ts includes only `src/**` test files, so the
  suite lives beside the code to run under `npm run test`).
- `src/content/projects/atm-management-system.mdx` — `world.hasDemo: true`,
  `demoKind: simulation`, honest `demoLabel`. All other facts unchanged.
- `.project-memory/HANDOFFS/ARCHIVE-ATM.md` — this file.

## Source verification evidence
- `getRate()` system.c:1021-1032 — savings 0.07, fixed01 0.04, fixed02 0.05,
  fixed03 0.08, else 0. `checkAccountDetails()` 1113-1131 prints balance × rate;
  `current` → "N/A (Current Account)" $0.00, unknown rate → "Unknown" $0.00.
- `isFixedType()` 1138-1143; `makeTransaction()` 1145-1347 blocks fixed accounts
  before reading a choice/amount, rejects amount ≤ 0, deposits above
  `1000000000000000` (10^15 dollars — the printed message wrongly says
  $100,000.00; simulation follows the comparison and the page says so),
  withdrawals above balance; rewrites `data/records.txt` wholesale.
- Record format `header.h:11-23` + `saveAccountToFile` system.c:150-164:
  `id userId username accountNumber depositDate country phone balance accountType`,
  whitespace-delimited (hence no spaces in names/countries). Users file
  `id username password` (register.c `appendUser`); IDs = max+1 from 0;
  password 4–20 chars no spaces; login compares both fields (auth.c `checkLogin`),
  password echo disabled via termios. Plain-text passwords flagged on-page.
- Simulation behaviour verified live: $1,250 savings + $10 deposit → $1,260.00,
  7% estimate $88.20; overdraw rejected; fixed02 shows 5% / $150.00 with controls
  disabled; reset restores $1,250.00.

## Tests run + results (this worktree)
- `npm run check` — 0 errors, 0 warnings (264 files).
- `npm run test` — 30 files passed, 470 tests passed, 2 skipped (includes the new
  ATM suite: rates, interest labels/amounts, fixed blocking incl. before-amount
  ordering, deposit ceiling, insufficient funds, opening amount, registration rules).
- `npm run build` — 22 pages built. `npm run check:links` — 22 pages, 1755 URLs, 0 broken.
- Targeted Playwright (Chromium, port 4373, ad-hoc script against `astro preview`
  of the production build): `/work/atm-management-system/` at 320/768/1440px —
  exactly one `<h1>`, zero console/page errors, no horizontal overflow
  (scrollWidth − clientWidth ≤ 0 at all widths); deposit/withdraw/insufficient/
  fixed-blocked/reset interactions all correct; reduced-motion reload clean;
  no-JS context shows the static fallback and hides the form.
  Screenshots: `C:/Users/hanwd/AppData/Local/Temp/opencode/atm-320.png`,
  `atm-768.png`, `atm-1440.png` (temp evidence, not committed).

## Limitations / risks
- Simulation covers inspection, interest and transactions only; account creation,
  update, removal and transfer are documented with source links, not re-implemented
  (stated on-page).
- Amounts are JS numbers in cents; at the 10^15-dollar ceiling a 1-cent delta is
  below double precision (mirrors the C program's own `double` behaviour). The
  unit test asserts the ceiling with a $1,000,000 margin for this reason.
- No dedicated Playwright spec was added under `tests/e2e/` (outside owned files);
  verification used an ad-hoc script against the preview server instead.
- Only owned files committed; no push, no PR, per brief.
