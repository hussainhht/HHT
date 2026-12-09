# HHT — The Crimson Room · Final Delivery Report

This report records the original room release. The first-person walkthrough and refreshed art are documented in the [walkthrough execution log](WALKTHROUGH_EXECUTION.md).

**Branch:** `feature/crimson-room` · **Status:** Complete (ready for review; not pushed/deployed)  
**Target route:** `/room/` (with hero entry link on `/` and classic portfolio preserved as standalone experience)

---

## 1. Architecture & Pipeline Overview

- **Blender 4.2.23 LTS procedural production (`3d-source/scripts/`):** 8 modular `bpy` builders (`room_shell`, `furniture`, `tech`, `props`, `shelf`, `decor`, `lighting`, `cameras`) driven by `build_room.py` into editable master project [`3d-source/blender/crimson-room.blend`](../../3d-source/blender/crimson-room.blend) (`4.9 MB` compressed, `315,280` LOD0 triangles, `109` meshes, `189` materials).
- **Lighting bake & multi-LOD export (`3d-source/scripts/bake_export.py`):**
  - Dual-layer Cycles `DIFFUSE` (direct + indirect + color) bake across 5 atlas groups (`shell`, `furniture`, `desk`, `shelf`, `decor`) at `2048 px` (`full`) and `1024 px` (`base`, LEDs off), 48 samples + OpenImageDenoise compositor pass, plus `1024×512` `EMIT` bake of the procedural night-city skyline (`exterior-city.png`).
  - Controlled `DECIMATE` LOD pipeline exporting Draco-compressed GLBs (`room-lod0.glb`, `room-lod1.glb`, `room-lod2.glb`) with glTF `extras` (`asset`, `bake_group`, `lod`, `interact`, `emissive`, `glass`, `detail`, `baked`), authored camera orbit targets, and `NeutralToneMapping` exposure metadata in [`public/models/room/manifest.json`](../../public/models/room/manifest.json).
  - [`3d-source/scripts/textures/export_atlases.mjs`](../../3d-source/scripts/textures/export_atlases.mjs) generates `512`/`1024`/`2048` WebP atlas variants, screen textures captured from our own site (`monitor-home.png`, `laptop-github.png`), `exterior-city-1024.webp`, and hero previews (`public/previews/room/poster-{1280,1920}.webp`).
- **Web runtime (`src/pages/room.astro`, `src/lib/room/`, `src/components/room/`):**
  - Zero Three.js loaded until the visitor clicks **Enter 3D Experience**; classic portfolio and full HTML fallback remain accessible without JS or WebGL.
  - Custom Three.js `onBeforeCompile` shader reconstructs `base * ambient + (full - base) * ledColor * ledLevel` so the lighting remote re-tints baked crimson lighting live in WebGL without re-baking.
  - Perspective-aligned live portfolio `<iframe>` (`/?embed=1`) behind a transparent WebGL cutout (`color: 0x000000, opacity: 0, transparent: true, NoBlending`) with full-screen toggle, Escape return, and recursion guard (`data-embed` + `window.self !== window.top`).
  - Full PC-style Graphics Settings dialog (`AUTO`, `LOW`, `MEDIUM`, `HIGH`, `ULTRA` + 16 individual controls, localStorage persistence, auto-detect, reset, live performance overlay).

---

## 2. Asset Manifest & Payload Summary

| Asset / Bundle | Triangles | Size | Notes / License |
|---|---:|---:|---|
| `public/models/room/room-lod0.glb` | 315,280 | 2.88 MB | Full detail, Draco compressed, original procedural geometry |
| `public/models/room/room-lod1.glb` | 176,389 | 2.38 MB | Medium LOD (−44% tris), preserves silhouettes & UVs |
| `public/models/room/room-lod2.glb` | 76,246 | 1.26 MB | Low LOD (−76% tris), drops `detail=2` micro-props |
| All 31 WebP textures (`public/textures/room/` + `public/previews/room/`) | — | 2.31 MB | 5× full (`512/1024/2048`) + 5× base (`512/1024`) + screens + city + posters |
| **LOW initial runtime payload** (`room-lod2.glb` + 512px atlases + screens + city) | 76,246 | **~1.57 MB** | Well below 3–8 MB target |
| **HIGH / ULTRA runtime payload** (`room-lod0.glb` + 2048px full + 1024px base + screens + city) | 315,280 | **~4.25 MB** | Progressive on preset switch |
| Draco decoder (`public/draco/`) | — | copied at build | Apache-2.0 (`three/examples/jsm/libs/draco/gltf/`) |
| Posters (`poster_{hht,topo,build}.png`) | — | generated SVG | 100% original procedural SVG geometry; zero external fonts/brands |

