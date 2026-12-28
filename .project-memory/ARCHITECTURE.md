# Architecture (leader-owned)

## Stack
- **Astro** (latest stable major; exact versions in RESEARCH/stack-versions.md) — `output: 'static'`, `build.format: 'directory'`, `trailingSlash: 'ignore'`.
- **TypeScript strict** (`astro/tsconfigs/strictest`), `astro check` must pass with 0 errors.
- **Custom CSS design system** (CSS custom properties, Astro-scoped styles). No Tailwind.
- **GSAP + ScrollTrigger** (+ SplitText if licence allows — see stack-versions) — motion only; always via `gsap.matchMedia()` with reduced-motion branch.
- **Three.js (vanilla)** — never in the initial bundle; dynamic `import()` on visibility. No R3F unless a world genuinely needs React state + 3D together.
- **React 19 islands** (`@astrojs/react`) ONLY for complex stateful demos, hydrated `client:visible`. Core chrome (nav, reveals, hero orbit) = vanilla TS (`<script>` / custom elements).
- `@astrojs/mdx` (prose with embedded components), `@astrojs/sitemap`.
- Fonts self-hosted via `@fontsource-variable/*` / `@fontsource/*` (no Google Fonts runtime calls).
- Tests: **Vitest** (pure logic in `src/lib/**`), **Playwright** + `@axe-core/playwright` (e2e, a11y, visual screenshots), Lighthouse CLI for perf evidence.
- Package manager: **npm**. Node 22.

## Static-only constraints
No backend/DB/auth/serverless/runtime AI/secrets. All demos run client-side on bundled synthetic data. Simulations are labelled in UI ("Browser simulation", "Simplified model", "TypeScript port of original Rust algorithm").

## Base path
`astro.config.mjs`: `site = process.env.SITE_URL ?? 'https://hussainhht.github.io'`, `base = process.env.BASE_PATH ?? '/'`. **Every internal URL goes through `withBase()`** from `src/lib/url.ts` (handles slashes). Assets in `public/` referenced via `withBase` too. CI builds both `/` and `/HHT/` and runs link checks on both.

## Routes
| Route | Purpose |
|---|---|
| `/` | Home: a scroll-driven walk through the monogram built as a monument: hero, about, six project rooms, more builds, the 3D room, contact (see "The monument") |
| `/work/` | Full catalog (T1+T2+T3) as six films and two indexes, with filters: technology, category, language, status, solo/team, live demo |
| `/work/[slug]/` | Project world. T1 and T2 use bespoke worlds or the themed template. T3 gets a route when its world exists. |
| `/about/` | A film in the owner's room: an introduction, lately, 21 milestones, university, Reboot01, languages, skills with the projects that use them (see "The film in the room") |
| `/achievements/` | Recognition, competitions, hackathons, leadership, community/volunteering, speaking, certifications (only if evidenced) |
| `/playground/` | Curated interactive lab reusing world demos (no duplicated code) |
| `/contact/` | Direct links (email, GitHub, LinkedIn, CV). No form |
| `/404` | Themed not-found |
| `/cv/Hussain-Ali-Hassan-CV.pdf` | Public-safe CV (static file) |

## Source layout
```
src/
  components/        shared chrome + primitives (SiteHeader, SiteFooter, Monogram, TitleBlock, SectionHeader,
                     Crosshair, Button, Tag, EvidenceBadge, MetricStat, ArchitectureDiagram, DemoFrame,
                     ScreenshotFrame, ProjectCard*, Timeline, SkillMap, Filters ...)
  layouts/           BaseLayout (head/SEO/OG, skip link, header/footer), WorldLayout (adds data-world + world tokens)
  content/           collections (validated by src/content.config.ts):
    projects/<slug>.mdx   frontmatter = structured facts; body = case-study prose
    profile/*.json|yaml   identity, experience, education, achievements, volunteering, skills map, journey
  worlds/<slug>/     bespoke world: World.astro, world.css (tokens scoped to [data-world=slug]), demo code,
                     *.test.ts. One folder = one owner.
  lib/               url.ts, motion/, three/ (lazy scene kit, WebGL detect, dispose), algorithms/ (pure TS
                     ports shared by worlds + playground), data/ (synthetic datasets)
  styles/            tokens.css, base.css, utilities.css, fonts.css
  pages/             thin route files only
public/
  cv/  og/  worlds/<slug>/ (optimised images/models)  favicon.svg  robots.txt
tests/
  e2e/ (Playwright)  unit tests live beside code
scripts/             deterministic checks: link-check, asset-inventory, overflow, lighthouse runner
```

