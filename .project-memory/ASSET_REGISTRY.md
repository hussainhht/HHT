# Asset Registry

Every external or generated asset that ships in `src/` or `public/` is recorded here
with its source, licence and optimisation trail.

## Project images (A1)

Curated from the research cache (`.t3/hht-research-cache/assets`) with sharp 0.35. Longest side
capped at 2400 px (no upscales), EXIF/ICC metadata stripped, and each file encoded as **both**
mozipped JPEG q86 and lossless PNG (compressionLevel 9) with the smaller of the two kept — so UI
screens with sharp edges stay PNG where that is genuinely smaller. SVG art is copied verbatim and
contains no scripts, external refs or embedded images. Source of record: `src/assets/projects/manifest.json`.

| File (`src/assets/projects/…`) | Tier | Source | Licence | Optimisation (orig → final) |
|---|---|---|---|---|
| `spatial-network/demo-home-desktop.jpg` | T1 | https://hussainhht.github.io/Spacial-Network/ (Playwright 1440x900 capture) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 847.7 kB → 101.3 kB |
| `spatial-network/demo-home-mobile.jpg` | T1 | https://hussainhht.github.io/Spacial-Network/ (Playwright 390x844 capture) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 220.8 kB → 44.6 kB |
| `spatial-network/home-feed-desktop.jpg` | T1 | https://github.com/hussainhht/Spacial-Network/blob/1a73ab6/docs/assets/readme/home-feed.png | Project screenshot (own UI); shows CC-BY planet models and fictional/seed data. No repo licence. | 951.0 kB → 115.1 kB |
| `spatial-network/group-page-desktop.jpg` | T1 | https://github.com/hussainhht/Spacial-Network/blob/1a73ab6/docs/assets/readme/group-page.png | Project screenshot (own UI); shows CC-BY planet models and fictional/seed data. No repo licence. | 850.0 kB → 99.1 kB |
| `spatial-network/appearance-settings-desktop.jpg` | T1 | https://github.com/hussainhht/Spacial-Network/blob/1a73ab6/docs/assets/readme/appearance-settings.png | Project screenshot (own UI); shows CC-BY planet models and fictional/seed data. No repo licence. | 930.5 kB → 94.4 kB |
| `spatial-network/theme-mars.jpg` | T1 | https://hussainhht.github.io/Spacial-Network/settings/ (planet=mars, 1280x800) | Own UI capture of public demo (fictional data); planet CC-BY / unresolved for venus+uranus models. | 51.4 kB → 55.8 kB |
| `spatial-network/theme-jupiter.jpg` | T1 | https://hussainhht.github.io/Spacial-Network/settings/ (planet=jupiter, 1280x800) | Own UI capture of public demo (fictional data); planet CC-BY / unresolved for venus+uranus models. | 58.1 kB → 64.0 kB |
| `spatial-network/hero-artwork.svg` | T1 | https://github.com/hussainhht/Spacial-Network/blob/1a73ab6/docs/assets/readme/hero.svg | No project-wide licence found. Repository evidence only; confirm permission before publication. | 15.9 kB → 15.9 kB |
| `devil-patrick/title-screen-desktop.jpg` | T1 | https://hussainhht.github.io/Devil-Patrick/ (Playwright 1440x900 capture) | Research capture; README limits MIT to original code/documentation and rights the holder can license. Confirm screenshot reuse. | 940.8 kB → 161.6 kB |
| `devil-patrick/title-screen-mobile.jpg` | T1 | https://hussainhht.github.io/Devil-Patrick/ (Playwright 390x844 capture) | Research capture; README limits MIT to original code/documentation and rights the holder can license. Confirm screenshot reuse. | 251.3 kB → 49.9 kB |
| `devil-patrick/coral-row-gameplay.jpg` | T1 | https://github.com/hussainhht/Devil-Patrick/blob/b5394a4/research/audit/evidence/AC-FINAL/play-street.png | Research capture; README limits MIT to original code/documentation and rights the holder can license. Confirm screenshot reuse. | 572.0 kB → 110.9 kB |
| `devil-patrick/devil-mode-gameplay.jpg` | T1 | https://github.com/hussainhht/Devil-Patrick/blob/b5394a4/research/audit/evidence/AC-FINAL/gameplay_devil.png | Research capture; README limits MIT to original code/documentation and rights the holder can license. Confirm screenshot reuse. | 788.6 kB → 103.7 kB |
| `devil-patrick/settings-screen.jpg` | T1 | https://github.com/hussainhht/Devil-Patrick/blob/b5394a4/research/audit/evidence/AC-FINAL/ui_settings.png | Research capture; README limits MIT to original code/documentation and rights the holder can license. Confirm screenshot reuse. | 454.5 kB → 75.3 kB |
| `grid-dominion/replay-visualiser.png` | T1 | https://github.com/hussainhht/GridDominion/blob/b2323b8/docs/images/visualizer-replay.png | No project-wide licence found. Repository evidence only; confirm permission before publication. | 13.7 kB → 13.7 kB |
| `guidely/pipeline-explorer.webp` | T1 | Local `/work/guidely/#guidely-explorer` (Playwright 1440×900 viewport, cited answer and source panels) | Portfolio-owned simulation UI and fictional corpus. | 1263×775 crop, WebP q88, 148.7 kB. Astro serves responsive AVIF and WebP sizes. |
| `the-other-me/past-overview.jpg` | T2 | https://github.com/hussainhht/Past-Future/blob/6de1eb1/docs/assets/screenshots/past_overview.jpg | No project-wide licence found. Repository evidence only. Screenshot depicts mixed third-party assets; see README credits. | 219.1 kB → 127.6 kB |
| `the-other-me/future-overview.jpg` | T2 | https://github.com/hussainhht/Past-Future/blob/6de1eb1/docs/assets/screenshots/future_overview.jpg | No project-wide licence found. Repository evidence only. Screenshot depicts mixed third-party assets; see README credits. | 151.0 kB → 84.8 kB |
| `the-other-me/frequency-dial.jpg` | T2 | https://github.com/hussainhht/Past-Future/blob/6de1eb1/docs/assets/screenshots/interactions/frequency_dial.png | No project-wide licence found. Repository evidence only. Screenshot depicts mixed third-party assets; see README credits. | 238.4 kB → 131.9 kB |
| `the-other-me/main-menu.jpg` | T2 | https://github.com/hussainhht/Past-Future/blob/6de1eb1/docs/assets/screenshots/system_unification/main_menu_solo_only.png | No project-wide licence found. Repository evidence only. Screenshot depicts mixed third-party assets; see README credits. | 382.0 kB → 99.6 kB |
| `linearlab/rref-tool-light.png` | T2 | https://hussainhht.github.io/LinearLab_/tools/rref/ (Playwright 1440x900 capture) | Research reference only; repository has no detected license. | 125.5 kB → 88.1 kB |
| `linearlab/rref-tool-dark.jpg` | T2 | https://hussainhht.github.io/LinearLab_/tools/rref/ (capture at 1440x900 viewport) | Research reference only; repository has no detected license. | 165.5 kB → 116.4 kB |
| `linearlab/rref-tool-mobile.png` | T2 | https://hussainhht.github.io/LinearLab_/tools/rref/ (Playwright 390x844 capture) | Research reference only; repository has no detected license. | 58.5 kB → 38.2 kB |
| `lem-in-3d/colony-playground-desktop.jpg` | T2 | https://hussainhht.github.io/3d-lim-in-solver/ (Playwright 1440x900 capture, livedemo branch) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 320.8 kB → 84.3 kB |
| `lem-in-3d/colony-playground-mobile.jpg` | T2 | https://hussainhht.github.io/3d-lim-in-solver/ (Playwright 390x844 capture) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 105.0 kB → 30.3 kB |
| `lem-in-3d/raylib-visualiser-mid-run.png` | T2 | https://github.com/hussainhht/3d-lim-in-solver/blob/main/docs/images/3d-mid.png | No project-wide licence found. Repository evidence only; confirm permission before publication. | 93.8 kB → 41.0 kB |
| `lem-in-3d/raylib-1000-ants.png` | T2 | https://github.com/hussainhht/3d-lim-in-solver/blob/main/docs/images/3d-1000-ants.png | No project-wide licence found. Repository evidence only; confirm permission before publication. | 141.1 kB → 69.4 kB |
| `null-pointer-forum/forum-home-desktop.png` | T2 | https://hussainhht.github.io/Forum---A-Programming-Community-Platform/ (Playwright 1440x900 capture) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 67.8 kB → 47.4 kB |
| `null-pointer-forum/forum-home-mobile.png` | T2 | https://hussainhht.github.io/Forum---A-Programming-Community-Platform/ (Playwright 390x844 capture) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 32.6 kB → 21.2 kB |
| `null-pointer-forum/go-category-board.jpg` | T2 | https://github.com/hussainhht/Forum---A-Programming-Community-Platform/blob/live-demo/demo/verification/category-go.png | No project-wide licence found. Repository evidence only; confirm permission before publication. | 295.6 kB → 87.7 kB |
| `null-pointer-forum/code-playground.png` | T2 | https://github.com/hussainhht/Forum---A-Programming-Community-Platform/blob/live-demo/demo/verification/playground.png | No project-wide licence found. Repository evidence only; confirm permission before publication. | 40.3 kB → 29.8 kB |
| `hht-js/docs-portal-dark.jpg` | T2 | https://github.com/hussainhht/HHT.js@fa2bcf3 /docs.html (local Vite serve, 1440x900) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 313.1 kB → 93.1 kB |
| `hht-js/docs-portal-light.jpg` | T2 | https://github.com/hussainhht/HHT.js@fa2bcf3 /docs.html (local Vite serve, 1440x900) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 317.0 kB → 95.7 kB |
| `hht-js/todomvc-demo.png` | T2 | https://github.com/hussainhht/HHT.js@fa2bcf3 /index.html (local Vite serve, 1440x900) | No project-wide licence found. Repository evidence only; confirm permission before publication. | 35.4 kB → 26.0 kB |
| `reboot-guild-hall/guild-hall-login-desktop.jpg` | T2 | https://github.com/hussainhht/Reboot-Guild-Hall@d5ee4a1 (local Vite production render, 1440x900) | Research reference only; repository has no detected license. | 1378.4 kB → 80.4 kB |
| `real-time-forum/sign-in-desktop.jpg` | T2 | https://github.com/hussainhht/real-time-forum@1a5bb27 (static SPA, 1440x900 viewport capture) | Research reference only; repository has no detected license. | 666.1 kB → 34.5 kB |
| `real-time-forum/error-404.jpg` | T2 | https://github.com/hussainhht/real-time-forum@1a5bb27:docs/screenshots/error-404.png | Research reference only; repository has no detected license. | 34.7 kB → 14.0 kB |
| `learn-gsap/landing-page-desktop.jpg` | T3 | https://github.com/hussainhht/learn-GSAP-@c90c5bb (local Vite production render, 1440x900) | Research reference only; repository has no detected license. | 2205.1 kB → 380.8 kB |

