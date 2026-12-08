# R-DECOR — branding and wall decoration

**Status:** complete. Branch `feature/crimson-room`. I made no git changes (the leader's checkpoint `38ee1d9` already contains the module, script and posters; this handoff and `R-DECOR-hero.png` are newer).

## Files

- `3d-source/scripts/decor.py`
- `3d-source/scripts/textures/make_posters.mjs`
- `3d-source/textures/posters/poster_{hht,topo,build}.png` (1600 × 2400)

Regenerate the posters from the repo root (uses the installed `sharp`, no install needed):

```
node 3d-source/scripts/textures/make_posters.mjs
```

**Licence:** the artwork is original and uses **no fonts**. The lettering is a geometric alphabet drawn as SVG strokes inside the script. The topographic poster is marching squares over seeded noise (seed 1907). The monogram uses the rectangles from `Monogram.astro`. Output is deterministic by construction (no clock, no `Math.random`).

## Objects (7,382 triangles, budget 30k)

| Object | asset | Notes |
|---|---|---|
| `decor_poster_hht`, `_topo`, `_build` | posters | interact=posters. Frame, bevel-cut mat and print joined into one mesh each; x 2.35 / 2.85 / 3.35, z 1.95 |
| `neon_tube_lintel`, `neon_tube_facade` | neon_sign | interact=neon, emissive |
| `decor_neon_plate` | neon_sign | interact=neon. Clear acrylic (alpha), so `bake_export` treats it as glass |
| `decor_neon_hardware`, `decor_neon_cable` | neon_sign | Standoffs, tube clips, electrode boots, cable behind the bookshelf |
| `decor_wall_clock` | clock | Right wall, y 2.42, z 1.80 |

All use `bake_group=decor`. A decor-only GLB export confirmed the extras and `TEXCOORD_0` on every object. I did not run the bake.

## Decisions

- **No poster glass.** A coat on the print gives the acrylic sheen without a pane that would affect the bake.
- **Neon centre z 2.34, not 2.2,** so it clears the orb lamp and boxes on the bookshelf (up to z 2.14). Plate spans z 2.10–2.58; the cove is at 2.64.
- **Neon material:** emission strength falls off from the facing centre to the silhouette (hot core, crimson rim). The colour is constant, so export keeps it. `bake_export` reads the default strength (6.0), and the web tube will be flat, without the core/rim falloff.
- Poster aperture is 0.30 × 0.45 (2:3, matching the PNGs) inside the 0.40 × 0.55 frame.

## Verification

- Viewed the poster PNGs: text renders correctly.
- Final run with all modules and `--keep-going`: no failures, 315,280 triangles total.
- `docs/3d-room/renders/R-DECOR-{hero,posters,neon}.png`. The two close-ups used a temporary camera that is now removed.
- Scratch renders: `3d-source/renders/scratch/decor-*.png`.

## Known issues / for the leader

1. **`cam_desk` does not show the posters.** Its top edge reaches about z 1.38 at the back wall; posters start at 1.675.
2. The current `cam_hero` shows the posters and neon but not the clock.
3. Posters reach the web only through the decor atlas (images are not embedded in the GLB). Check small text after the bake; "ALWAYS BUILDING…" will likely be unreadable below 4096.
4. Cycles renders have no bloom. Any extra neon halo needs bloom in the compositor or web runtime.

### Bugs in `common.py` (re-checked in Blender, not edited)

- `plane()` creates **no UV layer**: `calc_uvs=True` does nothing without an existing layer. `room_shell`'s city material reads UVs from such a plane, so check it.
- `monogram()` is **off-centre**: after `join` the origin is the first pillar's, then `obj.location` is overwritten. At height 0.52 the offset is (+0.19, +0.05) in the mark's local plane. Other modules using it should check placement.
- `ensure_uv()` **fails headless**: `mesh.select_all.poll()` context error.
