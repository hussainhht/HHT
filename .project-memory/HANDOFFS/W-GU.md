# W-GU — Guidely and LinearLab worlds (taken over as W-GU2)

**Status:** complete. Branch `agent/W-GU2` (fast-forwarded from `agent/W-GU` at `53033f8`). Not pushed.
**Code commits:** `e9c902f` (Guidely), `dee5430` (LinearLab, last code SHA). This file and the QA evidence are committed on top.

## Inherited vs changed

**Inherited from `53033f8`** (passed check, 254 tests and build, but never rendered or tested in a browser):
the Guidely page, Pipeline Explorer (rail, presets, modes, slider, PCA map, ranked table, answer, viewer),
`guidely-ui` helpers and tests, and untested LinearLab helpers. No LinearLab world. The structure and
engine wiring were sound and are kept.

**Defects found and fixed**
- Paper theme never applied: the page rendered dark ink on the obsidian shell (see change request 1).
- 183 px horizontal overflow at 390 px (viewer `<select>` sizing its grid track).
- Index built on the main thread (idle callback). Now in a module Web Worker with a main-thread fallback and latest-request-wins.
- Dataset aside rendered an empty paragraph (`built[1]` does not exist).
- Without JavaScript the explorer stayed on "Building…"; now hidden and replaced by the fallback.
- `aria-label`s replaced visible button text (WCAG 2.5.3); cite buttons used `aria-pressed` for hover/focus; double live regions.
- Chunk selection survived a rebuild and pointed at different text; viewer did not scroll to cited sentences.
- Also: compact preset chips, pinned SIMULATION banner, reserved skeleton height, legible map labels on phones.
- LinearLab helpers: `ticks()` looped without bound for large solutions; "add column" turned `b` into a variable;
  `x₁ = 0 + x₂` wording; plot used x/y while the matrix used x₁/x₂.

**New:** LinearLab world (`World.astro`, `Lab.astro`, `<ll-lab>` in `lab.ts`, `render.ts`, CSS, tests); both e2e specs.

## Decisions
- LinearLab is a vanilla custom element. `render.ts` produces the HTML both at build time and in the browser, so the lab is server-rendered and readable without JavaScript. Visitor input is escaped or written with `textContent`.
- Play is disabled under reduced motion; stepping stays available.
- While a cell is invalid the last valid trace stays visible, dimmed and labelled "Paused". Unfinished text (`3/`, `-`) is reported on blur.
- The explorer hydrates with `client:visible={{ rootMargin: '900px' }}`.
- The hero chip for team status reads "Team size: unverified".
- LinearLab imports `splitSections` from `src/lib/data/guidely-ui/sections.ts` and the architecture graph is copied from `RESEARCH/projects/linearlab.md` §3.

## Gates (final code)
| Gate | Result |
|---|---|
| `npm run check` | 0 errors, 0 warnings, 0 hints (124 files) |
| `npm run test` | 12 files; 277 passed, 2 skipped |
| `npm run build` | 20 pages |
| `npm run build:subpath` | 20 pages |
| World e2e, `/` | 30 passed (desktop + mobile) |
| World e2e, `BASE_PATH=/HHT/` | 30 passed |
| `scripts/check-links.mjs` | not run: the script does not exist (`npm run check:links` would fail) |

E2E covers: no console errors, preset → cited answer, refusal, keyboard operation, invalid input, reduced motion,
390 px overflow, axe serious/critical, no-JS. Lighthouse was not run.

JS on the wire (gzip): Guidely 166 KB, of which about 116 KB is the world (React 65, explorer 34, worker 17) and 49 KB the shared motion chunk.
LinearLab 61 KB, of which the lab is 10 KB.

## Evidence
`.project-memory/QA/W-GU/` (viewport captures only, 390 and 1440): `work_{guidely,linearlab}-*-fold.png`,
`guidely-{cited,refusal}-*`, `linearlab-{stepping,plot,infinite,invalid}-*`. Scripts: `shoot.mjs`, `states.mjs`,
`states-linearlab.mjs`, `overflow.mjs` (all default to port 4377).

## Change requests for the leader (shared code, not edited)
1. **Likely affects every themed world.** `worldCss()` emits `[data-world="x"]{--w-*}`, which ties with `:root` in
   `tokens.css` and loses on source order, so the theme is ignored. Emit `:root[data-world="x"]` or `html[data-world="x"]`.
   Both worlds here work around it in their `world.css`. Other worlds and the T2 template were not checked.
2. Add `scripts/check-links.mjs` or drop the `check:links` script.
3. `playwright.config.ts` reuses whatever listens on 4321. Parallel worktrees can silently test each other's build;
   set `E2E_PORT` per worktree. In Git Bash, set `BASE_PATH` from PowerShell instead (MSYS rewrites `/HHT/`).

## Risks
- The skeleton's reserved heights are measured values. A large change to the explorer layout needs them re-measured.
- The banner is pinned while the explorer is on screen and takes about 65 px on phones.
- The ranked table scrolls sideways inside its frame on phones.
- The RAG engine's limits stand (see AG2): lexical matching, low PCA variance, fictional corpus.
- `npm ci` reports 3 audit findings (1 low, 1 moderate, 1 critical) in the existing lockfile; not investigated.
- Playground reuse: the lab needs `world.css` tokens (`--ll-*`) as well as `lab.css`.