### Per-project totals

| Project | Tier | Files | Final bytes | Source bytes |
|---|---|---|---|---|
| spatial-network | T1 | 8 | 590.2 kB | 3925.2 kB |
| devil-patrick | T1 | 5 | 501.4 kB | 3007.1 kB |
| grid-dominion | T1 | 1 | 13.7 kB | 13.7 kB |
| the-other-me | T2 | 4 | 443.9 kB | 990.6 kB |
| linearlab | T2 | 3 | 242.7 kB | 349.5 kB |
| lem-in-3d | T2 | 4 | 225.0 kB | 660.8 kB |
| null-pointer-forum | T2 | 4 | 186.2 kB | 436.3 kB |
| hht-js | T2 | 3 | 214.8 kB | 665.6 kB |
| reboot-guild-hall | T2 | 1 | 80.4 kB | 1378.4 kB |
| real-time-forum | T2 | 2 | 48.5 kB | 700.9 kB |
| learn-gsap | T3 | 1 | 380.8 kB | 2205.1 kB |
| **All** | | **36** | **2927.8 kB** | **14333.3 kB** |

Budget: target < 12 MB for `src/assets/projects` — actual 2.86 MB.

Projects with **no shipped image**: `tetris-optimizer` (cache has an empty manifest and no captures),
`ascii-art-web` (the only capture is an unstyled/truncated render — dropped, see `.project-memory/HANDOFFS/A1.md`).

