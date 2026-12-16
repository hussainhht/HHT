# THEME-SWITCH: light theme and iris reveal

**Status:** implemented and verified locally on `t3/theme-switch-reveal-animation`. Not pushed, merged or deployed.

## Context
The task assumed an existing light theme, controller and toggles. None existed in any branch, worktree or on the live site (dark-only), so they were added first, in their own commit. The animation is a second commit.

## Files
- `src/styles/tokens.css`: light values for the existing tokens; new `--ink-rgb`, `--c-on-crimson`, `--c-scroll-hover`.
- `src/lib/theme.ts`: shared controller (state, `hht-theme` in localStorage, reveal, tab and bfcache sync).
- `src/components/ThemeToggle.astro`: sun/moon button, used in the header bar and the mobile menu sheet.
- `src/layouts/BaseLayout.astro`: inline script applies the saved theme before first paint.
- `src/styles/base.css`: view-transition rules, active only during a theme switch.
- Hard-coded dark colours moved to tokens: Button, Filters, SiteFooter, SkipLink, SiteHeader, 404, home.
- `tests/e2e/theme.spec.ts`.

## Decisions
- Dark stays the default; the OS preference is not followed, so first-time visitors see the site as before.
- Project worlds and `/room/` keep their own palettes; on worlds only header, menu and footer change.
- Toggling mid-reveal reverses the running iris. Framed pages (room monitor) swap instantly.
- Chromium sends pointer events to `<html>` during a view transition; the controller routes them back to the toggle.

## Tests
- `npm run test:all`: check 0 errors; 493 unit passed; links 0 broken on both bases; subpath e2e 57 passed; root e2e 385 passed, 1 failed.
- The failure was `room.spec.ts:242` (3D room not ready within 40 s under parallel load, seen before). `room.spec` alone, one worker: 9/9 on desktop.
- Theme spec also run on Firefox (all pass) and WebKit (all pass except mouse focus: Safari does not focus buttons on click).
- Screencast of both directions and reversals at 1440 and 390: brightness changes monotonically, no flash frames.

## Limits
- The reference reel's video is behind a login; the motion is an original design, not a match.
- Not tested on physical phones.

## Evidence
`.project-memory/QA/THEME-SWITCH/reveal-desktop.png`
