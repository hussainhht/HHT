# Build Protocol — implementation agents (read once, follow strictly)

## Setup
- You are in an isolated git worktree of the HHT repo created from `master`. Create and work on branch `agent/<TASK-ID>` from your current HEAD. Run `npm ci` first (Node 22; Astro 6.4.8 pinned — do not upgrade anything).
- Read: `AGENTS.md`, `.project-memory/MISSION.md`, `.project-memory/DESIGN_SYSTEM.md`, `.project-memory/ARCHITECTURE.md`, your section of `.project-memory/WORLDS.md` (worlds) and the content entry `src/content/projects/<slug>.mdx` + `.project-memory/RESEARCH/projects/<slug>.md` for facts. Optional skills in `.claude/skills/` (frontend-design, gsap-scrolltrigger, threejs-fundamentals, webapp-testing).
- Study the foundation before writing: `src/components/*` (TitleBlock, SectionHeader, EvidenceChip, MetricStat, ArchitectureDiagram, DemoFrame, ScreenshotFrame, SceneFrame, ProjectPlate …), `src/layouts/WorldLayout.astro`, `src/components/world/ProjectWorldTemplate.astro` (reference structure for a world page), `src/lib/three/*` (lazy mount, WebGL detect, DPR clamp, dispose), `src/lib/motion/*`, `src/lib/url.ts` (`withBase`), `src/styles/tokens.css`. Reuse them; match their code style.

## Ownership
- A world owns ONLY: `src/worlds/<slug>/**` (World.astro default export receives `{ project, next, position }` — discovered automatically), `src/lib/algorithms/<name>/**` only if your brief says so, `src/lib/data/<slug>/**`, `public/worlds/<slug>/**`, `tests/e2e/worlds/<slug>.spec.ts`, `.project-memory/HANDOFFS/<TASK-ID>.md`, `.project-memory/QA/<TASK-ID>/**`.
- Never edit shared components, layouts, styles, content (`src/content/**`), other worlds, package.json/lockfile, configs. Need a shared change? Make a local variant inside your world folder and note it in the handoff for the leader.
- Images: import from `src/assets/projects/<slug>/` via `astro:assets` (`<Image>`/`<Picture>`); see `src/assets/projects/manifest.json` for alt/caption/source.

## Engineering rules
- Static only; facts from the content entry; label simulations/ports/sample data in the UI (DemoFrame chips).
- Interactive islands: vanilla TS custom elements / `<script>` modules by default; React (`client:visible`) only for complex state. Three.js only via `src/lib/three` lazy mount; dispose on `pagehide`; WebGL fallback; DPR clamp; pause offscreen.
- Every interaction keyboard-operable with visible focus; accessible names; `aria-live` for changing readouts; reduced-motion path (no autoplay/scrub; instant state); no-JS fallback text.
- Mobile first: 360–1920 px, no horizontal page overflow (wide canvases scroll inside their own frame or rescale).
- Performance: world JS chunk ≤ 120 KB gzip excluding three.js; no layout shift from late-loading demos (reserve aspect-ratio).
- TypeScript strict (astro/tsconfigs/strictest), no `any`. Pure logic gets Vitest tests next to it.

## Quality gates (must pass before handoff)
`npm run check` (0 errors) · `npm run test` · `npm run build` · `npm run build:subpath` · `node scripts/check-links.mjs` (if present) · your e2e spec `E2E_PORT=<free port, e.g. 4400-4499> npx playwright test tests/e2e/worlds/<slug>.spec.ts` **plus the shared route checks** `E2E_PORT=<port> npx playwright test tests/e2e/a11y.spec.ts tests/e2e/layout.spec.ts -g "<slug>"` (axe: zero serious/critical; no overflow at 360–1920 — common axe failures: `aria-label` on a role-less `div` → add `role="group"`/`"img"`; a button's `aria-label` must contain its visible text) (loads page, no console errors, demo interaction works by keyboard, reduced-motion OK, 390 px no overflow).
Screenshots: `node scripts/screenshots.mjs .project-memory/QA/<TASK-ID> http://localhost:4321/ work/<slug>/` against `npm run preview`. **Only open/view the `*-fold.png` viewport captures (≤1440×900)** — never view full-page captures (very tall images can crash your session). LOOK at them, compare against DESIGN_SYSTEM + WORLDS brief, and iterate until it is genuinely premium: strong hierarchy, generous spacing, precise alignment, restrained motion, project-authentic palette.

## Git & handoff
Commit logically on `agent/<TASK-ID>` (descriptive messages; end each with `Co-Authored-By: <your model name> <noreply@anthropic.com>` only if you are a Claude model, otherwise no trailer). Never push, never force. Handoff `.project-memory/HANDOFFS/<TASK-ID>.md`: status · files · decisions · tests run + results (counts) · screenshot paths · shared-component change requests · risks · last commit SHA. Final chat reply ≤ 12 lines.
