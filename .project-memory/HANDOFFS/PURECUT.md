# PURECUT

Status: **built and tested on `feature/purecut`, approved by the owner for publication.** PureCut takes Procurely's place in the main list. Procurely keeps its page and is now under More builds and Other projects.

## What was added

| Where | What |
|---|---|
| Homepage | A room of its own in the 3D monument: an open-air cinema. A film strip with one frame of each of the 157 shots PureCut found in Tears of Steel runs round the hall. The screen shows The Kiss (1896) before and after, and the pointer moves the line. Four new stills, a chamber in the floor plan, a ninth window in the tower for Procurely |
| `/work/` | A film in three cuts, recorded in PureCut's own Review Studio |
| `/work/purecut/` | A page built like a small Studio: a reel you can play, a line between original and copy, a timeline from the same run, edits that play when pressed. Then the film table, the false alarm, the steps, tools, screens and measurements |

## Files

- Content: `src/content/projects/{purecut,procurely}.mdx`, `src/pages/index.astro`, `src/lib/projects.ts`, `src/lib/screening/{films,pictures}.ts`, `src/lib/about/tint.ts`, `src/components/monument/FloorPlan.astro`
- Page: `src/worlds/purecut/`, `src/assets/projects/purecut/`, `public/worlds/purecut/`
- Films: `public/films/purecut-*`, `src/assets/films/purecut-*`, `src/assets/index/procurely.jpg`
- 3D: `3d-source/monument/{build.py,film.py,stills.mjs,README.md}`, `src/lib/monument/{cinema,scene,glsl,model,path,props}.ts`, `strip.json`, `public/monument/`
- Tests: `src/worlds/purecut/page.test.ts`, `src/lib/monument/assets.test.ts`, `tests/e2e/worlds/{purecut,procurely}.spec.ts`, `tests/e2e/pages/{home,work}.spec.ts`

## Decisions

- **No Game of Thrones.** The owner's screenshot shows it, but we may not publish it. A new reel uses Tears of Steel and Sintel (© Blender Foundation, CC BY 3.0) and The Kiss (public domain). It is silent and credited on the page, the homepage plate and `/work/`.
- **All footage is PureCut's real output**, made with its own `--blur-style pixelate`. The reason is a defect found on the way, below.
- The false alarm in the reel is kept as a story: it shows why the Studio exists.
- One stacked video holds both versions, so they cannot drift apart. It is fetched only when asked for.
- The Studio film was captured frame by frame by moving its clock, then played at full speed. The pointer is drawn in.
- The About page still names Procurely; only the main list was asked for.

## Found in PureCut, not changed there

The default blur can show green bars over a large hidden area. Cause, proof and a one-line fix: `RESEARCH/projects/purecut.md`.

## For the owner

- How much of PureCut's code did an AI write? The page says nothing about it, because the repo does not show it.

## Checks (2026-12-28)

| Check | Result |
|---|---|
| `npm run check` | 0 errors, 0 warnings |
| `npm run test` | 609 passed, 2 skipped |
| Build and links, `/` and `/HHT` | 28 pages, 2985 links, 0 broken on both |
| Playwright on `/`, every spec, run in groups | All passed in the end, see below |
| Playwright on `/HHT`: base-path, smoke, purecut, home | 93 passed, 3 skipped |
| Live homepage scene, desktop dark and light, phone | No console errors, no failed requests |
| Lighthouse, `/`, `/work/`, `/work/purecut/` | Mobile performance 88, 89, 91; desktop 99, 99, 100; the other three categories 100 |

- Five tests held the old catalog (29 projects, The Other Me first after the films). They now expect 30 and Procurely: `core.spec.ts` (3), `work.spec.ts` (1), `bombing-bad.spec.ts` (1).
- Three image and focus checks on pages this task did not touch failed once while several groups ran together (Spatial Network twice, Reboot Guild Hall once). Each passed when run alone, two or three times over.

Evidence: `.project-memory/QA/PURECUT/`.

## Risks

- The page film is 8.1 MB (AV1) or 11.7 MB (H.264). It loads only when asked for.
- PureCut's own `verify` passed on the first two copies of the reel. The last one, with the false alarm rejected, was not put through it.
- Not tested on a real phone, only an emulated one.

## Branch

`feature/purecut` from `c7e446a`. The release commit is `Add PureCut to the portfolio and homepage cinema`. The same commit goes to `master` by fast-forward to trigger GitHub Pages. The workflow runs type, unit, link, size, and browser checks before deployment.
