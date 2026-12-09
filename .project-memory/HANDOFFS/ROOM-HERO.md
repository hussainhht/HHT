# ROOM-HERO — The Crimson Room landing

**Status:** complete (implementation verified; two room e2e expectations now stale, reported to lead).

## Files changed
- `src/pages/room.astro` — full-viewport poster hero, exact overlay copy, removed below-fold `PortfolioSections`.
- `src/components/room/RoomDialogs.astro` — object content moved into inert `<template>` blocks (notebook, bookshelf, posters, laptop, contact); resume link still uses `withBase(SITE.cvPath)`.
- `src/components/room/room.css` — borderless 100dvh gradient overlay, intro CTA styling, removed dead `.room-content` rules.
- `src/lib/room/runtime.ts` — panel content now cloned from templates; `resume` downloads directly from `withBase(SITE.cvPath)`.
- `src/components/room/PortfolioSections.astro` — deleted (unused after moving content into templates).

## Decisions
- Poster uses `srcset` (1280w/1920w) with `sizes="100vw"`; poster covers `100dvh` edge to edge.
- Overlay text is exactly: “The Crimson Room”, “Explore my workspace.”, “Enter 3D Experience →”, “Back to Classic Portfolio ↗” (arrow glyphs are aria-hidden icons from `Button`).
- No-JS message and framed new-tab link remain, but are hidden unless JS is off / the page is framed. The classic CTA is a real anchor and works without JS.
- 3D still lazy-loads only on CTA click; state machine, keyboard, mobile, loading, settings, and monitor behaviors untouched.
- Object targets/labels/destinations preserved: monitor, laptop, bookshelf, notebook, resume, posters, remote, headphones, contact, neon fallback text.

## Tests / checks
- `npm run check` — 0 errors, 0 warnings, 0 hints.
- `npm run build` — success (21 pages).
- Targeted Playwright smoke (desktop 1440×900, mobile 390×844): page height == viewport height, poster fills viewport, overlay copy exact, no console/page errors; entered 3D, Education dialog renders “University of Bahrain”, Contact dialog links resolve to `mailto:`, LinkedIn, and `/cv/Hussain-Ali-Hassan-CV.pdf`.
- Evidence: `C:\Users\hanwd\AppData\Local\Temp\opencode\room-desktop.png`, `room-mobile.png`.

## Risks / follow-up for lead
- `tests/e2e/room.spec.ts` expectations are now stale, not edited per brief:
  - “View Classic Portfolio” → “Back to Classic Portfolio”.
  - JS-off test expecting visible “University of Bahrain” / “Download résumé (PDF)” / portfolio sections: below-fold content is intentionally removed; only the classic-portfolio CTA remains visible without JS.
- `tests/e2e/room-walk.spec.ts` line 74 also expects “View Classic Portfolio”.

## Branch
`t3/crimson-room-landing` — commit `HEAD` (this change).
