# Crimson Room — Blender → web asset contract (v1)

This is the interface between the Blender pipeline (`3d-source/scripts/`) and the web runtime (`src/lib/room/`).
Whichever side changes it updates this file in the same commit.

## Files (public, shipped)

```
public/models/room/manifest.json          # index; the runtime reads ONLY this first
public/models/room/room-lod0.glb          # full detail   (Draco-compressed geometry)
public/models/room/room-lod1.glb          # medium        (same object names, decimated where lod=true)
public/models/room/room-lod2.glb          # low           (aggressive decimation, small props dropped)
public/textures/room/{group}-{layer}-{size}.webp   # baked lighting atlases (see below)
public/textures/room/screen-monitor-{size}.webp    # distance texture of the real portfolio home (our own site)
public/textures/room/screen-laptop-{size}.webp     # distance texture for the laptop (our own GitHub-style UI capture)
public/textures/room/exterior-city-1024.webp       # baked procedural night-city skyline outside the window
public/draco/                              # three/examples DRACO decoder (gltf/) copied at build time
public/previews/room/poster-{w}.webp       # static poster image for fallbacks / loading screen / OG
```

The GLBs embed **no large textures**. Baked atlases are separate files, so a quality preset only downloads the sizes it uses.

## Coordinates

- Blender is Z-up in metres. The glTF exporter writes Y-up: Blender `(x, y, z)` → three `(x, z, -y)`.
- The room interior spans x 0→3.6, y(three) 0→2.7, z(three) 0→−3.4. The back wall is at z = −3.4.

## Mesh conventions inside the GLB

Every exported mesh has glTF `extras` (`object.userData` in three):

| key | type | meaning |
|---|---|---|
| `asset` | string | Logical asset (`desk`, `chair`, `monitor`, …). Used by the manifest and analytics |
| `bake_group` | string | Atlas group: `shell`, `furniture`, `desk`, `shelf`, `decor` |
| `lod` | bool | Whether LOD1/LOD2 decimated it |
| `interact` | string? | Interaction id (see below) |
| `emissive` | bool? | Stays real-time emissive (LEDs, neon, screens, city). Not baked |

- **UV0 (`uv`)**: material UVs. **UV1 (`uv1`)**: bake-atlas UVs for the object's `bake_group`. Non-emissive meshes always have UV1 after the bake step.
- glTF materials keep their PBR factors (baseColor, roughness, metalness). The runtime uses roughness and metalness for the **real-time specular layer**. Diffuse lighting comes from the bake.
- Special object names:
  - `monitor_screen`: the 16:9 display surface. UV0 spans 0–1 over the visible panel.
  - `laptop_screen`: the same for the laptop.
  - `mouse_led`, `neon_*`, `led_*`, `light_cove_strip_*`, `light_desk_strip`: emissive.
- Cameras `cam_hero`, `cam_desk`, `cam_monitor`, `cam_shelf` and `cam_overview` are exported as glTF cameras and also listed in the manifest.

## Baked lighting

- `layer`:
  - `full`: every light (LED crimson + warm + moon + screen glow).
  - `base`: every light except the `led` group.
  - The runtime's lighting remote reconstructs `base + (full − base) × ledColor × ledLevel`, so LED colour and brightness change for real without re-baking.
  - `crimson` (the baked colour) uses the LED share unchanged. For any other colour the runtime takes that share's strongest channel as its intensity and multiplies it by the chosen colour, because a crimson bake holds almost no green or blue.
- The ambient slider multiplies `base`.
- `size`: 512 | 1024 | 2048 | 4096, as listed per group in the manifest.
- Content: Cycles **diffuse** bake (direct + indirect + colour), so albedo × lighting. Scale: `bake.scale` in the manifest. Store `value / scale`, sRGB-encoded 8-bit WebP. The runtime multiplies back by `scale`, then tone-maps with `NeutralToneMapping` (Blender renders use Khronos PBR Neutral at −0.5 EV, so the browser matches).
- Runtime material for baked meshes. On MEDIUM and above: `MeshStandardMaterial` with `color` black, `emissiveMap` = the baked atlas on channel 1, `emissive` white, `emissiveIntensity` = scale, roughness and metalness from glTF, and `envMap` for speculars. On LOW: `MeshBasicMaterial` with `map` = the baked atlas.

## manifest.json (shape)

```jsonc
{
  "version": 1,
  "generated": "2026-12-08T…Z",
  "lods": { "0": { "file": "room-lod0.glb", "bytes": 0, "triangles": 0 }, "1": {…}, "2": {…} },
  "bake": {
    "scale": 4.0,
    "layers": ["full", "base"],
    "groups": { "shell": { "sizes": [512, 1024, 2048, 4096] }, "furniture": {…}, "desk": {…}, "shelf": {…}, "decor": {…} },
    "pattern": "textures/room/{group}-{layer}-{size}.webp"
  },
  "screens": {
    "monitor": { "object": "monitor_screen", "aspect": 1.7778, "textures": { "1024": "textures/room/screen-monitor-1024.webp", "2048": "…" } },
    "laptop":  { "object": "laptop_screen",  "aspect": 1.6,    "textures": { "1024": "…" } }
  },
  "cameras": { "cam_hero": { "position": [x, y, z], "target": [x, y, z], "fov": 0 }, … },   // three coords, vertical fov in degrees
  "leds": { "color": "#ff1a2e" },
  "tone": { "mapping": "neutral", "exposure": 0.7071 },   // renderer.toneMapping = NeutralToneMapping; toneMappingExposure

  "interactions": [
    { "id": "monitor", "label": "Portfolio monitor", "objects": ["monitor_screen", "…"] }
  ],
  "bounds": { "min": [0.15, 0.15, -3.25], "max": [3.45, 2.5, -0.15] }   // camera-safe box in three coords
}
```

## Interaction ids

| id | Meaning |
|---|---|
| `monitor` | The portfolio. Fly to `cam_monitor`, then the interactive DOM overlay |
| `laptop` | GitHub and development activity |
| `bookshelf` | Education and technical knowledge |
| `notebook` | About |
| `resume` | Download the public CV (`/cv/Hussain-Ali-Hassan-CV.pdf` via `withBase`) |
| `posters` | Projects and achievements |
| `remote` | Lighting control |
| `headphones` | Optional ambient audio; off by default |
| `neon` | Brand easter egg. Optional |
| `lightcube` | Easter egg. Optional |