## Fonts (self-hosted via Fontsource, imported in `src/styles/fonts.css`)

| Asset | Package | Licence | Shipped subset / weight | Notes |
| --- | --- | --- | --- | --- |
| Archivo (variable, `wdth` 62–125 + `wght` 100–900) | `@fontsource-variable/archivo` → `wdth.css` | SIL OFL 1.1 | latin woff2 ≈ 90 KB (latin-ext 86 KB, vietnamese 34 KB load only on demand via `unicode-range`) | Display + UI. `wdth.css` entry is required for `font-stretch` (condensed/expanded display). **Preloaded.** |
| Instrument Serif Italic 400 | `@fontsource/instrument-serif` (`latin-400-italic.css` only) | SIL OFL 1.1 | latin woff2 ≈ 22 KB | Accent words only (`.t-mixed em`, slogan). Not preloaded. |
| JetBrains Mono (variable `wght`) | `@fontsource-variable/jetbrains-mono` | SIL OFL 1.1 | latin woff2 ≈ 40 KB | Labels, metadata, code. **Preloaded.** |

## Brand / icons (`public/`)

| Asset | Source | Licence | Size | Regenerate |
| --- | --- | --- | --- | --- |
| `favicon.svg` | Hand-authored 16-grid pixel monogram (HHT facade) | Original — © Hussain Ali Hassan | 483 B | Edit by hand; keep in sync with `Monogram.astro` (≤ 24 px variant) |
| `favicon.ico` | 32×32 PNG-in-ICO rendered from `favicon.svg` | Original | 222 B | `npm run og` |
| `apple-touch-icon.png` | 180×180, monogram on obsidian | Original | 0.6 KB | `npm run og` |
| `og/default.png` | 1200×630 social card (name, role, slogan, title block, orbit monogram) | Original; fonts OFL | 153 KB PNG | `npm run og` (`scripts/generate-og.mjs`, Playwright/Chromium, deterministic) |

