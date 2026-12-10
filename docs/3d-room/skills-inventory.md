# Crimson Room — skills and tools inventory

What was actually available and actually used on this machine, on 2026-12-08, for
`feature/crimson-room`. Each row is either **verified** here (command or path) or marked
**reported** when it comes from another agent's handoff and was not re-checked.

## 1. Statement of scope

Nothing was installed for this project: no external agent skills, no MCP servers, no browser
extensions, no Blender add-ons, no Python packages, no npm packages, and no paid services were added.
Every tool below was already present in the environment or already in `package.json`. Network use was
limited to reading official documentation; no asset, model or texture was downloaded.

## 2. Blender

| Item | Value | Evidence |
|---|---|---|
| Product | Blender 4.2 LTS, Microsoft Store package | `BlenderFoundation.Blender4.2LTS_ppwjx1n5r4v9t` alias exists |
| Version string | 4.2.23 (reported) | **reported**; the Store launcher prints nothing, so this was not read from `--version` |
| Executable | `%LOCALAPPDATA%\Microsoft\WindowsApps\BlenderFoundation.Blender4.2LTS_ppwjx1n5r4v9t\blender-launcher.exe` | `blender.ps1:4` |
| Invocation | `powershell -NoProfile -File 3d-source/scripts/blender.ps1 <script.py> -- <args>` | wrapper adds `-b --factory-startup --python-exit-code 1` |
| Log capture | stdout is swallowed by the launcher, so scripts tee to `$CRIMSON_LOG` | `build_room.py:118-135`, `bake_export.py:515-533` |
| In-Blender Python | bpy 4.2 API, `bmesh`, `mathutils`, bundled NumPy (`bake_export.py:31`) | imports in `common.py`, `bake_export.py` |
| Export pipeline | glTF Blender I/O v4.2.83 (from the GLB generator string) | `public/models/room/room-lod0.glb` |
| Outputs so far | `shell`-group bakes (full + base), three GLBs, `manifest.json` | `3d-source/textures/baked/`, `public/models/room/` |
| Render devices | CPU and a HIP entry for the Radeon iGPU in Cycles preferences | **reported**; `--device HIP` exists at `build_room.py:11`, not exercised |
| Proof of execution | `3d-source/renders/scratch/{shell,furn-hero-first,props-glass-first}.png` + per-scene triangle JSON | files on disk, dated 2026-12-08 |

Limits worth knowing: there is no GUI automation, so all authoring is scripted; the Store launcher
hides its output; a full baking pass is CPU-bound and serialised, so bake jobs should run one at a
time and be logged rather than watched.

## 3. Machine

| Item | Value |
|---|---|
| Model | Lenovo 82R9 laptop |
| CPU | AMD Ryzen 7 5700U with Radeon Graphics (8C/16T) |
| GPU | AMD Radeon integrated graphics, no discrete GPU |
| RAM | 15.3 GB |
| OS | Windows, PowerShell 5.1 available |

All rows verified through `Win32_ComputerSystem`, `Win32_Processor`, `Win32_VideoController` and
`$PSVersionTable`. Practical meaning: bake, decimate and Cycles render times are CPU-bound, and browser GPU
profiling measures an integrated GPU. Any "runs well on a capable desktop" claim needs testing elsewhere and
must be labelled as not tested on this machine.

## 4. Node and the repo's JavaScript packages

`node v22.19.0`, `npm 10.9.3` (verified). Nothing was added to `package.json` for the 3D work.

| Package | Version | Role in this project |
|---|---|---|
| `three` | 0.187.0 | WebGL renderer, loaders, post passes, CSS3D |
| `@types/three` | 0.187.0 | types for the runtime modules |
| `gsap` | 3.15.1 | camera and UI tweens (existing site animation system) |
| `sharp` | 0.35.6 | poster SVG→PNG, atlas PNG→WebP variants (already used by Astro) |
| `astro` | 6.4.8 | site framework, static build |
| `@astrojs/react`, `react`, `react-dom` | 5.0.7 / 19.3.1 | present for Astro islands only; not used by the room's 3D path |
| `@playwright/test` | 1.65.2 | e2e, screen capture script, visual screenshots |
| `@axe-core/playwright` | 4.14.1 | accessibility checks |
| `vitest` | 5.1.2 | unit tests (DPR policy, helpers) |
| `lighthouse` | 13.6.0 | performance budget check |
| `typescript` | 5.9.3 | types |
| `@fontsource*` | 5.3.1 | UI fonts only, not texture fonts |

Available commands: `npm run dev`, `check`, `test`, `test:e2e`, `build`, `build:subpath`, `preview`,
`check:links`, `check:links:subpath`, `test:e2e:subpath`, `og`, `audit:lighthouse`, `test:all`
(verified from `package.json`).

