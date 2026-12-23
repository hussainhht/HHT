# Design System — "The Crimson Architect" (leader-owned creative direction)

## Concept
The site is an **architect's drawing set for a body of software**. Each page is a *sheet*; each project is a *building* with its own materials (its world), all drafted by the same hand. Visual vocabulary: hairline blueprint grids, registration crosshairs, dimension lines, sheet numbers, title blocks, orbital ellipses (the "orrery" of the journey). Editorial confidence: huge expanded type, generous negative space, one crimson accent doing the talking.

**Signature motifs (use consistently, never decoratively):**
1. **Title Block** — the stamped table in the corner of architectural drawings. Used as the fact-sheet of every project (PROJECT · ROLE · TEAM · STACK · YEAR · STATUS · SHEET n/N · links). Mono labels, hairline cells.
2. **Sheet numbering** — sections labelled `A-01 / Selected Work`, `A-02 / About`… (mono, titanium). Project worlds use their own prefix (`SN-01`, `GD-01`…).
3. **Draft-in motion** — lines draw before content arrives (SVG stroke-dashoffset), like a pen drafting. Text reveals by masked lines. Never bouncy.
4. **Orrery** — the hero orbit is a real data visualisation of the journey (see Hero) and reappears as the navigation metaphor between worlds ("next orbit").
5. **Crosshair marks** (`+`) at section corners and on hover targets; subtle cursor crosshair on the hero only (desktop, pointer:fine).
6. **Evidence chips** — small mono chips stating provenance: `PERSONAL`, `TEAM · 4`, `TEAM LEAD`, `AI-GENERATED · EXPERIMENT`, `VERIFIED · REPO`, `SIMULATION`. Honesty as a design feature.

## Colour tokens (`src/styles/tokens.css`)
```
--c-obsidian: #0B0B0D;   /* page background */
--c-graphite: #151518;   /* surfaces */
--c-graphite-2: #1C1C21; /* raised / hover */
--c-ink-line: rgb(245 245 245 / 0.08);   /* hairlines, grid */
--c-ink-line-strong: rgb(245 245 245 / 0.16);
--c-crimson: #B91C1C;    /* signature: monogram, large marks, fills, active node */
--c-red: #EF4444;        /* small red text/links/focus (AA on obsidian) */
--c-titanium: #A1A1AA;   /* secondary text, labels */
--c-platinum: #F5F5F5;   /* primary text */
--c-paper: #F2F1EE;      /* rare inverted "paper" sheets (editorial rhythm) */
--c-paper-ink: #0B0B0D;
```
Rules: crimson ≤ ~5% of any viewport's pixels. Body text platinum on obsidian; secondary titanium. Red text only ≥ AA (use `--c-red`, never `--c-crimson`, for text < 24px). No gradients except (a) a single soft crimson radial "heat" behind the hero orrery at ≤ 12% opacity and (b) world-specific atmospheres. No glassmorphism. Glow allowed only on the active orbit node and inside 3D scenes. Dark is the default; the light theme swaps the values of the same tokens (`:root[data-theme='light']` in tokens.css: page #F5F5F5, ink #151518, small red #B91C1C). Text on crimson fills uses `--c-on-crimson`. Project worlds and the 3D room keep their own palettes in both themes. Occasional **paper sheets** (inverted sections) for rhythm: the About quote, the Journey timeline header, case-study "Lessons".

## Typography
- **Display**: *Archivo* variable (axes `wdth` 62–125, `wght` 100–900). Headlines in **expanded** cut (`font-stretch: 112%–125%`, weight 700–800, tracking −0.02 to −0.035em, uppercase for sheet titles / mixed case for long titles). Condensed cut (`font-stretch: 75%`) for dense numerals/metrics.
- **Text**: Archivo at normal width (`wdth` 100), 400/500, line-height 1.6, measure 60–72ch.
- **Editorial accent**: *Instrument Serif* Italic — single words only (e.g. "Always *building*. Always *evolving*.", "The Crimson *Architect*"). Max one accent phrase per viewport.
- **Technical**: *JetBrains Mono* (400/500) — labels, sheet numbers, title-block cells, code, metrics units. Uppercase + `letter-spacing: .08em` at ≤ 12px.
- Fluid scale (clamp): `--fs-mono: .75rem` · `--fs-sm: .875rem` · `--fs-base: clamp(1rem,.95rem+.25vw,1.125rem)` · `--fs-lg: clamp(1.125rem,1rem+.5vw,1.375rem)` · `--fs-xl: clamp(1.5rem,1.2rem+1.2vw,2.25rem)` · `--fs-2xl: clamp(2rem,1.4rem+2.6vw,3.75rem)` · `--fs-3xl: clamp(2.75rem,1.6rem+5vw,6.5rem)` · `--fs-display: clamp(3.25rem,1rem+9vw,11rem)`.
Licences: all OFL — record in ASSET_REGISTRY.md.

