# AGENTS.md — HHT · The Crimson Architect

Static portfolio for **Hussain Ali Hassan — Full-Stack Developer** (brand HHT, identity "The Crimson Architect").

## Read (only what your task needs)
- Before creating or modifying any portfolio project page, read and follow docs/standards/PROJECT_PAGE_STANDARD.md and use PROJECT_PAGE_TEMPLATE.md as the content reference.
- `.project-memory/MISSION.md` — non-negotiables (1 page). **Always read.**
- `.project-memory/ARCHITECTURE.md` — stack, routes, layout, budgets, quality gates.
- `.project-memory/DESIGN_SYSTEM.md` — tokens, type, motion, components, worlds, voice.
- `.project-memory/RESEARCH/projects/<slug>.md` — facts for a specific project. `PROFILE_MASTER.json` for profile facts.
- Don't read `MASTER_PROMPT.md` end-to-end; grep it.

## Rules
- Static only. No backend, DB, auth, serverless, runtime AI APIs, secrets, paid services.
- Facts come from the vault. Never invent experience, dates, awards, metrics, or authorship. Label simulations/ports in the UI. Distinguish personal / team / AI-generated work.
- **No phone number, no private email** anywhere in the site or repo (public email: h.anwdry@gmail.com).
- `private/` and `.project-memory/` must never be imported by `src/` or copied to `public/`.
- Own only the files your task assigns. No new npm dependencies without leader approval.
- Internal links/assets go through `withBase()` (`src/lib/url.ts`).
- Respect `prefers-reduced-motion`; lazy-load Three.js; dispose WebGL resources; provide fallbacks.
- Accessibility: semantic HTML, keyboard operable, visible focus, AA contrast, labelled controls.
- Git: work on your branch/worktree, descriptive commits, never force-push, never commit secrets.

## Commands
```
npm install
npm run dev            # local dev
npm run check          # astro check + types
npm run test           # vitest (unit)
npm run build          # static build -> dist/
npm run build:subpath  # build with BASE_PATH=/HHT (GitHub Pages)
npm run preview
npm run test:e2e       # Playwright (builds + previews); set E2E_PORT=<free port> when agents run in parallel
npm run check:links    # broken-link check of dist/ (check:links:subpath for /HHT)
npm run test:e2e:subpath  # e2e under /HHT (Git Bash rewrites BASE_PATH=/HHT; use this script)
npm run test:all       # every gate, both bases
```

## Handoff (every task)
Write `.project-memory/HANDOFFS/<TASK-ID>.md`: status · files changed · decisions · tests run + results · screenshots/evidence paths · risks · branch/commit. Final chat reply ≤ 15 lines.