## Generated at build time

| Asset | Source |
| --- | --- |
| `robots.txt` | `src/pages/robots.txt.ts` (base-aware, disallows `/styleguide/`) |
| `sitemap-index.xml`, `sitemap-0.xml` | `@astrojs/sitemap` (excludes `/styleguide`, `/404`) |
| Responsive images (avif/webp) | Astro `<Picture>` via sharp in `ScreenshotFrame.astro` (none shipped yet) |

## Pending / owned elsewhere (F0 view; project images now registered above)

| Asset | Owner | Status |
| --- | --- | --- |
| `public/cv/Hussain-Ali-Hassan-CV.pdf` | CV task (not F0) | Linked from header/menu/footer; absent in F0 builds → link checker reports it as *pending*, not broken |
| Project screenshots / posters | Project-world tasks | Not yet shipped; `ProjectPlate` draws a typographic plate in the meantime |

## Third-party code (bundled, not assets)

GSAP 3.15 (Standard "no charge" licence, incl. ScrollTrigger + SplitText) · three.js 0.187 (MIT) ·
Astro 6.4 (MIT). No CDN, no remote fonts, no trackers.

## World fonts (D12, imported only inside the world that uses them)

| Package (5.3.1, exact) | Licence | Used by |
| --- | --- | --- |
| `@fontsource-variable/cinzel` | SIL OFL 1.1 | Reboot Guild Hall |
| `@fontsource/luckiest-guy` | Apache-2.0 | Devil Patrick (game title only) |
| `@fontsource-variable/fredoka` | SIL OFL 1.1 | Devil Patrick (artifact labels) |
| `@fontsource-variable/oxanium` | SIL OFL 1.1 | The Other Me |
| `@fontsource/dseg7-classic` | SIL OFL 1.1 | The Other Me (numerals), Bombing Bad (clocks) |
| `@fontsource-variable/stix-two-text` | SIL OFL 1.1 | LinearLab |
| `@fontsource/atkinson-hyperlegible` | SIL OFL 1.1 | LinearLab |