## Layout
- 12-col grid, `--max: 1440px`, gutter `clamp(16px, 4vw, 56px)`, column gap `clamp(12px, 2vw, 24px)`. Mobile: 4-col, 16px side gutter, never horizontal scroll.
- Vertical rhythm: section padding `clamp(80px, 12vw, 200px)`. Spacing scale 4/8/12/16/24/32/48/64/96/128/192.
- Background: obsidian + very faint blueprint grid (CSS `background-image`, 1px lines every 8rem at ~3% alpha) fading out with a mask; crosshairs at section corners.
- Asymmetric editorial compositions — avoid uniform card grids. Selected Work alternates: full-bleed feature → split 7/5 → offset 5/7 → compact typographic list for the rest.
- Radii: `--r-0: 0` (default — architectural, sharp), `--r-1: 2px` for chips/inputs, `--r-pill` only for filter toggles.

## Motion
- Easings: `--ease-out: cubic-bezier(.16,1,.3,1)` (expo-out, default), `--ease-io: cubic-bezier(.65,0,.35,1)`, `--ease-draft: cubic-bezier(.4,0,.2,1)`.
- Durations: `--t-ui: 160ms` · `--t-sm: 320ms` · `--t-md: 640ms` · `--t-lg: 1100ms`.
- Patterns: draft-in lines (stroke), masked line reveal for headings (≤ 3 per page), fade+translateY(16px) for body blocks, scrubbed parallax only for imagery in worlds, counters for metrics (once).
- Each section gets at most ONE signature motion. Only infinite loop allowed: the hero orrery's slow rotation (pauses offscreen, stops under reduced motion) and 3D world scenes (pause offscreen).
- Page transitions: CSS cross-document View Transitions — 280ms fade + 8px rise; the header persists (`view-transition-name: site-header`).
- Theme switch (`src/lib/theme.ts`): a 720ms iris opens from the control used, edged in crimson; toggling mid-reveal runs it backwards. Instant under reduced motion, in frames, and without View Transitions.
- Hover: underline draws left→right in red (links); crosshair snaps to cards; buttons fill crimson from left.
- Reduced motion: everything instant/fade-only; demos still interactive.

## Components (contracts)
Button (primary = crimson fill/platinum text, square; secondary = hairline outline; link = text + `→` that slides 4px) · Tag (mono, hairline) · EvidenceChip · SectionHeader (sheet no. + title + optional kicker + hairline rule with dimension ticks) · TitleBlock (responsive table, collapses to 2-col on mobile) · MetricStat (big condensed numeral + mono label + evidence chip) · ArchitectureDiagram (SVG from `architectureGraph` JSON; layers as horizontal bands; nodes hairline boxes; edges orthogonal; keyboard-focusable nodes with descriptions; draft-in animation) · DemoFrame (label bar: title · `INTERACTIVE` · `SIMULATION`/`PORT` chip · reset button; reduced-motion/no-JS fallback slot) · ScreenshotFrame (hairline frame + mono caption with source) · ProjectCard{Feature, Split, Row} · Timeline · SkillMap · Filters (chips; URL query sync; `aria-pressed`) · Crosshair · Monogram.

