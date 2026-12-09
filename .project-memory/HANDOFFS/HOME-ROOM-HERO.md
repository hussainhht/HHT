# HOME-ROOM-HERO — Replace homepage hero orbit with the 3D Room poster · handoff

**Status:** complete (implementation); commit on `t3/homepage-room-hero`. Parent agent owns orphan cleanup, white-strip check and cross-route QA.

**Scope:** `src/pages/index.astro` only — hero markup and hero CSS.

**What changed**

- Removed the hero's `Orrery` + four corner `Crosshair` marks and their now-unused imports. Component/lib files were left in place for the parent to delete.
- Hero's right column (`.hero__media`, `span-7`) is now a single full-bleed link to `withBase('/room/')` wrapping the room poster:
  - `public/previews/room/poster-1280.webp` with a `srcset` adding the existing `poster-1920.webp` (120 KB) for ≥2× displays; `width`/`height` 1280×720, `decoding="async"`, `fetchpriority="high"`, `alt=""` (decorative; the link's visible caption names it).
  - `data-room-entry` kept on the anchor, so `html[data-embed]` still hides the entry point inside the in-room monitor.
  - Caption bar: mono label "The Crimson Room" + visible action "Explore the 3D Room →" (arrow `aria-hidden`).
- Removed the redundant text link CTA "Enter the 3D room"; the three classic hero CTAs (work, GitHub, résumé) are unchanged.
- Type, tagline, name/role block, grid split (5/7 ≈ 42/58), spacing and all other sections untouched. Grid already stacks below 768 px.
- CSS: hairline frame using `--line`/`--line-strong`, surface tint on hover/focus, arrow slides 4 px, label brightens; disabled under `prefers-reduced-motion`; forced-colors border fallback. Image keeps intrinsic 16:9 via `height: auto` (no crop, no fixed aspect box).

**Verification**

- `npm run check` could not run: this worktree has no `node_modules` and no dependency install exists in the checkout tree. No dependencies were added or installed per the brief.
- Not run: build, unit, e2e, link check (parent's QA).
- Manual review: markup/CSS read-through; no remaining `hero__orrery`/Crosshair/Orrery references in `index.astro`; `projects` still used by the work sections.

**Known risk for parent QA**

- `tests/e2e/room.spec.ts:17-18` still expects a link named "Enter the 3D room" on `/` (old text CTA). The new entry point's accessible name is "The Crimson Room Explore the 3D Room"; the test needs updating to the new label.
- In embedded (`html[data-embed]`) views the whole `span-7` media column disappears with the link, leaving the 5-column lead only — intended recursion guard, but worth an eyeball.

**Branch:** `t3/homepage-room-hero` — commit message: `feat(home): replace hero orbit with the 3D Room poster`.
