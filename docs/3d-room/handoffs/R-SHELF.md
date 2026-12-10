# Handoff — R-SHELF (Bookshelf Contents)

- **Status:** Complete & visually verified (standalone, with `furniture`, and integrated with all 8 room modules)
- **Owned files created:**
  - `3d-source/scripts/shelf.py`
  - `docs/3d-room/handoffs/R-SHELF.md`
  - `docs/3d-room/renders/R-SHELF-cam_shelf.png` (960×540, 28 samples)
  - `docs/3d-room/renders/R-SHELF-cam_hero.png` (960×540, 28 samples, full 8-module room)
  - `docs/3d-room/renders/R-SHELF-full_elevation.png` (960×540, 24 samples, full-height inspection)

## Object List (Collection: `shelf`, 13 mesh objects)

| Object Name | `asset` | `bake_group` | `lod` | `emissive` | `interact` | Placement & Description |
|---|---|---|---|---|---|---|
| `prop_shelf_books` | `books` | `shelf` | `True` | `False` | *(unset)* | 41 hardcover books (rounded spines, hinge grooves, recessed procedural-lined page blocks, generic foil/colour spine bands) + 1 steel L-bookend across levels z 0.45 (4-book horizontal stack + 3 leaning, x 1.35–1.77), z 0.80 (6 upright + 4 leaning, x 1.45–1.77), z 1.15 (11 standing + L-bookend, x 1.03–1.45), z 1.50 (9 upright + 4 leaning, x 1.28–1.77) |
| `prop_shelf_sign_base` | `shelf_sign` | `shelf` | `True` | `False` | *(unset)* | Level z 0.80, x 1.055–1.385, y 3.21. Chamfered anodized matte-black LED base with slot collar |
| `prop_shelf_sign_acrylic` | `shelf_sign` | `shelf` | `False` | `False` | *(unset)* | Level z 0.80, x 1.07–1.37, y 3.21. Clear bevelled PMMA plate with rounded top corners |
| `led_shelf_sign` | `shelf_sign` | `shelf` | `False` | `True` | *(unset)* | Glowing crimson (`#ff1a2e`) etched HHT monogram (`C.monogram`), `"HHT"` + `"THE CRIMSON ARCHITECT"` text meshes, edge-lit perimeter rim, and slot bar. `interact` intentionally unset |
| `prop_shelf_figurine_fox` | `figurine_fox` | `shelf` | `True` | `False` | *(unset)* | Level z 1.15, x 1.62, y 3.20. Original geometric low-poly origami fox in satin crimson/cream vinyl with glossy obsidian eyes/nose on bevelled black plinth with titanium ring |
| `prop_shelf_figurine_robot` | `figurine_robot` | `shelf` | `True` | `False` | *(unset)* | Level z 1.50, x 1.12, y 3.20. Original retro vinyl robot ("CRIMSON-BOT") with ivory CRT head, glossy dark visor, waving arm, crimson torso with chest panel, antenna, and plinth |
| `prop_shelf_pot` | `pothos` | `shelf` | `True` | `False` | *(unset)* | Top z 1.95, x 1.10, y 3.20. Fluted matte charcoal ceramic pot, saucer, and domed potting soil |
| `prop_shelf_plant` | `pothos` | `shelf` | `True` | `False` | *(unset)* | 7 curved vines + ~120 cupped heart-shaped pothos leaves (`use_backface_culling=False` for double-sided glTF) with crown canopy and left-side trailing vines down to z ≈ 0.88 (x 0.84–1.00) |
| `prop_shelf_orb_base` | `orb_lamp` | `shelf` | `True` | `False` | *(unset)* | Top z 1.95, x 1.45, y 3.20. Stepped matte-black/brass pedestal + 3 open tilted architectural meridian rings around the orb |
| `led_shelf_orb` | `orb_lamp` | `shelf` | `False` | `True` | *(unset)* | Top z 1.95, x 1.45, y 3.20, z_center 2.046. Glowing mottled ruby-crimson frosted glass orb (`r = 0.070 m`) |
| `prop_shelf_boxes` | `storage_boxes` | `shelf` | `True` | `False` | *(unset)* | Top z 1.95, x 1.675, y 3.22. Two stacked archival linen boxes (charcoal + oxblood) with overhanging lids, metallic label frames, and ivory index cards |
| `prop_shelf_led_wire` | `led_string` | `shelf` | `True` | `False` | *(unset)* | Thin dark-copper wire (`r = 0.00085 m`) draped along top front edge (x 1.06→1.802, y 3.072, 3 catenary sags) and down right front edge (x ≈ 1.806, z 1.94→0.20) |
| `led_string` | `led_string` | `shelf` | `False` | `True` | *(unset)* | 60 warm-crimson emissive LED beads (`#ff1c2c`) evenly sampled along the fairy-wire spline |