## Home monument (`public/monument/`)

| File | Source | Licence | Optimisation |
|---|---|---|---|
| `monument.bin` | `3d-source/monument/build.py` builds the HHT mark in Blender and `pack.py` packs the geometry. The lettering uses the site's Archivo font. | Original portfolio asset. Archivo under SIL OFL 1.1. | Quantised positions and light coordinates, gzip, 599 KiB |
| `light-{gate,drum,pool,board,library,hall,arena,tower}.webp` | `bake.py` bakes sky, bounced sunlight and lamps into separate channels in Cycles. | Original portfolio assets | WebP, 738 KiB total |
| `still/*.webp` | `stills.mjs` renders eleven views of the live scene in two themes and two orientations. | Original portfolio assets | 1600×1000 and 780×1688 WebP, 1,513 KiB total |

`src/lib/monument/arena.json` (11 kB) is one full four-bot match exported from Bombing Bad's own simulation; the replay was checked against the game's rules. The van in that court is a new model measured off the game's side view (`arena.ts`).

| `strip.webp`, `src/lib/monument/strip.json` | `film.py strip`: one frame of each of the 157 shots PureCut found in Tears of Steel | (CC) Blender Foundation, mango.blender.org, CC BY 3.0; credited on the plate | 2496×1040 WebP, 369 kB |
| `kiss{.av1.mp4,.mp4,.webp}` | `film.py screen`: The Kiss (1896) above PureCut's copy of it | Public domain | 640×904, no sound |

The portfolio's AI-assisted build scripts generate the structure and lighting. Shaders draw the planets. The tower reuses the existing 3D room poster.

## Projects screening (`public/films/`, `src/assets/films/`, `src/assets/index/`)

| File | Source | Licence | Optimisation |
|---|---|---|---|
| `films/*-{slit,wide,tall}.av1.mp4` and `.mp4` | Our own recordings of the six featured projects and Procurely, no sound. How each was filmed: `HANDOFFS/WORK-SCREENING.md`; PureCut: `HANDOFFS/PURECUT.md`; Bombing Bad and the three narrow cuts made again for six openings: `HANDOFFS/BOMBING-BAD.md`. | The owner's projects; same rights as the project images above | AV1 crf 38 (Devil Patrick 42 to 44, Bombing Bad wide 42), H.264 crf 25 to 28, 30 fps, about 40 MiB in total, one cut of one codec per visitor and film |
| `assets/films/*.jpg` | Single frames of the same films | As above | 480×1080, 1920×1080, 864×1080; AVIF/WebP at build |
| `assets/index/*.jpg` | 20 pictures: own live demos, screenshots in the owner's public repositories, local runs. List in the handoff. | As above | 16:11, AVIF/WebP at build |

## About, the film in the room (`public/about/`, `src/assets/about/`)

| File | Source | Licence | Optimisation |
|---|---|---|---|
| `about/<shot>-{day,sun,led,glow,lamp}.avif` | Six views of the owner's room, path-traced in Blender 4.2 from the same master as `/room/`, one picture per light. Scripts in `3d-source/about/`. | Original; the model's own assets are listed under the 3D room | 1920×1200 (sun and lamp 1440×900), AVIF 4:4:4, 25 files, 472 KB in all |
| `about/rooms.bin` | Shape of the room as seen from the six cameras | Original | gzip, 199 KB |
| `assets/about/*.jpg` | The same pictures developed as stills | Original | 1920×1200, AVIF/WebP at build |

