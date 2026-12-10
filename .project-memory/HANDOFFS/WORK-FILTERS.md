# WORK-FILTERS: compact filtering for /work/

**Status:** implemented and verified locally. Committed on `feature/crimson-room`; not pushed.

## Files changed
- `src/components/Filters.astro`: rewritten. Adds a sticky toolbar holding the search field, the Filters toggle with its count badge, and a live result count. The filter panel opens as a popover on desktop and tablet and as a modal bottom sheet on phones. Below the toolbar are removable tokens with a Clear all button, plus an empty state with a Reset button.
- `src/lib/filters.ts`: adds `normalizeText`, `searchTokens`, `matchesSearch`, `toQueryWithSearch`/`parseSearch` (the `q` URL parameter) and `facetCounts` (contextual counts for each option).
- `src/lib/filters.test.ts`: tests for search and `facetCounts`.
- `src/lib/projects.ts`: `facetAttrs` now also emits `data-search` (name, tagline, year, stack, categories, languages).
- `src/pages/work/index.astro`: shortens the lede to one line and sets spacing and `scroll-margin-top` on the catalog. Cards are unchanged.
- `tests/e2e/pages/core.spec.ts`: three new filter tests replace the old one.

## Decisions
- Filter options are generated from `FILTER_SPEC` and the project data. No options or counts are hardcoded.
- Logic is OR within a dimension and AND across dimensions and search. State is kept in the URL with `replaceState`.
- Counts are contextual. An option with zero matches is disabled and dimmed, unless it is checked or has focus.
- The panel is a native `<dialog>`:
  - On desktop it opens with `show()` as a non-modal popover, closing on Escape, an outside pointer press, or focus leaving it.
  - On phones it opens with `showModal()` as a bottom sheet with "Show N projects".
- Option lists longer than 8 entries scroll. Lists longer than 16 entries get a find field (Technology only).
- The no-JS fallback is unchanged: filters stay hidden and the full list renders.
- Fixes from the independent review (WF-REVIEW, Gemini 4 Neon, read-only):
  - The toggle icon no longer collapses when the badge appears.
  - Short groups no longer stretch on tablet (`align-content: start`).
  - The search field has a resting hairline.
  - Opening the panel with a pointer focuses the dialog itself, with no stray red ring. Opening it with the keyboard still lands on the first field.
  - On desktop and tablet the footer is a quiet "Done"; "Show N projects" is kept only for the phone sheet.
  - The panel's "Clear all" is renamed "Clear filters" because it keeps the search.
  - The duplicate search token is removed, since the sticky field already shows the query.
  - The fade mask is replaced by a hairline and a visible scrollbar, and long groups show a total in their legend.
  - In the phone sheet, scrolling now carries on past the end of a long list. The reserved scrollbar gutter that showed as a strip beside the sheet is gone.
  - Reset is flush with the empty-state text.
  - After each change, the tokens and empty state are scrolled back under the stuck toolbar (`settle()`, instant scroll).
- Review suggestions rejected:
  - Removing "No demo" would drop a capability.
  - Deduplicating Technology and Language would change project data.
  - 44 px tokens would be bulky; the 30 px tokens already meet the WCAG 2.2 AA target size.

## Tests (local)
- vitest: 29 files, 454 passed, 2 skipped.
- Playwright (core, nav and motion specs, reusing the preview on port 4393): 56 passed, 16 skipped. This includes a new assertion that keyboard open moves focus into the panel. Re-run after the review fixes.
- axe (wcag2a/aa, wcag21aa; serious and critical), with the panel open and filters active, on desktop and mobile: 0 violations. It ran from a temporary spec that was then removed.
- `astro check`: 0 errors, 0 warnings, 0 hints.
- `check:links`: 21 pages, 1,527 URLs, 0 broken.
- First project's distance from the top of the page:

  | Viewport | Before | After |
  |---|---|---|
  | Desktop | 1024 px | 609 px |
  | Tablet | 1204 px | 474 px |
  | Mobile | 1584 px | 563 px |

## Evidence
`.project-memory/QA/WORK-FILTERS/`:
- `before-{desktop,tablet,mobile}.png`
- `after-{desktop,tablet,mobile}{,-open,-selected,-active}.png`
- `after-desktop-{scrolled,empty,sticky}.png`

## Risks / limitations
- Open and close animations use `@starting-style`, so they are progressive enhancement. Older browsers snap open with no animation.
- Search matches substrings of every token. It does not search project descriptions or case-study bodies.
- The `:has()` scroll lock on the mobile sheet needs a modern browser. Without it, the page behind the sheet can scroll.

## Post-fix verification
- **Contrast fix (`c07bcb9`):** an axe re-run with the panel open caught 3.37:1 contrast on the legend totals. They now use `--muted`, and a permanent e2e axe test runs with the panel open.
- **WF-VERIFY (OpenCode, Muse Ember 1.1 Free, read-only):** 10 of 10 checks passed at all three viewports, with no console errors. The scripts and screenshots are in the gitignored `3d-source/renders/scratch/`.
- **Rejected suggestion:** WF-VERIFY's one P2 was to snap the long-list height to whole rows. I kept the half-visible last row on purpose: once the fade mask was removed, it is the cue that the list scrolls.
