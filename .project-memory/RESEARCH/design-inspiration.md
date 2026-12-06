# Design Inspiration & Architectural Techniques

*Status: VERIFIED via Awwwards SOTD / Developer Award listings & public portfolio references (inspiration only — zero copying).*

## Reference Portfolios & Studios (8)
1. **Bruno Simon** — https://bruno-simon.com — Turns the portfolio itself into a playable Three.js physics demo; proves skill through live interaction.
2. **Samsy (Samuel Honigstein)** — https://samsy.ninja — Extreme frame-rate discipline (60–120 FPS) with GPU-aware rendering and spatial depth.
3. **Robin Mastromarino** — https://robinmastromarino.com — Editorial Swiss-grid restraint paired with subtle WebGL displacement and GSAP transitions.
4. **Keita Yamada (P5aholic)** — https://p5aholic.me — Generative shader/math experiments framed inside a quiet, high-contrast typographic index.
5. **Dennis Snellenberg** — https://dennissnellenberg.com — Lenis + GSAP scroll choreography, tactile micro-interactions, and disciplined case-study pacing.
6. **Aristide Benoist** — https://aristidebenoist.com — Seamless route transitions and physics-based motion that enhance rather than obscure typography.
7. **Rauno Freiberg** — https://rauno.me — Design-engineering craft: live, interactive micro-prototypes embedded inline inside clean editorial prose.
8. **Lusion** — https://lusion.co — Custom GLSL materiality (wireframes, light, spatial cross-sections) tightly synchronized to scroll progress.

## Concrete Original Recommendations for "The Crimson Architect"
1. **Architectural Blueprint Grid (`1px` Hairlines):** Use subtle `1px` `#151518`/`rgba(245,245,245,0.08)` structural hairlines and coordinate markers (e.g., `SEC.01 // 26.2°N`) as a quiet drafting-table frame across every room.
2. **Orbital Coordinate Hero (Lazy Three.js):** Render a minimal, mathematical 3D orbital/armillary wireframe in obsidian + titanium with a single `#B91C1C` crimson apsis node; pause on tab-blur and degrade cleanly to static SVG under `prefers-reduced-motion` or low-end GPU.
3. **Crimson as Drafting Ink, Never Wallpaper:** Restrict `#B91C1C` / `#EF4444` to active focus rules, section indices, measurement ticks, and key interactive states (~5% surface area).
4. **Editorial + Technical Type Pairing:** Pair a crisp architectural display sans/grotesque with tabular monospace (`font-variant-numeric: tabular-nums`) for telemetry, specs, and commit/date stamps.
5. **Scroll-Synchronized Elevation Transitions:** Use GSAP `ScrollTrigger` + Lenis for deterministic, scrubbed blueprint reveals (hairline draws, masked `SplitText` headlines) rather than bouncy entrance animations.
6. **"Rooms in One Building" World Framing:** Keep top navigation, footer colophon, keyboard shortcuts, and type scale invariant while shifting each project's accent token and interactive canvas inside its dedicated route.
7. **Live Engineering Artifacts Over Screenshots:** Embed real, zero-backend interactive demos per project room (3D viewer with dispose lifecycle, live algorithm visualizer, playable game loop, working math canvas) instead of static galleries.
8. **Three-Act Case-Study Blueprint:** Structure every project page as *01 Specification (problem, role, honest personal/team/AI attribution) → 02 Live Artifact (interactive proof) → 03 Architecture Notes (tradeoffs, performance, code)*.
9. **Tactile Instrument Micro-Interactions:** Use crisp `150–250ms` cubic-bezier snaps, crosshair coordinate hover readouts, and high-contrast keyboard focus rings instead of constant neon glow or glassmorphism.
10. **Strict Performance & Disposal Budget:** Lazy-import Three.js per route via `IntersectionObserver`, dispose geometries/materials/renderers on route exit, and cap `devicePixelRatio` at `Math.min(dpr, 2)`.
