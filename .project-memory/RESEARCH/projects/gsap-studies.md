# GSAP Studies / Orang Juse

## 1. Identity

- VERIFIED — [hussainhht/learn-GSAP-](https://github.com/hussainhht/learn-GSAP-), public/non-fork, unarchived, created 2026-03-22, last pushed 2026-03-28, `main` at `c90c5bb`, one Git author identity. The configured [Orang Juse Vercel homepage](https://orang-juse.vercel.app/) returned HTTP 404 `DEPLOYMENT_NOT_FOUND` in the browser on 2026-12-07. Local build rendered the original study.
- VERIFIED — [hussainhht/gsap-cc-starter](https://github.com/hussainhht/gsap-cc-starter), public unarchived fork of [jsmastery-pro/gsap-cc-starter](https://github.com/jsmastery-pro/gsap-cc-starter), created and last pushed 2026-03-22, `main` at `f5d7767`. No homepage, GitHub Pages candidate returned HTTP 404. `learn-GSAP-` includes a gitlink for this exact fork commit at `gsap-cc-starter`.

## 2. Purpose

VERIFIED — The course fork demonstrates basic GSAP tween, timeline and text exercises. Orang Juse applies GSAP to a scroll-driven beverage landing-page study, with video scrubbing, leaf parallax and section reveals (`app-1/app-1/src/App.jsx:1–19`). Local UI displays “Velvet Pour” in the navigation and “orange” in the hero.

## 3. Architecture

VERIFIED — The course uses routed exercise pages over an upstream shell. The separate Vite app mounts five React sections. Each component owns its GSAP timelines, and App registers the scroll/text plugins. There is no backend.

```architectureGraph
{"nodes":[{"id":"course","label":"Course route shell and exercises","layer":"interface"},{"id":"landing","label":"Orang Juse React sections","layer":"interface"},{"id":"gsap","label":"GSAP timelines, ScrollTrigger, SplitText","layer":"interaction"},{"id":"media","label":"DOM, CSS mask and video","layer":"presentation"}],"edges":[{"from":"course","to":"gsap","label":"basic motion exercises"},{"from":"landing","to":"gsap","label":"component-scoped timelines"},{"from":"gsap","to":"media","label":"stagger, parallax, pin and scrub"}]}
```

## 4. Tech stack

VERIFIED — Orang Juse nested `package.json` and lockfile: React ^19.2.4, Vite ^8.0.1, Tailwind CSS ^4.2.2, @gsap/react ^2.1.2 and resolved GSAP 3.14.2. The fork declares React ^18.2.0, Router ^6.22.3, Tailwind ^3.4.1, @gsap/react ^2.1.2 and GSAP ^3.14.2; resolved Vite is 5.4.21.

## 5. Verified features

Paths in this list use `app-1/app-1/src/` as the Orang Juse root.

- `App.jsx:1–9`: registers ScrollTrigger and SplitText. `combunants/hero.jsx:9–40` waits for fonts, splits headline chars/words and subtitle lines, adds text-gradient classes, then runs expo-out entrance with 0.05 s/0.06 s staggers.
- `combunants/hero.jsx:42–73,108–117`: scrubbed opposing leaf transforms and separate pinned video timeline. The paused inline video animates `currentTime` to its duration on metadata load. Scroll start/end vary across the 767px breakpoint.
- `combunants/navpar.jsx:8–26`: scroll-triggered nav background/blur tween. `combunants/Cocktails.jsx:8–18`: scrubbed dual-leaf parallax. `combunants/About.jsx:6–35`: word-by-word reveal and offset image-grid stagger (overlap 0.5 s).
- `combunants/Art.jsx:8–37`: pin and numeric scrub 1.5, fade supporting content, enlarge CSS mask and reveal text. `index.css:55–59` supplies image mask. UNVERIFIED — MorphSVG usage; no import, registration or call in either owned source tree.
- Fork `src/pages/GsapTo.jsx:8`, `GsapFrom.jsx:8`, `GsapFromTo.jsx:8`: tween directions. `GsapTimeline.jsx:7–37`: repeated yoyo timeline for translate, rotation, scale and corner rounding. `GsapStagger.jsx:8–20`: center-out grid stagger. `GsapText.jsx:7–23`: text and paragraph tweens, with no SplitText in fork code.
- CONFLICT — working ScrollTrigger exercise in fork at `f5d7767:src/pages/GsapScrollTrigger.jsx:1–30`: all imports and animation body are commented, but top-level `gsap.registerPlugin(ScrollTrigger)` still runs. The route is statically imported by App via `src/pages/index.jsx`, so the as-shipped app hits the unresolved binding at startup.

## 6. Contribution analysis

- VERIFIED — `learn-GSAP-` shortlog: 16 commits by `hussainali7`; matching log ties setup `ca689ca`, hero `17beb16`, scroll/video `a7fd1c6`/`9b89f95`, About `4a3d112` and Art `c90c5bb` to him. Merged PRs `[]`. The code-study work is attributable to his commits. Original authorship of all artwork, marketing text or page concept remains UNVERIFIED.
- VERIFIED — Fork shortlog: 2 `hussainali7`, 2 upstream `fvukelic`, 1 upstream `TidbitsJS`. `git log --left-right upstream/main...HEAD` against upstream `5fa2cb5` finds two local commits. `1e4b99c` changes only lockfile; `f5d7767` adds GSAP dependencies and changes seven exercise pages. Upstream supplied the route shell, content template, preview and starter styles. Merged PRs `[]`.
- VERIFIED — Portfolio claims for GSAP practice, stagger, timelines, SplitText and ScrollTrigger pin/scrub on Orang Juse are grounded at the SHAs above. UNVERIFIED — AI involvement. No AI co-author trailers or agent instruction files found. The generic first fork commit message conveys no reliable generator attribution.

## 7. Engineering challenges solved

VERIFIED — Font readiness before splitting avoids measuring the fallback typeface. The hero maps scroll progress to video time after metadata load and separates that work from leaf transforms. The Art section stages a CSS-mask reveal within a pinned timeline (`hero.jsx:9–73`, `Art.jsx:8–37`).

## 8. Algorithms / logic to port

VERIFIED — `app-1/app-1/src/combunants/hero.jsx:9–73`, `Art.jsx:8–37` and `About.jsx:6–35`. Inputs are scroll progress, elapsed tween time, font/video readiness and breakpoint; outputs are CSS transforms/opacity/mask and video seek time.

```text
after fonts ready:
  split headline into chars/words, subtitle into lines
  stagger chars upward; then stagger subtitle lines in opacity and y
leaf section:
  on normalized scroll p, drive leaf timeline toward y=+200 and y=-200
video:
  pause; choose mobile or desktop trigger bounds
  after metadata, add tween from time 0 to duration with pin and scrub
art:
  pin; use 1.5 s scrub smoothing
  in order: fade adjacent content, scale mask image to 0.8 and mask to 400%, reveal copy
```

With a 6 s clip, 0% and 100% progress target 0 s and 6 s. Linear mapping of intermediate frames requires an explicit linear ease in a new visualizer. The source passes no explicit ease for the video tween, and `Art.jsx:31,35` uses `easel` for two options.

## 9. Visual identity

VERIFIED — `app-1/app-1/src/index.css:1–59,88–128,246–268`: black `#000000`, warm yellow `#e7d393`, light `#efefef`, headline gradient `#ffffff` to `#898989` and muted `#505050`. Modern Negra Demo headline, Mona Sans body, DM Serif Text serif. Full-bleed textured background, oversized title, cutout botanical edges, dark beverage photography and scroll-led scene transitions. Verified against local Vite render; deployed page is unavailable.

## 10. Assets

VERIFIED — Orang Juse `app-1/app-1/public/images/logo.png` (2,957 bytes), `mask-img.png` (247,022 bytes), `public/videos/output.mp4` (4,802,894 bytes), the Demo TTF, imagery including course-branded `public/readme/jsmpro.png`, and fork `public/preview.png` have unverified project reuse terms. Stage viewport captures as research references. Source media and demo font are held pending provenance and licence checks.

## 11. Screenshots

VERIFIED — Orang Juse local Vite production build captured at 1440×900 and 390×844. Vercel returned deployment-not-found. The fork has an unresolved plugin binding on initialization. No working fork UI staged.

## 12. Portfolio demo opportunities

Offer a user-controlled scroll progress/seek demonstration with original footage and a separate mask control. Pair it with one accessible SplitText entrance. Disable pinning/video scrub for reduced-motion mode, and keep a static poster on affected devices.

## 13. Lessons learned / open questions

VERIFIED — Commits `9b89f95` and `c90c5bb) show the progression from text/leaf motion to media-time and mask control. Open questions are third-party image/video credits, the bundled demo font terms, and ending deferred callbacks when a component unmounts. The local work is accurately described as a study informed by a course.
