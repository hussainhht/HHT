# R-FURN — Crimson Room furniture

## Delivery

`3d-source/scripts/furniture.py` builds the desk, ergonomic chair, bookshelf and bins, bed, and window curtains in the `furniture` collection. All final meshes go through `C.finish`. The module uses procedural materials and deterministic textile geometry.

| Meshes | Asset | Bake group | LOD | Interaction |
| --- | --- | --- | --- | --- |
| `furn_desk_top`, `furn_desk_frame` | `desk` | `furniture` | false | |
| `furn_chair_base`, `furn_chair_seat`, `furn_chair_backrest`, `furn_chair_headrest`, `furn_chair_armrests` | `chair` | `furniture` | true | |
| `furn_bookshelf_carcass` | `bookshelf` | `shelf` | false | `bookshelf` |
| `furn_bookshelf_bin_1`, `furn_bookshelf_bin_2` | `bookshelf` | `shelf` | false | |
| `furn_bed_frame`, `furn_bed_mattress`, `furn_bed_duvet`, `furn_bed_pillow_left`, `furn_bed_pillow_right` | `bed` | `furniture` | true | |
| `furn_curtain_left`, `furn_curtain_right`, `furn_curtain_rod` | `curtains` | `shell` | true | |

## Decisions

- The 25 mm desktop ends at the shared `C.DESK_Z = 0.775` m datum. The furniture table lists 0.750 m, the underside height in this build. The desk camera shows the desktop and props seated at the shared datum.
- The bookshelf follows the detailed slot table. Board tops sit at 0.10, 0.45, 0.80, 1.15, 1.50 and 1.95 m. The two bins have hollow felt bodies and webbing pulls.
- The chair turns 20° toward the desktop from (2.45, 2.15), giving the hero camera the rear three-quarter view. Open knit cells let the Cycles light through the back and headrest geometry. LOD decimation can simplify those openings.
- The duvet uses a continuous deformation and plaid mapped in cloth coordinates. The curtain hems clear the sill, and the gathered left panel leaves space around the practical lamp. The optional nightstand was omitted.