## HHT monogram
Original geometric mark built like a **facade**: three vertical pillars (H-stem, shared H/T stem, H-stem) under a single **lintel** (the T's crossbar), with the two H crossbars as floor slabs at different heights (asymmetric — reads as H·H and as a structure). Lintel in crimson, pillars in platinum. Optional thin orbit ellipse passing behind with one node. Must work at 16px (favicon: drop the orbit), 32px, and as a large hero/footer watermark. Deliver `src/components/Monogram.astro` (inline SVG, `currentColor` + `--c-crimson`), `public/favicon.svg`, `public/apple-touch-icon.png` (180), `public/og/default.png` (1200×630).

## Projects — the screening
Six openings in one wall, each with real footage of a featured project. Scrolling opens one at a time while the others close to slivers; the rest of the work is an index whose picture appears beside the entry you are on.
- **The picture is the page.** Text never sits on footage. It stands on the ground below, tinted per film (`night` and `day` in `films.ts`).
- **Openings move, pictures do not squash.** The narrow cut grows into the wide one; the open film keeps 16:9.
- **One entrance**: six lines of light widen into six films, once, only when arriving at the top.
- **Type**: Archivo wide bold for names, sentence case, no labels above headings, no numbering.
- **Index**: the entry being read is in full colour, the others muted but AA. An entry without a picture lights only when pointed at. On small screens each entry carries its own picture, small in the Archive.
- **Simulated, scripted and recorded footage says so** beside the film.

## About — a film in one room
The camera sits in Hussain's real room, and the things in it make the introduction: the desk the projects, the tablet the university, the sticker on the PS5 the training, the headset stand the name, the shelf the skills.
- **The subject is the evidence.** A shot is there because something in it says the sentence beside it. No shot for decoration.
- **Theme = day or night in the same room.** Light: sun through the window. Dark: the LED strips. Switching moves the light, not the page.
- **The strips take their colour from the monitor.** Each project has one tint (`tint.ts`), all equally bright, so words on the wall stay readable. "Change the light" is the visitor's remote.
- **Words stand on bare wall or on the page's ground, never over things.** They come up only once they are clear of the desk.
- **The monitor shows only real footage**, the same as on the Projects page and with the same labels. A milestone without a picture gets its date.
- **One entrance**: the strips, or the sun, come on. **One ending**: the strips go out and the bedside lamp comes on.

## Home — the monument
The identity taken literally: the HHT monogram is a crimson plaster building standing in the sea, and the page walks through it (La Muralla Roja, Barragán, view-camera photography).
- **One loud thing.** The building carries all colour, scale and motion. The page around it is flat, sharp-edged plates in the theme's surface colour, sentence case, no labels above headings.
- **Rooms are made of facts.** Each featured project's room is built from its own numbers, and the crimson foot of its plate says which. Never add decoration to a room that does not come from the project.
- **Camera**: level, verticals stay vertical, lens shift instead of tilt, so the subject stands beside the plate. Every stop is composed twice, wide and portrait. A figure in a long coat gives the scale.
- **Theme = time of day.** Dark walks from dusk into night, light from morning to late afternoon. Switching the theme moves the sun.
- **Lettering** on the building is cast in its own plaster, never a contrasting sign.
- **One entrance**: the sun rises on the gate while the name lifts in. Plates open when the camera arrives; nothing else animates by itself except water, planets, the two matches and the documents.
- The 5% crimson rule applies to the page, not to the building.

## Project worlds (each scoped under `[data-world="<slug>"]` with `--w-*` tokens)
`--w-bg --w-surface --w-fg --w-muted --w-accent --w-accent-2 --w-line --w-font-display --w-font-mono`
Shared chrome (header, footer, title block, section headers, evidence chips) stays brand; the world owns hero, atmosphere, demo, palette, imagery. Header shows a world indicator: `● SPATIAL NETWORK` + "Exit to index". Palettes come from the real projects (see RESEARCH/projects/*.md); fall back to brand tokens if unknown.
Page sequence (T1): World hero + TitleBlock → Overview → Signature interactive → Architecture → My contribution (personal / team / AI, with evidence chips + numbers) → Engineering challenges → Process & leadership (if relevant) → Outcomes & recognition → Lessons → Gallery → Next orbit.
T2: hero + TitleBlock → overview → demo → contribution → challenges (1–2) → links.

## Writing voice
Precise, first person, confident, unhyped. Verbs over adjectives; numbers with provenance. No "passionate", "cutting-edge", "seamless", "leveraging", "journey" clichés, no emoji. Short sentences. Each project starts with the outcome, then how.