## Content model (Zod, `src/content.config.ts`)
`projects`: slug, name, tier (1|2|3), order, tagline, summary, status (complete|in-development|prototype|archived), year/dates, role, team {solo|team, size}, contribution {personal[], team[], ai[]} each with evidence status, stack[], languages[], categories[], repo?, liveDemo? {url, kind, verifiedAt}, recognition?, metrics[] {label, value, status}, world {theme, hasDemo, demoLabel}, cover?, gallery[], sources[] (evidence refs — not rendered verbatim), draft.
`profile`: see PROFILE_MASTER.json (generated from vault by the content agent).
Adding a project = one `.mdx` file (+ optional `src/worlds/<slug>/`). `pages/work/[slug].astro` resolves bespoke worlds via `src/worlds/index.ts`, with the themed T2 template as fallback for tiers 1 and 2. Archive worlds use `ArchiveProjectLayout.astro` for source links, project facts and the return link to the Archive.

## Performance budgets (per route, gzip)
- Initial JS on `/` ≤ 60 KB (no React; Three.js, the model and the light load after first paint, only when the live scene can run). Fonts ≤ 180 KB total, preload ≤ 2 files.
- Worlds: Three.js chunk loaded lazily after first paint; DPR clamp ≤ 1.75 (≤ 1.25 on mobile); pause render loop when offscreen/tab hidden; dispose geometry/material/texture/renderer on `pagehide`.
- Images: `astro:assets` `<Image>`/`<Picture>` → AVIF/WebP, explicit sizes. LCP image eager + `fetchpriority=high`.
- Lighthouse targets (desktop & mobile, documented conditions): Perf ≥ 90 home/catalog, ≥ 80 3D worlds; A11y ≥ 95; BP ≥ 95; SEO ≥ 95.

## The screening (`/work/`)
- **Page**: `src/pages/work/index.astro` is ordinary HTML: six films (`components/screening/Film.astro`), then two indexes (`Shelf.astro`). `data-layout` on `[data-reel]` is `row`, `column` or `static`.
- **Who gets the wall**: scripts on, motion allowed, no filter active, window at least 480 px high, not framed. Everyone else, and every filtered view, gets the same markup in plain flow.
- **Runtime** (`src/lib/screening/`): `aperture.ts` the arithmetic (pure, tested) · `reel.ts` layout, drawing, playback, toolbar, input · `footage.ts` one video · `shelf.ts` the frame beside an index · `films.ts` and `pictures.ts` words, grounds and start times · `index.ts` wiring and scroll restoration.
- **Per frame only transforms and opacity are written.** Positions snap to device pixels, otherwise a neighbour's picture shows through the seams.
- **Three cuts per film** in `public/films/`: `slit` (4:9, overview and slivers), `wide` (16:9, open), `tall` (4:5, portrait screens). AV1 with an H.264 fallback. A still always comes first; footage is fetched 400 ms after load and never under Save-Data or reduced motion.
- **Decoding is the cost**, not the script: all six play only while the overview rests; from then on one film, two during a change.
- **Adding a featured project** needs three cuts, three stills and an entry in `films.ts`. The build fails without them. An index picture is optional.

## The film in the room (`/about/`)
- **Page**: `src/pages/about.astro` is ordinary HTML, seven `[data-part]`s, each naming the shot it is seen in. Without the live room every part has the same picture as a still (`components/about/RoomStill.astro`), in the same place.
- **Who gets the live room**: as on the homepage (3D switched on, motion allowed, WebGL 2 on a real GPU, no Save-Data, not framed). `html.seated` is set before first paint and removed on any failure. `?scene=on|off` overrides it.
- **No Three.js and no scene.** Six camera positions were path-traced in Blender, one picture per light: day, sun, strips, screens, bedside lamp. The browser adds the lights up in linear light, develops them (AgX) and lays each picture over a light mesh of what that camera saw, so the camera can move. Corners of the mesh beside the edge of a thing sit exactly on that edge (measured with rays in Blender), otherwise every outline would show the steps of the grid. Raw WebGL 2, about 9 KB of script.
- **Runtime** (`src/lib/about/`): `index.ts` page logic · `shots.ts` framing and drift per shot · `camera.ts` view arithmetic (pure) · `director.ts` scroll → shot (pure) · `mesh.ts` decoder · `room.ts` and `glsl.ts` drawing · `monitor.ts` what plays on the monitor · `tint.ts` strip colours · `screens.ts` build time only: picture and film per project, reused from the screening.
- **`shots.json` is generated** together with `public/about/` and `src/assets/about/`. Never edit it.
- **Two ways between shots**: from the room to the desk the camera walks, and both pictures are blended by what each of them really saw. All other shots slide in behind one straight edge that follows the scroll, because no camera saw the space between them.
- **Rebuild**: `3d-source/about/render.sh` (Blender 4.2, needs the private room master) → `pack.py final` → `encode.mjs`. Finished files are skipped: delete one to make it again. `pack.py final shape` rebuilds only the mesh. `grade.py` and `glsl.ts` hold the same sum, `MIX` and `LIGHTS_ON` the same numbers: change them together.
- **Guards**: `mesh.test.ts` proves that no window shape, scroll position or pointer shows past the edge of a picture. `pack.py` keeps the glow behind the words under a ceiling, which is what keeps white text above 4.5:1 in every strip colour.

