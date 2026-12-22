# Project page refinement

Complete locally on master. No commit or deployment. Preserve the existing unrelated changes, including homepage, catalog, earlier audit and Procurely files.

- Reviewed all 17 published worlds. Refined the 16 other than Procurely, retaining the approved reference. Draft catalog entries have no standalone routes.
- Changed project worlds, WorldLayout, archive navigation, the shared ProjectViewer and Technology components, project Playwright specs, AGENTS.md and the two guides in docs/standards. CLAUDE.md already loads AGENTS.md. No 3D homepage edits.
- Replaced repetitive sheets and inventories with decisions, demos and actual captures. Guidely now uses a preset explorer and metric switcher in place of separate report-oriented React panels. Kept product, team, AI and simulation distinctions. The Tetris sample comes from the solver at build time.
- Reviewed 46 external destinations in the browser. Removed the unavailable Spatial Network sign-in link after two Cloudflare 1033 responses. Its static demo, repository and Showroom remain linked. External services and sign-in flows are outside the static checks.
- Astro check passed, one existing hint in a 3D scratch file. Vitest 470 passed, 2 skipped. Both static builds generated 26 pages and link scans found 0 broken URLs. Project and archive browser suites passed 180 at root and 181 under /HHT with the duplicate mobile base-path check skipped. After polishing HHT.js, net-cat and Tetris, reran affected tests including new regression coverage, 24 passed at root and 25 under /HHT with one skip.
- Browser checks included real playback and fullscreen, image decoding and enlargement, interactive controls, keyboard focus, reduced motion, axe and overflow. Fixed a low-contrast GridDominion reveal and accessible candidate names, and made the net-cat preview scrollable by keyboard. Refreshed the dev server’s stale Guidely data and checked all 17 local routes again.
- Evidence in .project-memory/QA/PROJECT-PAGES/ includes overview-1440.jpg, overview-390.jpg, individual captures and tools.jpg. Local test logs project-4475.log through project-4478.log live in .project-memory/ and are ignored by Git.
