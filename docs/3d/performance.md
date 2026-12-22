# Performance

Measured on 2026-12-22 on the production build with `3d-source/real-room/measure.mjs`. Computer: Ryzen 7 5700U with its built-in AMD Radeon graphics, 1440 × 900 window. The page reported no errors in any run. Raw numbers: `after/metrics.json`, `after/metrics-first-visit.json`, and `baseline/before-metrics.json` for the previous room.

## Result against the targets

| Target | Result |
| --- | --- |
| 60 fps on desktop | Met on LOW, MEDIUM and HIGH while the camera moves. **Not met on ULTRA (38 fps)** |
| At least 30 fps on mobile | Met on a phone profile with the processor slowed 4 times: 59 fps while moving. **No real phone was tested** |
| Light first page | The room page loads a poster only. Nothing 3D downloads until the visitor enters |

A first visit picks its preset itself. This computer gets MEDIUM, the phone profile gets LOW. ULTRA is only used when a visitor chooses it.

## What a first visitor gets

| Profile | Preset chosen | Ready after | Moving |
| --- | --- | --- | --- |
| Desktop | MEDIUM | 3.3 s | 60 fps |
| Phone profile, processor 4× slower, 9 Mbit/s | LOW | 4.4 s | 59 fps |

## Previous room and new room

Draw calls and triangles are for the opening view. Frame rates of the previous room were read from its on-screen counter, standing still. The new ones are measured frame times while the camera is dragged. LOW limits itself to 30 rendered frames per second on purpose, in both rooms.

| Preset | Frames per second, before → after | Draw calls | Triangles | Download |
| --- | --- | --- | --- | --- |
| LOW | 30 → 30 | 216 → 91 | 71 k → 53 k | 1.4 → 1.6 MB |
| MEDIUM | 60 → 60 | 266 → 120 | 171 k → 126 k | 2.8 → 3.4 MB |
| HIGH | 60 → 60 | 544 → 237 | 650 k → 486 k | 3.8 → 4.9 MB |
| ULTRA | 55 → 38 | 541 → 238 | 650 k → 480 k | 3.8 → 4.9 MB |

Each preset also downloads the geometry decoder once (0.2 MB), as before.

## Where the new room is worse

- **ULTRA is slower.** Its many surfaces now have relief, gloss and room reflections, computed for every pixel at 1.15× resolution with 4× smoothing. Built-in graphics cannot keep up.
- **It takes longer to appear.** The previous room was ready after 2.2 s on this computer, the new one after 3.3 s. The real materials need more shaders and larger textures.
- **It downloads about 0.2 to 1.1 MB more**, depending on the preset.

## What keeps it fast

- All room light is baked. No light or shadow is calculated live, so switching modes only changes three numbers.
- Meshes with the same material and moving part are joined, which more than halves the draw calls.
- Three versions of the model. Small parts are left out of the lower ones.
- Shaders are requested together, so the graphics driver builds them side by side. Before this change the page froze for 3 s while they were built one by one, and a desktop first visit took 4.7 s.
- Work that does not need the model, and texture uploads, happen while the model downloads. This saves another 0.7 s at 20 Mbit/s.
- When frames get slow, resolution drops first and then the preset.
- Rendering stops when the room is off screen or the tab is hidden.

## Measure again

```
npm run build && npx astro preview --port 4480
node 3d-source/real-room/measure.mjs http://localhost:4480 docs/3d/after/metrics-first-visit.json auto
node 3d-source/real-room/measure.mjs http://localhost:4480 docs/3d/after/metrics.json
```

Close other programs first. Blender or a test run in the background makes the numbers worse.
