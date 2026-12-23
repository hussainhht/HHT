# WORK-SCREENING

Status: **built and tested on `feature/work-screening`, not pushed.** Replaces the typographic wall, which the owner rejected and which stays on `feature/work-wall` (`f17ab5f`).

`/work/` shows the five featured projects as footage in five openings on one wall. Scrolling opens them in turn. The other 23 projects are an index: the picture of the entry you are on appears beside the list. No 3D. The homepage is untouched.

## Files

- Page: `src/pages/work/index.astro`, `src/styles/work.css`, `src/components/screening/`
- Runtime: `src/lib/screening/` (unit tests in `aperture.test.ts`)
- Footage and pictures: `public/films/`, `src/assets/films/`, `src/assets/index/`
- `src/components/Filters.astro`: tells the page when a filter changes, and hides WebKit's own clear button
- Tests: `tests/e2e/pages/work.spec.ts`
- Docs: `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `ASSET_REGISTRY.md`, `DECISIONS.md` (D16)
- `ProjectCard.astro` is no longer used by this page; the styleguide still shows it

## Decisions

- One markup, three layouts: openings side by side, stacked on portrait screens, or plain flow. Plain flow serves no JavaScript, reduced motion, low windows, frames and every filtered view, so results read as a list.
- Text never sits on footage. The ground under it takes the film's own tint, by night and by day.
- The toolbar leaves as the first film opens and returns when you scroll up or focus it.
- An entry without a picture is lit only when pointed at, so scrolling never leaves the frame empty. ATM Management System, ITCS214 Project, LocalBeat and AI Gaming have none.

## How the films were made

Everything is the real project. Takes were captured with a slowed page clock and played back at full speed, then framed with a virtual camera in Python.

| Film | Source | Said on the page |
| --- | --- | --- |
| Spatial Network | Live demo: settings (Mars, Jupiter, Sun), then the feed | People and posts are fictional |
| Devil Patrick | The game run locally, stepped frame by frame, free camera, interface hidden | Same |
| GridDominion | One full simulated match (48 by 27, seed 2) from our browser port, my bot against the port's greedy player | Simulated match, bot plays blue |
| Guidely | Live demo | Answers are recorded, search is simulated |
| Procurely | The project's own interface run locally; the API replies were filled with the results the project recorded for this question | Scripted demo, recorded figures |

Encoding: 30 fps, no sound. AV1 `libaom` crf 38 (Devil Patrick 42 to 44), H.264 crf 25 to 28.

## Where the index pictures come from

- Own live demos: LinearLab, Lem-in 3D, Null Pointer, ascii-art-web
- Screenshots already in the owner's public repositories: Real-Time Forum, Reboot Guild Hall, shot_share, FilsPay, Wain Garagna, The Other Me (Past and Future, half and half), the diagram of Database Management Systems 05
- Local runs: Family Tree, AI Muraqaba, AI Founder, Finding Exoplanets, net-cat (a real three-person session with demo names, set as a terminal), Tetris Optimizer (browser port)
- Existing portfolio assets: HHT.js, Learn GSAP
- **Not used on purpose:** the Wain Garagna home screen, because it shows a shop's phone number

## Found and fixed while reviewing

| Problem | Fix |
| --- | --- |
| Phone bands looped through empty moments ("Preparing answer") | Each tall film loops its best seconds while it is one band among five |
| On very wide or low windows two cuts showed on top of each other | The dissolve starts from the real width of an opening |
| Thin lines of picture in the seams | Positions snap to device pixels |
| Dropped frames as the first film opened: six films decoding at once | The other four hold still from the first scrolled pixel |
| The page moved by the toolbar's height when the script started (CLS 0.04) | The space is reserved in CSS |
| Back could land one film too far: Chrome restores scroll by an element, and that element sat inside the sticky wall | The page restores its own position (`index.ts`) and stops as soon as someone scrolls |
| The names under the pictures ignored clicks | They open their film |

## Speed

Production build, headless Chromium with software video decoding, so a browser with a hardware decoder should do better. Raw numbers in `QA/WORK-SCREENING/`.

| Measure | Result |
| --- | --- |
| Lighthouse desktop | Performance 99, accessibility, best practices and SEO 100, no layout shift |
| Lighthouse mobile, three readings while finishing | Performance 91, 89, 90 (the last is the final build, target 90). The rest 100 every time |
| Scrolling all five films in 7 s, median frame | 16.7 ms on desktop, also with a CPU four times slower; 33 ms on a phone screen with that slower CPU |
| Page script | about 5 ms per frame |
| Films fetched on arrival | about 1 MB on desktop, 2.4 MB on a phone (AV1); none under Save-Data or reduced motion |

## Tests

| Check | Result |
| --- | --- |
| `npm run check` | 0 errors, 0 warnings, 1 unrelated hint |
| `npm run test` | 519 passed, 2 skipped |
| Both builds and link checks | 26 pages, 2,340 URLs, 0 broken at `/` and `/HHT` |
| Full browser suite at `/` | 516 passed, 50 skipped, 0 failed (5 browsers at once) |
| Browser tests at `/HHT` (`base-path`, `smoke`, `work`, `archive`) | 100 passed, 4 skipped |

`tests/e2e/nav.spec.ts` now follows the first link with the keyboard: a click on a closed film opens the film first, by design. Looked at by eye in Chromium at 320 to 2560 px, and in Firefox and WebKit.

## Risks and open points

- Not tried on a real phone or in real Safari.
- The films add 28 MB to the repository. H.264 is most of it and only serves browsers without AV1.
- **Not mine, found on the way:** `src/lib/projects.ts` imports the world registry, so `/`, `/about/` and `/work/` load 17 project stylesheets (247 KB before compression) they do not use. Reading only the folder names would remove them. It changes what the homepage loads, so it needs the owner's word.
- **Not mine:** the site header is wider than a 320 px screen on every page except the homepage.

## Evidence

`.project-memory/QA/WORK-SCREENING/`: wide in both themes, phone, the entrance, the fallbacks, `lighthouse.md`, `frames.txt`.