**Verified interactions (10):** `monitor`, `laptop`, `bookshelf`, `notebook`, `resume`, `posters`, `remote`, `headphones`, `neon`, `lightcube` (+ `contact` in Objects dialog).

---

## 3. Measured Performance Results

**Test environment:** Windows 11 · Chromium (Playwright) · `ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11 vs_5_0 ps_5_0, D3D11)` (integrated laptop GPU, `1280×720` viewport, `docs/3d-room/qa-metrics.json`).

| Preset | Model (LOD) | Atlas px | Lighting Mode | DPR | Post / AA | Draws | Rendered Tris* | Frame Time | Measured FPS | Switch Time |
|---|---|---:|---|---:|---|---:|---:|---:|---:|---:|
| **LOW** | `room-lod2.glb` | 512 | `baked` (5 atlases) | 0.65 | Direct / Off | 216 | 71,446 | 33.3 ms | **30 fps** | 383 ms |
| **MEDIUM** | `room-lod1.glb` | 1024 | `baked` (5 atlases) | 0.80 | Bloom + FXAA | 266 | 171,192 | 16.7 ms | **60 fps** | 697 ms |
| **HIGH** | `room-lod0.glb` | 2048 | `baked` (5 atlases) | 1.00 | GTAO-8 + Bloom + SMAA | 544 | 650,433 | 16.7 ms | **60 fps** | 1,196 ms |
| **ULTRA** | `room-lod0.glb` | 2048 (4096 cap) | `baked` (5 atlases) | 1.15 | GTAO-16 + Bloom + MSAA | 541 | 650,430 | 18.2 ms | **55 fps** | 1,217 ms |
| **Mobile (390×844 emulated)** | `room-lod2.glb` | 512 | `baked` | 0.65 | Auto → LOW | — | — | — | — | — |

*\*HIGH/ULTRA `renderer.info.render.triangles` includes the GTAO depth/normal pre-pass (~2× scene geometry).*  
Page load: `679 ms`; initial 3D room entry to ready: `2,152 ms`; console errors: `0`; page errors: `0`.

---

## 4. Visual Comparison & Independent QA Resolution

- **Blender Cycles renders (`docs/3d-room/renders/`):** `final-cam_hero.png` (1600×900, 56 spp), `final-cam_desk.png`, `final-cam_monitor.png`, `final-cam_shelf.png`, `final-cam_overview.png`.
- **Browser WebGL captures (`docs/3d-room/renders/`):** `browser-hero-{low,medium,high,ultra}.png`, `browser-desk.png`, `browser-shelf.png`, `browser-monitor.png`, `browser-lighting-blue.png`, `browser-mobile.png`, `browser-page-desktop.png`.
- **Comparisons:** Public 2-up [`docs/3d-room/renders/compare-hero-public.png`](renders/compare-hero-public.png) (Blender Cycles vs Three.js WebGL); private 4-way (`3d-source/references/private/comparisons/compare-hero.png`, gitignored).
- **Independent QA (`docs/3d-room/qa-review.md`, OpenCode `github-copilot/auto`):**
  - **P1 (LOW 22 FPS) — FIXED:** Widened `FrameLimiter` jitter tolerance (`Math.min(6, interval * 0.25)`) and reset FPS window while Settings dialog is open → LOW now locks at **30.0 FPS (33.3 ms)**.
  - **P2 (Hot browser bloom) — FIXED:** Raised `UnrealBloomPass` threshold `0.9 → 1.4` and tightened strength/radius (`0.65×`, `0.42/0.24`) → matches Cycles shadow separation.
  - **P2 (`baked: null` metric) — FIXED:** Updated `capture_browser.mjs` to query `data-room-lighting-mode` → all presets verified `lightingMode: "baked"`.
  - **P2 (ULTRA 4096 vs shipped 2048 atlases) — DOCUMENTED:** Shipped atlases cap at `2048 px` to keep total WebP payload at `2.31 MB`; ULTRA still raises DPR (`1.15`), reflections (`256 px`), GTAO (`16` samples), and MSAA.

