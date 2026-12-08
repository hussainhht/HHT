# HOME-CLEANUP — Simplify homepage project content · handoff

**Requested by the owner** (thread "Simplify Homepage Project Content", 2026-12-07 14:27 Bahrain). Implemented by Codex GPT-6.2 Sol in the main checkout; its second run failed (provider error) after the work was staged but before commit. The leader verified and committed it.

**Brief (owner):** remove the hero tech sentence; remove metric blocks and low-value badges from home cards; cards = name, screenshot, 2–3 sentence description, role, compact tech, case-study and live-demo links; keep identity, palette, orbit, navigation and motion; keep evidence in case studies, not on home. "Show the work, not every detail about the work."

**Files:** `src/pages/index.astro` (hero, Selected Work, More builds, short About, Contact), new `src/components/HomeProjectCard.astro`, `src/components/SiteFooter.astro` (+ `compact` mode used on home), `src/layouts/BaseLayout.astro` (`compactFooter` prop), `src/components/Orrery.astro` (plain-language hint and caption), `src/assets/projects/guidely/pipeline-explorer.webp` (portfolio-owned capture of the Guidely simulation; registered in ASSET_REGISTRY), `tests/e2e/pages/core.spec.ts` (asserts 4 cards with images, case-study links, 2 live demos, 8 more builds, no metric/badge text, AI-built disclosure kept for Devil Patrick).

**Facts checked by leader:** card copy matches the project MDX/research (Spatial Network team lead + AI-assisted disclosure; Devil Patrick built entirely by AI agents from his specification; GridDominion territory scoring; Guidely in development at Reboot01, shown as a simulation); About line matches EDUCATION.md (UoB B.Sc. CS; Reboot01).

**Gates (leader, 2026-12-08):** `astro check` 0/0/0 · vitest 404 passed / 2 skipped · Playwright home/orrery/smoke/nav/motion/webgl + a11y/layout for `/`: 84 passed, 10 skipped, 0 failed.

**Evidence:** `.project-memory/QA/HOME-CLEANUP/{hero,home}-{390,1440}.png`.

**Open (for V1 review):** the mobile orbit frame still has some empty space around a small ellipse.
