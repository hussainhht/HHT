# HHT · The Crimson Architect

Portfolio of **Hussain Ali Hassan — Full-Stack Developer** (Bahrain).
*Always building. Always evolving.*

**Live:** <https://hussainhht.github.io/HHT/>

A static [Astro 6](https://astro.build) site: blueprint-grid design system, GSAP motion with a
full `prefers-reduced-motion` path, lazy Three.js scenes with poster fallbacks, and a
per-project "world" layout. No backend, no runtime APIs, no tracking.

## Develop

Requires Node `>= 22.12` (`.nvmrc`).

```sh
npm install
npm run dev               # http://localhost:4321
npm run check             # astro check + TypeScript (strictest)
npm run test              # Vitest unit tests
npm run build             # static build → dist/
npm run build:subpath     # GitHub Pages build under /HHT
npm run check:links       # broken-link check of dist/ (…:subpath for /HHT)
npm run test:e2e          # Playwright: smoke, nav, a11y (axe), layout, motion, WebGL fallback
npm run test:all          # every gate, both bases
npm run og                # regenerate OG card, apple-touch icon, favicon.ico
```

Run `npx playwright install chromium` once before the e2e suite.

## Layout

```
src/
  styles/      tokens, fonts, base, utilities
  lib/         url (withBase), motion, three, diagram, filters, projects, world
  components/  design-system components (see /styleguide/, unlinked + noindex)
  layouts/     BaseLayout, WorldLayout
  content/     projects + profile collections (Zod-validated)
  worlds/      bespoke per-project worlds
  pages/       routes
tests/e2e/     Playwright specs — routes derive from src/pages + the content collection
scripts/       link checker, subpath build, OG generator, QA screenshots
```

Internal links and assets must go through `withBase()` so the site works at `/` and `/HHT/`.

## Deploy

GitHub Pages, via GitHub Actions. Every push to `master` runs `.github/workflows/deploy-pages.yml`:
type check → unit tests → production build (`/HHT`) → link check → size budget → full Playwright
suite (desktop + mobile) against that build → deploy. Nothing deploys unless every gate passes,
and only `master` can deploy. Pull requests run `.github/workflows/ci.yml` (both bases).

Settings, manual deploys, rollback and custom-domain steps: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Credits

Fonts: Archivo, Instrument Serif and JetBrains Mono (SIL Open Font License), self-hosted via
Fontsource. Code © Hussain Ali Hassan.