## The monument (`/`)
- **Page**: `src/pages/index.astro` is ordinary HTML, one `[data-stop]` per stop. `src/styles/home.css` pins it over the scene when `html.walk` is set; otherwise every stop shows a rendered still (`components/monument/Still.astro`).
- **Who gets the live scene**: 3D switched on, motion allowed, WebGL 2 on a real GPU, no Save-Data, not framed in the 3D room. `?scene=on|off` overrides it (tests, support). Any failure drops back to the stills.
- **Runtime** (`src/lib/monument/`): `index.ts` page logic and gating · `journey.ts` scroll ↔ walk position · `path.ts` camera keys (wide and portrait) · `hours.ts` light by position and theme · `scene.ts` renderer · `glsl.ts` shaders · `props.ts` what stands in the rooms · `model.ts` loader · `match.ts` the GridDominion match, played at build time · `arena.ts` the Bombing Bad court, with `arena.json`: one full four-bot match exported from the game's own simulation · `cinema.ts` the PureCut hall: a film strip with one frame of each shot (`strip.json`) and a screen whose video holds the original above the copy.
- **Assets**: `3d-source/monument/` builds the model in Blender (`build.py`), bakes sky, sun bounce and lamps separately (`bake.sh`), packs them (`pack.py`) and renders the stills (`stills.mjs`) into `public/monument/`.
- **Numbers in the building are project facts** (386 slabs, 157 shots on the film strip, 36 arena rocks, 8 planet themes, one tower window per tier-2 project). `build.py` asserts the first three; if a fact changes, change the building. A new tier-1 project needs a room: a group in `kit.py`, `pack.py` and `bake.sh`, a stop in `path.ts` (everything after it moves one section on), a chamber in `FloorPlan.astro` and stills. A new tier-2 project needs a window: add it to `WIN` and `GLASS` in `build.py`, bake `tower` again, pack, and take the stills. `src/lib/monument/assets.test.ts` fails until that is done.
- **Cost controls**: DPR ≤ 1.75 (1.25 on touch) and falling when frames are slow, half rate when nothing moves, no drawing behind the full-bleed room picture or in hidden tabs, everything disposed on `pagehide`.
- **Start-up order matters**: wait for the first paint entry, open one WebGL context (`context.ts`; it is both the capability test and the canvas), then set up, upload textures and compile shaders one per turn. `outputColorSpace` stays linear because the shaders encode sRGB themselves; naming sRGB compiles every program twice.
- **Known gap**: Lighthouse mobile performance is 73–87, under the 90 target for `/`. The rest is first layout and the 3.6 s sunrise. See `HANDOFFS/HOME-MONUMENT.md`.

## The 3D switch
- **One choice for the whole site**, for slower devices: `components/SceneToggle.astro` in the header and, with words, in the phone menu. State in `src/lib/scenes.ts`, saved as `hht-3d=off` in localStorage.
- `<html data-scenes>` is set before first paint in `BaseLayout`: `on`, `off`, or `none` (no WebGL 2, reduced motion, Save-Data, framed: nothing to choose, so the switch is hidden). It is the only gate; `/` and `/about/` read it, `mountLazyScene` checks it. `?scene=on|off` still overrides it for one page.
- **Off downloads nothing of the scenes.** The pages show the stills they already had. Switching works in place, both ways, and keeps the reader's stop or milestone.
- A scene that fails sets `off` without saving it, so the switch tells the truth and can try again. A software renderer sets `none`.
- `/room/` is not affected: it loads only when "Enter 3D Experience" is pressed.
- **A new scene** must stay unloaded while `scenes() !== 'on'` (or go through `mountLazyScene`) and listen with `onScenes()`.

## Resilience
- `prefers-reduced-motion`: no scroll-scrubbed motion, no auto-rotation, instant reveals; 3D shows a still frame.
- WebGL unavailable → static poster image/SVG + note; no console errors.
- JS disabled → all content readable, links work; demos show a static explanation.
- Cross-document View Transitions via CSS `@view-transition { navigation: auto; }` (progressive; no client router).

## Quality gates (each agent before handoff)
`npm run check` (astro check + tsc) · `npm run test` (vitest) · `npm run build` · relevant `npm run test:e2e -- <spec>` · zero console errors on owned routes · screenshots at 390 & 1440 of owned routes into `.project-memory/QA/<task-id>/`.

## Git / agents
Implementation agents work in **isolated worktrees** on branches `agent/<task-id>`, commit there; leader reviews + merges into `master`. No new dependencies without leader approval (foundation installs the full set). Never force-push.