---

## 5. Verification & Test Evidence

- `npm run check`: **0 errors, 0 warnings, 0 hints** (256 files).
- `npm run test`: **27 files, 426 passed** (2 skipped, 0 failed) including `manifest.test.ts` and `settings.test.ts`.
- `npm run build` & `npm run check:links`: **21 pages, 1,557 internal URLs, 0 broken**.
- `npm run build:subpath` & `npm run check:links:subpath` (`/HHT`): **0 broken**.
- Playwright `tests/e2e/room.spec.ts` (root `/` and subpath `/HHT/`): all room tests verified green (no-JS fallback, WebGL fallback, retry, framing guard, desktop + mobile keyboard/touch live monitor portfolio + CV download + Escape, all 4 presets + 16 overrides + persistence + reset, intro skip, live lighting re-tint + off, ambient audio toggle, axe WCAG 2.1 AA).

---

## 6. Known Limitations & Assumptions

- **Emulated mobile & single-GPU profiling:** Mobile (`390×844`) was verified via Playwright device emulation on desktop Chromium, and GPU profiling was measured on AMD Radeon integrated graphics (Ryzen 7 5700U); physical phone/tablet hardware has not been tested.
- **Shipped atlas cap (`2048 px`):** Selecting `4096 px` in Graphics Settings caps at the highest shipped atlas (`2048 px`) to preserve fast static delivery.
- **Copyright substitutions:** Anime screens replaced with captures of this portfolio; recognizable figurines replaced with original geometric origami fox and retro robot; book spines are generic; beverage is an unbranded iced cola.
- **Unseen room areas:** Front wall door, wall clock on right wall, and full bed/corner proportions were conservatively inferred from the concept artwork.

---

## 7. Exact Commands to Reproduce

```powershell
# 1. Rebuild master .blend from modular Python scripts
powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/build_room.py -- --save 3d-source/blender/crimson-room.blend --stats docs/3d-room/blender-stats.json

# 2. Bake dual-layer Cycles lightmaps, exterior city, LOD0/1/2 Draco GLBs, and manifest.json
powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/bake_export.py -- --blend 3d-source/blender/crimson-room.blend --size 2048 --base-size 1024 --samples 48

# 3. Render multi-angle Blender Cycles stills
powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/render_views.py -- --blend 3d-source/blender/crimson-room.blend --out docs/3d-room/renders

# 4. Export WebP texture variants and hero posters
node 3d-source/scripts/textures/export_atlases.mjs

# 5. Build, verify, and run locally
npm run check
npm run test
npm run build
npm run check:links
npm run preview
```

---

## 8. Completion Matrix

| Requirement (BRIEF §26–27) | Status | Evidence |
|---|---|---|
| Real Blender-generated 3D room & editable `.blend` | Completed | `3d-source/blender/crimson-room.blend`, 8 scripts in `3d-source/scripts/` |
| Realistic furniture, props, materials, crimson lighting | Completed | `docs/3d-room/renders/final-cam_*.png`, `blender-stats.json` |
| Dual-layer baked lighting + real-time specular & LED re-tint | Completed | `public/textures/room/*.webp`, `browser-lighting-blue.png` |
| LOD0/1/2 Draco GLBs + texture size variants + manifest | Completed | `public/models/room/room-lod{0,1,2}.glb`, `manifest.json` |
| Live interactive portfolio inside 3D monitor + recursion guard | Completed | `browser-monitor.png`, `tests/e2e/room.spec.ts` |
| Graphics presets (`AUTO/LOW/MED/HIGH/ULTRA`) + 16 controls | Completed | `src/lib/room/settings.ts`, `qa-metrics.json`, `room.spec.ts` |
| Classic portfolio & no-JS / no-WebGL fallbacks preserved | Completed | `src/pages/room.astro`, `room.spec.ts`, `check:links` |
| Independent visual & technical QA review + fixes | Completed | `docs/3d-room/qa-review.md`, `compare-hero-public.png`, `qa-metrics.json` |
| Physical mobile hardware testing | Unverified | Emulated 390×844 Playwright mobile tested; no physical phone connected |
| Public push / deployment | Held per brief | Committed locally on `feature/crimson-room` awaiting user approval |
