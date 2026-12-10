# WORK-REFINE: plain, image-led Projects page

**Status:** implemented and verified locally. Committed on `feature/crimson-room` as `7166d5e`; not pushed.

## Files
- `src/pages/work/index.astro`: rewritten.
  - The page now has an h1 "Projects", the filter toolbar, then three sections: Featured Projects (2 columns), Other Projects (4/2/1-column image grid) and Archive (rows).
  - The page title is now "Projects", with a new meta description.
  - Guidely has no cover yet, so the page uses the same simulation capture as the home page.
- `src/components/ProjectCard.astro` (new): image, name with year, tagline, stack line, credit line, and Live demo / Source links. Phones get a thumbnail-row variant.
- `src/components/ProjectRow.astro`:
  - Removed: index numbers, tier and status labels, the hover preview thumbnail and the gradient hover.
  - Added: the credit line, the stack at every width, and the Live demo link (ascii-art-web's demo was previously hidden).
- `src/lib/projects.ts`: new `creditParts()` returns "Solo" or "Team of N" / "Led a team of N", then "AI-assisted" / "AI-generated", then "In development".
- `src/pages/styleguide.astro`: the ProjectRow usage drops the removed `index` prop.
- `tests/e2e/room.spec.ts`: now expects the "Projects" h1.

## Decisions
- Removed:
  - the A-01 kicker, lede, hero statistics, T1/T2/T3 markers and "N worlds" counts;
  - card codes (SN-01…), domain labels, crosshairs, outcome callouts, evidence chips, "Complete" status and "Enter world";
  - the archive's explanatory note, replaced with "Coursework, hackathons and early experiments."
- AI involvement is stated truthfully in one muted credit line per project. It is never a badge.
- Archive stays a separate section: its entries link straight to GitHub repositories rather than case studies, and its rows are deliberately smaller.

## Tests (local)
- `astro check`: 0 errors.
- vitest: 454 passed, 2 skipped.
- `check:links`: 1,610 URLs, 0 broken.
- e2e core, nav, motion and smoke: passed.
- `room.spec`: 16 passed, 2 skipped when run serially. It times out under parallel load; this is pre-existing and caused by WebGL.

## Evidence
- Screenshots: `.project-memory/QA/WORK-REFINE/before-*` and `after-*`.
- First project's distance from the top of the page:

  | Viewport | Before | After |
  |---|---|---|
  | Desktop | 609 px | 360 px |
  | Tablet | 474 px | 291 px |
  | Mobile | 563 px | 280 px |

- Page height: 7,160 → 5,434 px on desktop, 9,116 → 7,850 px on mobile.

## Sub-agents
- PROJ-AUDIT (Gemini 4 Neon, read-only design audit): its findings are applied.
- PROJ-VERIFY (OpenCode Muse Ember, read-only QA): passed all 10 checks.
  - Covered: wording, headings, item counts, images, overflow, links, filters, keyboard, and truthfulness of the credit lines.
  - axe found 0 violations of any impact on desktop and mobile.
  - Follow-up commit, applying its design notes:
    - The placeholder tile is now plain.
    - Phone thumbnails use a fixed 4:3 frame.
    - Phone cards show the stack.
    - The archive "Live demo" link has a "·" separator.
  - Notes I didn't act on:
    - Dropping "Solo": rejected, because personal vs team authorship must stay explicit.
    - Reshooting the login-screen covers: out of scope; existing images are preserved.
    - Making everything sentence case: rejected, because mono uppercase is part of the identity.
