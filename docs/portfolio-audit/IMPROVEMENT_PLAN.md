# Portfolio Refinement & Anti-Slop Improvement Plan

**Date:** 2026-12-19  
**Guiding Principle:** Preserve *The Crimson Architect* brand, every interactive engineering feature, and every verified project fact. Eliminate generic AI-template visuals, repetitive card walls, badge spam, mechanical italic-serif headings, and AI writing tics.

---

## Priority Order

### P0 — Critical Visual & Structural De-Slopping (Highest Impact)

1. **Differentiate & De-Slop Guidely (`src/worlds/guidely/`)**
   - Remove fake macOS traffic-light dots (`.gd-window-dots`) and the radial hero glow gradient.
   - Replace the 2 hero pill badges with a clean architectural eyebrow (`GU-00 / ENTERPRISE RAG · SOLO PROJECT`).
   - Differentiate Guidely's hero layout from Procurely: clean editorial masthead (brand mark + title + tagline + single-row primary actions) above a full-bleed hairline-framed application capture and hairline 4-column metric bar (`border-radius: 0–2px`).
   - Remove all 11 `<em class="serif">` italic-serif gimmicks from section `<h2>` headings.
   - Remove the 6 generic placeholder SVG icons from the Technology Stack cards.
   - Replace thick `3px` colored left-border callouts with sharp architectural hairline panels (`1px`).
   - Tighten copy across `World.astro` and `data.ts`: remove 22 prose em dashes, replace internal `Current Phase 9 React UI` with `Guidely React UI`, and tone down promotional wording (`Production-grade`, `Disciplined AI systems engineering`) into direct developer prose.

2. **Differentiate & De-Slop Procurely (`src/worlds/procurely/`)**
   - Replace the 6 stacked hero pill badges with a clean architectural eyebrow (`PR-00 / PROCUREMENT ANALYTICS`) and compact mono category list below the summary.
   - Streamline hero CTA row to 3 clean buttons (`GitHub Repository`, `Watch Walkthrough`, `Technical Docs`) so desktop never orphans a 4th button onto row 2 (keeping Evaluation Report prominent in the TitleBlock, Evaluation section, and Links section).
   - Remove all 13 `<em class="serif">` italic-serif gimmicks from `World.astro` and `DemoVideo.astro`.
   - Break up the **36-card repetitive wall**:
     - `#pr-features`: Group all 16 implemented features under 3 domain columns (`Analytics & Planning`, `Conversation & UX`, `Evidence & Governance`) as crisp ruled lists without per-card category pills.
     - `#pr-data-eng`: Convert the 10 Data Engineering boxes into a numbered hairline specification ledger (`01`–`10`).
     - `#pr-ai-eng`: Convert the 10 AI Engineering boxes into a clean 2-column ruled architecture specification grid under a subtle hairline Trust Boundary note (removing thick `3px` left borders).
   - Refine radii from generic SaaS `9px–12px` down to subtle `4px` matching Procurely's real React stylesheet.
   - Rewrite AI-sounding copy across `World.astro` and `data.ts`: eliminate 21 prose em dashes, replace *"accurate, explainable, data-grounded results"*, *"forensic data hygiene"*, and *"Curated screenshots"* with direct, verifiable engineering language.

---

### P1 — High-Impact Editorial & Provenance Restraint

3. **GridDominion (`src/worlds/grid-dominion/World.astro`)**
   - Remove leaked internal jargon `Tier 1 · Flagship` from hero eyebrow → `Rust · BFS Bot`.
   - Add `{ label: 'Tests', value: '92 Rust tests' }` to `TitleBlock` to close the 4×2 grid cleanly.

4. **Devil Patrick (`src/worlds/devil-patrick/World.astro`)**
   - Reduce `<EvidenceChip kind="ai" />` from 12 repetitive stamps down to 4 intentional placements (Hero, Methodology/Who-did-what, Interactive Timeline, Public Release).

5. **Shot Share, ATM Management System & Real-Time Forum**
   - Remove the 3 `<em class="serif">` headings in `src/worlds/shot-share/World.astro` for consistency with all other archive/world pages.
   - Clean up the handful of prose em dashes in `src/worlds/atm-management-system/World.astro` and `src/worlds/real-time-forum/World.astro`.

---

### P2 — Core Page Consistency & Polish

6. **Homepage (`src/pages/index.astro`)**
   - Fix sheet numbering on Contact section (`A-06` → `A-05`, matching `NAV` and `/contact/`).
   - Tighten the Procurely featured card description (remove Rule-of-Three phrasing while preserving subtitle, View Project CTA, and GitHub link).
   - Sharpen the brief About teaser so a 15-second recruiter scan sees core technologies immediately.

7. **About (`src/pages/about.astro`)**
   - Replace the thick `3px` crimson left border on `.about-intro` with a crisp hairline rule.
   - Include Procurely alongside Guidely in the brief engineering summary.
   - Rename section `A-02.3` heading from `Journey` (cliché) to `Timeline` (keeping `id="journey"`).
   - Delete unused dead CSS.

8. **Contact (`src/pages/contact.astro`) & Achievements (`src/pages/achievements.astro`)**
   - Consolidate the two redundant intro paragraphs on `/contact/` into one direct sentence.
   - Add `{ label: 'Location', value: 'Bahrain' }` to `Direct channels` `TitleBlock` to eliminate the empty 4th grid quadrant.
   - Delete dead `.legend` CSS from `/achievements/`.

---

## Verification Gates (Phase 5)

1. `npm run check` — 0 TypeScript/Astro errors.
2. `npm run test` — all Vitest suites passing (including `guidely/data.test.ts` and `procurely/data.test.ts`).
3. `npm run build` + `npm run check:links` (root `/`) AND `npm run build:subpath` + `npm run check:links:subpath` + `node scripts/check-pages-budget.mjs` (`/HHT/`).
4. Playwright E2E across core pages, Guidely, Procurely, GridDominion, Devil Patrick, and a11y/layout/smoke specs on desktop & mobile (both dark and light themes where supported).
5. Capture `docs/portfolio-audit/screenshots/after/*.png` matching every `before/` capture, visually inspect before-vs-after screenshots, run the quantitative AI-slop scanner again to verify measurable reduction, and write `docs/portfolio-audit/FINAL_REPORT.md`.