All custom materials are prefixed with `shelf_`. No copyrighted titles, brands, logos (aside from HHT monogram), or recognisable characters were used.

## Triangle Budget & Verification (`--stats`)

- **`shelf` collection total (LOD0):** **32,276 triangles** (budget: `≤ 80,000` — 40.3% of budget).
- **Standalone test** (`room_shell,shelf,lighting,cameras`): `33,530` tris, `31` objects, `1.6s`, 0 errors (`3d-source/renders/scratch/shelf-standalone.json`).
- **Shelf + carcass test** (`room_shell,furniture,shelf,lighting,cameras --keep-going`): `168,854` tris, `49` objects, `cam_shelf` rendered cleanly (`3d-source/renders/scratch/shelf-final.json`).
- **Full-room integration test** (all 8 modules: `room_shell,furniture,tech,props,shelf,decor,lighting,cameras --keep-going`): `314,320` tris (`shelf`: 32,276), `109` objects, 0 errors; verified zero collisions with `furniture.py` carcass/bins, `tech.py` headphones on z 0.45 left, and `decor.py` neon sign (`3d-source/renders/scratch/shelf-all-modules.json`).

## Key Decisions & Iterative Visual Fixes

1. **Multi-material `bmesh` preservation (`_mesh_with_mats`):** First render revealed that calling `C.mesh_object()` followed by `C.assign_slots()` caused Blender 4.2 to clamp all `bmesh` face `material_index` values to `0` during `bm.to_mesh()` because the target mesh had zero material slots at conversion time. Fixed locally by appending material slots to the new `bpy.types.Mesh` before calling `bm.to_mesh(me)`.
2. **Stale `matrix_world` workaround (`_finish`):** Second render revealed that `prop_shelf_figurine_robot` and `led_shelf_orb` were baked at the world origin `(0, 0, 0)` because `C.finish()` calls `apply_transform()`, which reads `obj.matrix_world` without updating the view layer first (modifier-free objects or transforms applied after `C.join()` still had `Identity(4)`). Fixed locally with `_finish()` calling `bpy.context.view_layer.update()` before `C.finish()`.
3. **WebGL bake compatibility for emissives:** Made `led_shelf_orb` the outer glowing sphere embraced by open metallic orbital rings (rather than enclosing an emissive core inside an opaque-when-baked outer glass shell), and placed `led_shelf_sign` etched text flush on the front `-Y` face of the clear acrylic plate.
4. **Legibility & tonal tuning:** Iterated acrylic sign subtitle to regular-weight `segoeui.ttf` with wider character tracking (`1.12`) and balanced emission (`6.8`) so `"THE CRIMSON ARCHITECT"` stays readable without AgX bloom merge; darkened orb ramp to rich ruby-crimson so mottled texture holds under AgX Punchy.

## Known Issues / Notes for Leader

- **`common.py` bug (not edited per rules):** `common.apply_transform()` (lines 216–222) copies `obj.matrix_world` without calling `bpy.context.view_layer.update()` first. For any mesh object without modifiers (e.g., `C.sphere()`, `C.plane()`, or objects moved after `C.join()`), `apply_transform()` silently discards `obj.location`/`rotation_euler` unless a depsgraph evaluation happened in between. Adding `bpy.context.view_layer.update()` at the start of `apply_transform()` in `common.py` will protect all modules.
- **No temporary objects remain:** The temporary inspection camera `cam_dbg_shelf` was removed prior to the final builds and renders.