The Ace canvas on the wall is left out of these pictures: its licence is still open. The sun comes through a four-pane window that is light only, not a documented window of the real room. What the monitor, laptop and tablet show is real.

## PureCut (`src/worlds/purecut/`, `src/assets/projects/purecut/`, `public/worlds/purecut/`)

The project is https://github.com/hussainhht/PureCut (Apache-2.0, the owner's). All footage is PureCut's real output at `f9dae00` with `--blur-style pixelate`, made on 2026-12-28.

| File | Source | Licence | Optimisation |
|---|---|---|---|
| `public/worlds/purecut/reel{.av1.mp4,.mp4}`, `reel.json` | `film.py page`: a 3 min reel above PureCut's copy of it, and the shots, waveform, edits and subtitles of the same run | Tears of Steel and Sintel: © Blender Foundation, CC BY 3.0, shortened and filtered, credited on the page. The Kiss (1896): public domain | 800×900, no sound, fetched on request |
| `reel-{before,after}.jpg` | Second 48.5 of the reel and of the copy | The Kiss: public domain | AVIF/WebP at build |
| `studio-*.jpg` | The Review Studio running on that reel | As above | 2160×1350, WebP at build |

## Bombing Bad (`src/worlds/bombing-bad/`, `src/assets/projects/bombing-bad/`, `public/worlds/bombing-bad/`)

The game's repository is https://github.com/hussainhht/bomberman-dom. It has no licence file: a team project, and all rights stay with its authors. Character art and four arenas are AI-generated by the team (including OpenAI `image_gen` for Saul, Tuco and Skyler, `gemini-nano-banana-3` for A1A Car Wash and Old Joe's Junkyard, and OpenAI ImageGen for the restaurant painting); Midnight Freight, The Money Stash and The Laundry were drawn in vector code by Claude Opus 5.6 (`RESEARCH/projects/bombing-bad.md`, sections 4, 13 and 14). Breaking Bad and its names belong to their owners; the page says so.

| File | Source | Licence | Optimisation |
|---|---|---|---|
| `black-ops-one.woff2` | Subset of the game's own Black Ops One file | SIL OFL 1.1, `black-ops-one-OFL.txt` next to it | WOFF2 subset |
| `dusk.svg` | The game's dusk scenery, road removed | From the game's repository | SVG |
| `day.svg` | Recoloured from `dusk.svg` for this page | As above | SVG |
| `rv.webp`, `crew-*.webp`, `roster-*.webp`, `bomb.webp`, `flame.webp` | The game's repository at `9fa793d` (character art AI-generated by the team; front-facing 192×256 crops for the 8-character Bad Blood roster) | As above | WebP; AVIF/WebP at build where Astro serves them |
| `ability-*.svg` | The game's repository at `9fa793d` (`public/assets/abilities/*.svg`, 8 Bad Blood ability icons) | As above | SVG, 1.4–2.0 kB each |
| `arena-*.webp` | The game's repository at `9fa793d` (`public/assets/arena/*/preview.png`, 7 map-vote cards) | As above | 420×240 WebP q86, 10.7–22.5 kB each |
| `loop-poster.jpg`, `film-poster.jpg`, `lobby-empty.jpg`, `shot-*.jpg` | Captures of the game itself (`shot-{modes,chat,vote,freight,results}.jpg` captured from `9fa793d` on 2026-12-24; `shot-desert.jpg` from `3e5f276`) | As above | Mozjpeg q86; AVIF/WebP at build |
| `public/worlds/bombing-bad/{loop,film}{.av1.mp4,.mp4}` | Captures of the game itself, no sound | As above | AV1 with an H.264 fallback |
