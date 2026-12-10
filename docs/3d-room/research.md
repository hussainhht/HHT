# Crimson Room — research notes (v1)

Notes behind the pipeline that is in this repo. Labels: **verified** (checked in this checkout or
machine, path given), **documented** (official docs, URL given), **unverified** (expected, not checked —
treat as a task). Written 2026-12-08 on `feature/crimson-room`. `src/lib/room/` is owned by R-WEB and was
absent while these notes were written, so runtime rows describe the design agreed in `asset-contract.md`.

## 0. Decisions at a glance

| Question | Decision | Driver |
|---|---|---|
| Authoring | Blender 4.2 LTS headless `bpy`, one Python module per area | reproducible, no GUI dependency |
| Web lighting | Cycles **diffuse** bake, layers `full` + `base` per atlas group | LED colour changes at runtime without re-baking |
| Textures | WebP 512–4096 per group, outside the GLB | browser-native decode, no extra CLI |
| Geometry | Draco through the Blender exporter | ships with Blender and three |
| LOD | Decimate collapse 0.5 / 0.2 plus runtime detail tiers | cheap, keeps silhouettes |
| Renderer | three.js 0.187 vanilla | existing dependency, existing mount code |
| Monitor | `CSS3DRenderer` + same-origin iframe | real DOM, real links, one site |
| R3F / Drei | rejected | no React renderer in the current 3D path |
| WebGPU | optional later, never required | the WebGL path stays the product |

## 1. Blender 4.2 LTS headless

