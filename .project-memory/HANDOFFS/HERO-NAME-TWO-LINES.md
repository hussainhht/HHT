# HERO-NAME-TWO-LINES

**Status:** done · branch master

## Changes
- `src/pages/index.astro`: hero h1 is now two lines, "Hussain Ali" / "H. Hameed" (aria-label "Hussain Ali H. Hameed"). Font size uses container query units (`cqi`) on `.hero__lead` with `white-space: nowrap`, so both lines fit at every width (checked 320–2000px, no overflow).
- `src/pages/contact.astro`: removed the "Always building. Always evolving." line above the big closing (`.contact-page__closing` markup + CSS). The large footer slogan is unchanged.
- `tests/e2e/room.spec.ts`, `room-walk.spec.ts`: h1 accessible-name expectation updated to "Hussain Ali H. Hameed".

## Decisions
- Name change applied to the home hero only (owner request). `SITE.name`, page titles, JSON-LD, footer "H. A. Hassan", CV filename still say Hassan; follow-up needed if the name should change sitewide.

## Tests
- `npm run check`: 0 errors. e2e core/smoke/room: all pass (a few timeouts under parallel load pass on rerun with 1 worker).

## Risks
- Name mismatch between hero h1 and `<title>`/metadata until the rest of the site is updated.