Useful three addons confirmed inside `node_modules/three/examples/jsm/`: `GLTFLoader`,
`DRACOLoader`, `KTX2Loader`, `CSS3DRenderer`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`,
`GTAOPass`, `SMAAPass`, `FXAAPass`, `OutputPass`, `OrbitControls`, `PMREMGenerator`, and the Draco
decoder under `libs/draco/gltf/` (source for the self-hosted `public/draco/` copy).

## 5. Project scripts (Blender and asset generation)

| File | Role | Owner |
|---|---|---|
| `3d-source/scripts/blender.ps1` | headless Blender launcher | leader |
| `3d-source/scripts/common.py` | mesh/material/tagging helpers, conventions | leader |
| `3d-source/scripts/build_room.py` | module driver, shared Cycles setup, save/render/stats/quick GLB | leader |
| `3d-source/scripts/bake_export.py` | atlas UVs, two-layer bake, LOD, GLB export, manifest | leader |
| `3d-source/scripts/room_shell.py` | floor, walls, ceiling, window, curtains, door | leader |
| `3d-source/scripts/lighting.py` | night lighting rig, `light_group` tagging, LED strips | leader |
| `3d-source/scripts/cameras.py` | `cam_hero`, `cam_desk`, `cam_monitor`, `cam_shelf` | leader |
| `3d-source/scripts/furniture.py` | bed, bookshelf carcass, desk, chair | R-FURN |
| `3d-source/scripts/props.py` | desk props, glass, cables, plant | R-PROPS |
| `3d-source/scripts/shelf.py` | books, figurines, sign, LED string, pothos | R-SHELF |
| `3d-source/scripts/decor.py` | posters, neon | R-DECOR |
| `3d-source/scripts/tech.py` | monitor, laptop, mic, mouse, headphones | R-TECH |
| `3d-source/scripts/textures/make_posters.mjs` | original poster art via `sharp` | R-DECOR |
| `3d-source/scripts/textures/capture_screens.mjs` | Playwright capture of our own site for screen textures | R-DECOR |

All module files above are present as of 2026-12-08 except `export_atlases.mjs`, which
`bake_export.py:15` references but which is not in the tree. The web runtime (`src/lib/room/`,
`src/pages/room.astro`) is being built by R-WEB in a separate worktree and is not in this checkout.

## 6. Agents and providers actually used

Taken from `docs/3d-room/agent-assignments.md`, which only lists real `delegate_task` launches.

| Provider · model | Where it was used | Brief role |
|---|---|---|
| Claude · Opus 5.5 | leader: architecture, shared helpers, shell, lighting, cameras, bake/export, manifest, final report | Agent 1, Agent 6 |
| Claude · Sonnet 5.5 | `tech.py`; `decor.py` and poster generation | Agent 5, decoration |
| Codex · gpt-6.2-sol (high) | `furniture.py` | Agent 4 |
| Codex · gpt-6.2-astra (high) | `props.py` | Agent 5 |
| Codex · gpt-6.2-sol (xhigh) | web runtime, integration, performance (own worktree) | Agents 7, 8, 9 |
| Antigravity · Gemini 4 Neon (high) | `shelf.py`, and visual judgement on the bookshelf | Agent 5, Agent 3 |
| OpenCode · DeepSeek V4.1 Flash (free) | these research and inventory documents | Agent 2 |

Selection logic, as recorded by the leader: hard `bpy` modelling to the Codex and Sonnet tiers; visual
taste to Gemini Neon, which has image understanding; the largest engineering surface to Sol at xhigh;
documentation to a free model; architecture, lighting, bake and export kept by the leader. No agent is
credited with work it did not hand off.

## 7. Claude Code skills available

Loaded from the environment's skill list; each is used only when the task matches it.

| Skill | Used for here |
|---|---|
| `threejs-fundamentals` | scene, camera, renderer and lifecycle conventions; informs the runtime review |
| `webapp-testing` | Playwright workflows for loading the room, screenshots and console checks |
| `frontend-design` | art direction of the DOM overlay, settings panel and monitor UI |
| `gsap-scrolltrigger` | not used — the room has no scroll-driven animation; listed because it is available |

The environment also offers document, PDF, spreadsheet, deck, citation and research skills. This
project needed none of them beyond these notes, and none were installed.

## 8. Gaps (not available here)

- No KTX2 tooling: no `toktx`, no `basisu` binary. WebP is therefore the practical texture format.
- No `gltfpack` / Meshopt CLI. Draco via the Blender exporter is the available path.
- No discrete GPU, no hardware ray tracing, no GPU profiler beyond Chrome DevTools and Playwright.
- No dedicated image editor or 3D DCC other than Blender.
- No audio assets and no audio authoring tool; ambient sound remains optional and unbuilt.
- No real mobile hardware; mobile behaviour can only be emulated in Playwright.
- No new npm dependency may be added without the leader's approval (`AGENTS.md`).

## 9. Verification commands

```
powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/build_room.py -- --stats out.json
node --version; npm --version
npx playwright --version
```

Versions and paths in this document were read from `package.json`, `node_modules`, the filesystem and
Windows CIM queries on 2026-12-08.