`3d-source/scripts/blender.ps1` resolves the Microsoft Store alias and runs
`blender -b --factory-startup --python-exit-code 1 --python <script>`, passing `--` arguments through; the
CLI form is documented ([command line](https://docs.blender.org/manual/en/4.2/advanced/command_line/arguments.html)).
Two facts learned from running it: the Store launcher swallows stdout, so both drivers tee
`sys.stdout`/`sys.stderr` to `$CRIMSON_LOG` (`build_room.py:118-135`, `bake_export.py:515-533`); and
`--factory-startup` plus `reset_scene()` makes builds independent of user preferences. Both **verified**.
Blender really executed here: preview renders at `3d-source/renders/scratch/` and the first GLB
(§3). **verified**

## 2. Baking

**Why DIFFUSE.** The runtime wants albedo × lighting per texel on a static room. A Cycles DIFFUSE bake with
`pass_filter={DIRECT, INDIRECT, COLOR}` is exactly that product, leaving the browser only to texture-map and
tone-map ([Cycles baking](https://docs.blender.org/manual/en/4.2/render/cycles/baking.html),
[bake operator](https://docs.blender.org/api/4.2/bpy.ops.object.html#bpy.ops.object.bake)); **verified** at
`bake_export.py:195-208` (margin `EXTEND`, 6 px). Not used: AO (not the look target — crimson LED bounce is),
Combined (bakes camera-dependent specular), Selected-to-Active (cage workflow, no gain here).

**Two layers instead of Cycles Light Groups.** Every light carries the custom property
`light_group = led | warm | moon | screen` (`lighting.py:2,28,40`); `set_led()` zeroes the LED lights' energy
and hides LED emissive meshes for the `base` pass (`bake_export.py:150-159`). **verified** That is exact, not
approximate: for fixed geometry and materials, diffuse transport is linear in emitted radiance,

```
full = base + led          (all lights)
base = everything but led
led  = full - base         (reconstructed at runtime)
```

so the remote evaluates `base + (full − base) × ledColour × ledLevel` (`asset-contract.md:49-53`) and colour
and level changes are real. Known gap: only the **diffuse** LED contribution is separable; LED specular comes
from the env map and does not tint. Not fixed in v1.

**UV atlas on a second map.** Per `bake_group` (`shell`, `furniture`, `desk`, `shelf`, `decor`) the script
adds `BakeUV`, smart-projects the group together, averages island scale and packs with margin
(`bake_export.py:110-145`; [`smart_project`](https://docs.blender.org/api/4.2/bpy.ops.uv.html#bpy.ops.uv.smart_project),
[`pack_islands`](https://docs.blender.org/api/4.2/bpy.ops.uv.html)). `UVMap` stays `active_render`, so
image-textured materials keep authored UVs. **verified** Layer order makes UV0 `TEXCOORD_0` and UV1
`TEXCOORD_1` — **documented** exporter behaviour
([glTF manual](https://docs.blender.org/manual/en/4.2/addons/import_export/scene_gltf2.html)) and confirmed in
the first export (§3).

**Precision and denoise.** Bakes are HDR: stored value is `linear / BAKE_SCALE` (4.0), sRGB-encoded to 8 bits
(`bake_export.py:41,276-284`), giving 4× headroom for LED cores and screen glow; the clipped pixel share is
logged per bake (line 287), so `BAKE_SCALE` is tuned from evidence. Denoise runs OpenImageDenoise in a
temporary compositor scene, falling back to the raw bake (`bake_export.py:213-257`). **verified**

First real run, `shell` group only, 21:09 on 2026-12-08: `shell-full.png` 202 KB, p99 0.867, 0.07 % of pixels
clipping at scale 4; `shell-base.png` 1.1 KB and **all zero**. A zero base means no non-LED light reached the
shell in that build, so `base + (full − base) × k` would render black until that pass is fixed. Recorded as a
defect for the leader; bake timings were not captured.

## 3. glTF 2.0 export

Export call `bake_export.py:403-409`, column by column:

| Flag | Reason |
|---|---|
| `export_format="GLB"` | one binary, no sidecars |
| `export_extras=True` | custom properties → glTF `extras` ([spec](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#reference-gltf)); flag **verified**, semantics **documented** |
| `export_image_format="NONE"` | no embedded textures; presets choose atlas sizes |
| `export_texcoords=True` | writes `TEXCOORD_0` (material UVs) and `TEXCOORD_1` (bake atlas) |
| `export_yup=True` | Z-up → Y-up, matching the contract's coordinate note |
| `export_cameras=True`, `export_lights=False` | cameras are contractual; lights are baked |
| Draco on, level 6, pos 14 / normal 10 / texcoord 12 | see below |
| `use_selection=True` | the LOD pass exports a temporary decimated copy per level |

Draco is glTF `KHR_draco_mesh_compression`
([extension](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_draco_mesh_compression/README.md),
[exporter page](https://docs.blender.org/manual/en/4.2/addons/import_export/scene_gltf2.html),
[google.github.io/draco](https://google.github.io/draco/)). It beat `EXT_meshopt_compression` on one criterion:
it is inside the Blender exporter, so there is no `gltfpack` CLI to install, and three ships a matching decoder.
Meshopt decodes faster and handles skinned/morph data better; this scene has neither. The 14/10/12-bit
quantisation has not been compared visually with lower settings — **unverified**.

**First export checked** (`public/models/room/room-lod0.glb`, 37 KB): glTF 2.0 header, generator
`Khronos glTF Blender I/O v4.2.83`, `extensionsUsed` = `KHR_draco_mesh_compression` +
`KHR_materials_emissive_strength`, primitives carrying `TEXCOORD_0` and `TEXCOORD_1` (11 of 18 meshes have
UV1; the emissive and glass ones do not), node `extras` = `{asset, bake_group, lod, emissive, detail, baked}`,
5 cameras, 0 embedded images — geometry and metadata match the contract. **verified**

## 4. LOD

`decimate_copy()` adds a `DECIMATE` modifier in `COLLAPSE` mode and applies it
([Decimate](https://docs.blender.org/manual/en/4.2/modeling/modifiers/generate/decimate.html)). Rules at
`bake_export.py:353-389`: only `lod=True` objects; LOD1 ratio 0.5 above 1500 tris, LOD2 ratio 0.2 above 400;
`detail >= 2` props are dropped from LOD2. Exported node names are swapped so the same object exists in all
three files, which is what lets a preset swap whole GLBs instead of patching nodes. **verified** in code.
`PLANAR` is not used: it suits plate-like hard surface, while the meshes that need reducing here (chair,
bedding, plants, books) are curved and facet visibly. Silhouette retention is a visual check, not a ratio.

First run: all three GLBs are byte-identical (1254 tris) because only the `shell` group existed and no shell
mesh is `lod=True`. The LOD path stays **unverified** until a furniture export runs.

## 5. Textures: WebP now, KTX2 later

WebP decodes natively in every target browser, so the runtime needs no decoder module
([MDN: image formats](https://developer.mozilla.org/en-US/docs/Web/Media/Formats/Image_types)). Variants are
generated with `sharp`, already a dependency (`package.json:43`), so the texture step adds no new tool. The
generator referenced by `bake_export.py:15` (`3d-source/scripts/textures/export_atlases.mjs`) is not in the tree
yet — **unverified**; no WebP exists under `public/textures/room/`.

The price is VRAM, not bytes: a decoded 2048² RGBA8 atlas is ~16 MB plus ~33 % mips however small the WebP is.
KTX2 / Basis uploads GPU-compressed blocks instead
([KHR_texture_basisu](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_texture_basisu/README.md),
[KTX2Loader](https://threejs.org/docs/#examples/en/loaders/KTX2Loader)) but needs a `toktx`/`basisu` build step
that is not installed and a self-hosted transcoder. Decision: ship WebP, keep the `{group}-{layer}-{size}`
manifest pattern stable so a later pass can add `.ktx2` siblings and swap the loader without touching scene
code. Second-order risk: ETC1S bands on smooth baked gradients, which is what a lightmap is.

## 6. three.js 0.187 runtime

`three` 0.187.0 and `@types/three` are pinned (`package.json:44,53`), and every addon needed is in the
installed package: `loaders/{GLTFLoader,DRACOLoader,KTX2Loader}.js`, `renderers/CSS3DRenderer.js`,
`postprocessing/{EffectComposer,UnrealBloomPass,GTAOPass,SMAAPass,FXAAPass,OutputPass}.js`. **verified**

**Loading.** `GLTFLoader` + `DRACOLoader` with `setDecoderPath` at the decoder copied from the installed three
package into `public/draco/` at build time (`asset-contract.md:16`; that folder does not exist yet) — no CDN, no
third-party request ([GLTFLoader](https://threejs.org/docs/#examples/en/loaders/GLTFLoader),
[DRACOLoader](https://threejs.org/docs/#examples/en/loaders/DRACOLoader)). Decode runs in workers, so it does
not block the loop. Order: manifest → chosen LOD → atlases for the preset, with `LoadingManager` for progress
([LoadingManager](https://threejs.org/docs/#api/en/loaders/LoadingManager)).

**Baked diffuse + real-time specular.** MEDIUM and up: `MeshStandardMaterial` with `color` black, `emissiveMap`
= atlas, `emissive` white, `emissiveIntensity` = `bake.scale`, roughness/metalness from the glTF factors
([MeshStandardMaterial](https://threejs.org/docs/#api/en/materials/MeshStandardMaterial)); speculars come from an
`envMap` prefiltered by `PMREMGenerator`, so roughness still blurs reflections with no real lights in the scene
([PMREMGenerator](https://threejs.org/docs/#api/en/extras/PMREMGenerator)). On LOW the atlas becomes
`MeshBasicMaterial.map`. Two notes for R-WEB:

- `base + (full − base) × k` needs a second sampler in the emissive path, and `MeshStandardMaterial` has one
  `emissiveMap` slot: patch `emissivemap_fragment` via `onBeforeCompile`, or bake a `led` difference atlas and
  add it (same unit count, one less subtraction).
- Emissive above 1.0 is what lets bloom catch the LEDs, so `BAKE_SCALE` must stay above the bloom threshold and
  tone mapping stays `AgXToneMapping` (present in 0.187, **verified** in `build/three.module.js`; matches
  Blender's AgX look).

Normal maps are **not** in v1: `flat_export_material` (`bake_export.py:300-340`) flattens materials to PBR
factors, so micro-detail comes from bevels and the bake; adding them later costs a `normalMap` slot and a
non-colour atlas the current sizes do not budget.

**Post.** `RenderPass` → `GTAOPass` → `UnrealBloomPass` → `SMAAPass` or `FXAAPass` → `OutputPass` (tone map and
colour space) ([EffectComposer](https://threejs.org/docs/#examples/en/postprocessing/EffectComposer),
[GTAOPass](https://threejs.org/docs/#examples/en/postprocessing/GTAOPass),
[UnrealBloomPass](https://threejs.org/docs/#examples/en/postprocessing/UnrealBloomPass),
[SMAAPass](https://threejs.org/docs/#examples/en/postprocessing/SMAAPass)). Both AA passes are self-contained in
0.187 — `SMAAPass` no longer fetches area/search textures, `FXAAPass` is a thin `ShaderPass` — **verified** by
reading them, which matters because an AA pass fetching from a CDN would break the no-third-party rule. MSAA on
the composer target (`samples: 4`) is the cheap desktop option; GTAO and bloom are off on LOW.

**Monitor: CSS3D + iframe.** `CSS3DRenderer` draws DOM through CSS transforms in the same scene, stacked over the
WebGL canvas with shared camera updates
([CSS3DRenderer](https://threejs.org/docs/#examples/en/renderers/CSS3DRenderer)). A same-origin iframe on the real
portfolio route gives real links, scrolling, keyboard access and the résumé download without a second
implementation, which a rendered texture cannot. An `?embed` guard stops recursion; at distance the screen shows
`screen-monitor-*.webp`, near focus the CSS3D object keeps text at device resolution. Rejected: projected DOM
overlay (drifts under orbit, no occlusion), Drei `<Html>` (needs R3F), canvas-only screen (no real links).

**Controls.** `OrbitControls` with `enableDamping`, clamped `minDistance`/`maxDistance`, polar/azimuth limits and
a target inside the manifest `bounds` box
([OrbitControls](https://threejs.org/docs/#examples/en/controls/OrbitControls)). It has no collision, so walls are
respected by clamping target and distance, not raycasts. Camera moves tween with GSAP (`package.json:40`),
collapsed to a jump under `prefers-reduced-motion`
([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)).

## 7. Why not React Three Fiber

R3F + Drei would add a renderer, a reconciler and a second component model to a 3D path that is already vanilla
three mounted by `src/lib/three/mount.ts` (**verified**: `demo-scene.ts` imports `three` directly). React exists
only for Astro islands. Nothing the room needs — one canvas, imperative loading, explicit GPU disposal, one
iframe — gains from reconciliation, and the `<Html>` advantage is covered by 6. The brief forbids a new
frontend framework without justification; this is that justification.

## 8. WebGPU

`WebGPURenderer` exists in 0.187 and would allow compute passes and node materials
([WebGPURenderer](https://threejs.org/docs/#api/en/renderers/WebGPURenderer)). Not enabled: WebGL is the reliable
path the brief asks for, and a second backend doubles the visual-testing surface for a look that is already baked.

## 9. Performance practice

Targets: ~60 fps desktop, stable 30 fps on weak devices, 3–8 MB initial LOW payload, ≤ 450k triangles at LOD0
(`art-direction.md:132`). Already in the repo and meant to be reused (**verified**):

- DPR policy `min(devicePixelRatio, 1.75)` desktop / `1.25` coarse pointer (`src/lib/three/dpr.ts`;
  [MDN: devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio)).
- `mountLazyScene`: `IntersectionObserver` (200 px margin), `visibilitychange`, `ResizeObserver`, `pagehide`
  teardown, reduced-motion single frame, poster fallback without WebGL (`src/lib/three/mount.ts`;
  [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API),
  [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver)).
- `disposeObject3D` walks geometry, materials and textures and disposes them (`src/lib/three/dispose.ts`;
  [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)).
- `hasWebGL()` probes WebGL2/WebGL1 once and releases the probe context via `WEBGL_lose_context`.

Still to add in the room runtime: a frame cap over `requestAnimationFrame`
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)); an AUTO preset that steps
render scale from measured frame times and then stops adjusting; `renderer.info` counters behind the optional
overlay ([WebGLRenderer](https://threejs.org/docs/#api/en/renderers/WebGLRenderer)); and context-loss handling —
`webglcontextlost` → `preventDefault()` + pause, `webglcontextrestored` → rebuild
([lost](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event),
[restored](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextrestored_event)).
Allocations, draw calls and GPU memory are **unmeasured**; reportable numbers must come from `renderer.info` in a
real browser session.

## 10. Licences

| Item | Licence | Note |
|---|---|---|
| three.js | MIT ([LICENSE](https://github.com/mrdoob/three.js/blob/dev/LICENSE)) | runtime and addons |
| Draco decoder | Apache-2.0 ([LICENSE](https://github.com/google/draco/blob/main/LICENSE), [project](https://google.github.io/draco/)) | JS/WASM copied from the installed three package into `public/draco/`; nothing downloaded |
| Blender | GPL-2.0-or-later, program only ([blender.org](https://www.blender.org/about/license/)) | output assets are the creator's own; `.blend` and GLBs are ours. The page returned HTTP 403 to this agent's fetch, so that sentence is **unverified** by direct read |
| Basis Universal / KTX2 | Apache-2.0 ([repo](https://github.com/BinomialLLC/basis_universal)) | unused today; listed for the future upgrade |
| Fonts | site UI fonts are `@fontsource`, OFL-1.1 except `luckiest-guy` (Apache-2.0), read from each installed `package.json` (**verified**) | no font file is used in a texture: poster lettering is an original geometric stroke alphabet drawn as SVG paths (`3d-source/scripts/textures/make_posters.mjs:6-7`) |
| Textures | all original | atlases baked here; posters generated by script; screens captured from our own site with Playwright (`capture_screens.mjs`); city exterior procedural. No third-party texture or image downloaded |

The content substitutions in `art-direction.md:10-14` (no anime frames, brand marks, real book covers or character likeness) are an authorship issue, not a licence one, owned by art direction and decor.

## 11. Open items

1. `shell-base` baked black — no non-LED light reached the shell; fix before runtime LED mixing.
2. Blender version string: the Store launcher prints nothing, so `4.2.23` is reported, not read.
3. Cycles HIP on the Radeon iGPU: `--device HIP` exists (`build_room.py:11`); whether the iGPU is listed is untested.
4. Full-group bake and export: only `shell` has been baked; furniture, desk, shelf and decor are pending.
5. `export_atlases.mjs` is referenced but absent; no WebP variants exist yet.
6. Bake times, packed sizes, draw calls, fps: none measured; LOD silhouettes not compared.
7. The `base + (full − base) × k` shader patch is designed, not implemented here.
