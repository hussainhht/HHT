# Asset contract

What the Blender export promises to the website. `src/lib/room/manifest.ts` checks it when the room loads.

## Files

| File | Content |
| --- | --- |
| `public/models/room/manifest.json` | Version 2. Cameras, interactions, rigs, light scales, texture sizes |
| `public/models/room/room-lod{0,1,2}.glb` | Same objects at three detail levels, Draco compressed |
| `public/textures/room/{shell,desk,shelf}-{day,led,lamp}-{size}.webp` | Lightmaps, one grey image per light layer |
| `public/textures/room/surface-{name}-{size}.webp` | Colour, normal and print textures |
| `public/textures/room/screen-*.webp` | Captures of the real site for the laptop, monitor and tablet |

## Light

- Light is stored without surface colour as `sqrt(light / scale)`. `scale` is in the manifest, per group and layer.
- `shell`, `desk` and `shelf` use lightmaps on the second UV set.
- `chair` and `decor` keep light on their vertices in `COLOR_0`: red is `day`, green is `led`, blue is `lamp`.
- The website multiplies each layer by its colour and level and adds them. No lights are calculated at run time.

## Objects

- Material extras name the textures: `map`, `nrm`, `ns`, `cutout`, `screen`, `glass`.
- Object extras: `interact` (what a click opens), `rig` (`desk` or `chair`), `detail` (can be hidden on low settings).
- An object that moves must have its own `rig`. `chair.base` has none, so it stays put while the seat turns.

## Rule that is easy to break

Light only fits the exact mesh it was baked on, and building the scene twice does not give the same vertex order. After any `assemble.py` run, bake all groups again. `export.py` stops with an error if the light and the mesh do not match.
