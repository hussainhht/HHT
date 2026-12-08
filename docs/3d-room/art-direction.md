# Crimson Room — art direction and layout spec (v1)

Source of truth for every Blender module. Units: **metres**. Blender is **Z-up**; glTF export converts to Y-up.

References (private, gitignored, never shipped): `3d-source/references/private/`
- `01-real-workspace.png`: the owner's real desk. Gives the scale, the object types and the mood.
- `02-crimson-room-concept.png`: the main composition target.
- `03-concept-collage.png`: alternative concept angles.

Copyright substitutions. These are mandatory.
- Anime on the monitor and laptop is replaced by our own portfolio screenshot, or original UI.
- The Luffy-style figure and any recognisable character becomes original abstract figurines: a low-poly robot, a geometric bust, a small cube creature.
- Real book covers ("Coding Interview", etc.) become plain or generic spines. Titles are original and neutral, or have no text.
- Brands on devices (monitor logo, laptop logo, cola) are removed. The drink is a generic dark beverage.

## Room shell

| Element | Spec |
|---|---|
| Floor | x 0 → 3.6, y 0 → 3.4, z = 0. Warm dark wood or vinyl planks, 0.18 m wide, running along y |
| Walls | Left x=0, right x=3.6, back y=3.4, front y=0, all 0.1 m thick and built outward. Matte white paint (albedo ≈ 0.8). The red comes from the light, not the paint |
| Ceiling | z = 2.7, white. A recessed LED cove channel 0.08 m wide around the perimeter, 0.05 m below the ceiling |
| Skirting | 0.08 m tall and 0.012 m deep, white satin |
| Window | Left wall, centre y = 1.55. Opening y 0.95 → 2.15 (1.2 m wide), z 0.95 → 2.15. Dark aluminium frame 0.05 m with one vertical mullion. A 0.22 m deep sill at z 0.95 |
| Curtains | Two dark-burgundy velvet panels hanging from a rod at z 2.35, y 0.75 → 2.35. Gathered folds are modelled with sine displacement. The left panel is mostly drawn back |
| Exterior | A plane 6 m outside the window showing a night city: dark buildings with sparse warm lit windows and a deep blue-black sky. Emissive, original and procedural |
| Door | Front wall (y=0), x 2.6 → 3.5, closed. Only visible in orbit |

## Furniture

| Object | Placement and dimensions |
|---|---|
| Bed | Against the left wall, under and in front of the window. x 0.0 → 0.95, y 0.05 → 2.05. Frame top z 0.32, mattress top z 0.55. Dark charcoal plaid duvet with real cloth-like folds (or sculpted displacement), 2 pillows, wooden or dark frame |
| Bookshelf | White, against the back wall. x 1.0 → 1.8, y 3.08 → 3.38 (0.30 deep), height 1.95. Six levels: z 0.0 plinth, then shelves at 0.10, 0.45, 0.80, 1.15, 1.50, 1.85 (top), board 0.018 thick. The lower cubby holds two dark storage bins |
| Desk | Black matte laminate on a black steel frame. x 1.9 → 3.55, y 2.70 → 3.38 (0.68 deep). Top surface z 0.75, top 0.025 thick. Legs are 0.05 square, set 0.04 inside the corners, with a back crossbar |
| Chair | Black mesh ergonomic chair with a headrest, at about (2.45, 2.15), rotated 20° towards the camera. Seat z 0.48, back up to z 1.25, 5-star base with castors, armrests |
| Side table / nightstand | Optional: x 0.0 → 0.4, y 2.1 → 2.5, top z 0.55 |

## Desk set (desktop z = 0.775)

| Object | Placement |
|---|---|
| Desk mat | Black, 0.90 × 0.40 × 0.003, centre (2.55, 3.0). Small tone-on-tone "H" monogram, bottom right |
| Monitor | 27" 16:9, panel 0.62 × 0.37 × 0.025, bezel 0.008. Centre (3.0, 3.25, 1.18), facing −y. **The screen mesh is a separate object named `monitor_screen` with UVs 0–1 covering the visible panel** |
| Monitor arm | Clamp at the back edge (3.35, 3.36), pole 0.35, two arm segments, VESA plate |
| Laptop | 0.31 × 0.22 base, lid open 110°. Centre (2.35, 3.05), rotated −8°. Separate object `laptop_screen` with UVs 0–1 |
| Microphone | Desk stand with a boom arm. Base at (2.0, 2.95), cylindrical dynamic-mic head about 0.17 long, pointing towards the chair |
| Mouse | (2.85, 2.86). Black, about 0.12 × 0.065 × 0.04, with a red LED strip around the base. Emissive part named `mouse_led` |
| Glass | Tall tumbler, r 0.038, h 0.15, at (2.30, 2.82) on a round black coaster with an H logo. Dark cola liquid (volume absorption), 5 ice cubes, white bendy straw |
| Headphones | Over-ear, on a stand on the bookshelf's second level. Matte black with leather cushions |
| Remotes | Two: a dark TV remote at (3.25, 2.85) rotated 15°, and a white AC remote at (3.42, 2.80) |
| Notebook | A5 hardcover, black, embossed red "HH" mark with "THE CRIMSON ARCHITECT". At (3.05, 2.86) rotated −10°, with a pen on top |
| Pen cup | Black mesh cylinder at (3.45, 3.25) holding 5 pens |
| Light cube | 0.09 cube, frosted acrylic, red emissive "HH" logo, at (3.30, 3.22) |
| Cables | A power brick at (3.3, 3.3) on the desk; 3–4 curved cables (bezier with bevel) from the laptop, monitor and brick down behind the desk |
| Snack packets | 2 crumpled foil packets near the laptop. Optional. Original colours, no logos |
| Plant | Pot on the right of the desk (3.52, 3.15), or a floor plant at the corner (3.45, 3.2, 0). Broad leaves |

## Bookshelf geometry and slot allocation (to avoid collisions between modules)

- Carcass (furniture.py): side panels 0.018 thick at x 1.000–1.018 and 1.782–1.800, so the inner width is 1.018 → 1.782. The back panel is 0.008 thick at y 3.372–3.380. The front edge is at y = 3.08.
- Board **top surfaces** (where objects stand) are at z **0.10, 0.45, 0.80, 1.15, 1.50**. The carcass top is at **1.95** and is open for decor. Boards are 0.018 thick, below each listed top.

| Level (top z) | Owner → contents (x ranges) |
|---|---|
| 0.10 (bottom cubby) | furniture.py → two fabric storage bins, x 1.03–1.39 and 1.41–1.77 |
| 0.45 | tech.py → headphones on a stand at x ≈ 1.17. shelf.py → a horizontal book stack plus 3 leaning books, x 1.35–1.77 |
| 0.80 | shelf.py → acrylic HHT sign x 1.04–1.40, standing books x 1.45–1.77 |
| 1.15 | shelf.py → standing books x 1.03–1.45, original figurine A at x ≈ 1.62 |
| 1.50 | shelf.py → original figurine B (robot) at x ≈ 1.12, books x 1.28–1.77 |
| 1.95 (top) | shelf.py → pothos pot at x ≈ 1.10 (vines trail down the LEFT side, x < 1.0), orb lamp at x ≈ 1.45, storage boxes at x ≈ 1.68 |

## Bookshelf contents

- About 40 books in clusters, standing and stacked: dark reds, blacks, creams and greys. Spines carry generic stripes.
- Two original figurines.
- An acrylic "HHT · THE CRIMSON ARCHITECT" sign on the shelf at z 0.80 (red edge-lit emissive text).
- A small globe or orb lamp, boxes, and the headphones on their stand.
- A trailing pothos on the top shelf, hanging down the left side. Built from leaves on curves.
- A red LED fairy string along the right front edge of the bookshelf and across the top: about 60 small emissive spheres, collection `led_string`.

## Wall decor (back wall, above the desk)

Three framed posters: black frame 0.025, white mat, 0.40 × 0.55, centre z 1.95, centred at x 2.35, 2.85 and 3.35.
1. "HHT / THE CRIMSON ARCHITECT" with the HH monogram, crimson on near-black.
2. A topographic contour pattern in crimson lines on black.
3. "BUILD / LEARN / SHIP / REPEAT" with a red dash.

Neon sign: "HHT" in crimson neon tube on a clear acrylic backplate, on the back wall above the bookshelf at (1.4, 3.39, 2.2). Collection `neon`.

## Lighting (night)

- **Key mood:** red LED cove at the ceiling perimeter and a red LED strip behind the desk (along the back-wall edge, under the desk lip, emitting up the wall). Crimson #E0102A to #FF1A2E.
- **Practical warm:** a small warm lamp on the window sill (2700 K, low), the light cube, the monitor glow (cool-white portfolio UI) and the laptop glow.
- **Fill:** very low neutral and cool moonlight through the window (about 7000 K), plus world ambient almost black.
- **Rule:** crimson must not wash every material. Whites read pink-red, but blacks stay black. The screen, glass highlights, ice, the straw and the paper of the notebook must keep neutral speculars. Keep LED emission saturated, but add neutral fill so that albedo differences survive.
- Exposure is tuned for the AgX view transform, "Punchy" look.

## Hero cameras

| Name | Location | Target | Lens |
|---|---|---|---|
| `cam_hero` | (0.95, 0.35, 1.45) | (2.65, 3.25, 1.05) | 24 mm |
| `cam_desk` | (2.6, 1.75, 1.25) | (2.85, 3.2, 0.95) | 35 mm |
| `cam_monitor` | (3.0, 2.55, 1.18) | (3.0, 3.25, 1.18) | 35 mm, frames the screen |
| `cam_shelf` | (1.6, 1.9, 1.2) | (1.4, 3.3, 1.0) | 30 mm |

## Interaction IDs

Stored as the object custom property `interact`, exported as glTF extras:
- `monitor`
- `laptop`
- `bookshelf`
- `notebook`
- `resume` (a printed CV sheet on the desk, (2.05, 2.85))
- `posters` (all three)
- `remote` (TV remote = lighting control)
- `headphones`
- `neon`
- `lightcube` (an easter egg)

## Naming and tagging conventions (all modules)

- Object names: `snake_case`, unique, prefixed by area: `room_`, `furn_`, `tech_`, `prop_`, `decor_`, `light_`.
- Every mesh object is created through `common.py` helpers. These set custom properties:
  - `asset`: logical asset name.
  - `bake_group`: atlas group, one of `shell`, `furniture`, `desk`, `shelf`, `decor`.
  - `lod`: true or false. Decimate allowed.
  - `interact`: optional.
  - `emissive`: true for objects that must stay real-time emissive (LEDs, neon, screens).
- Real-world scale, applied transforms, no negative scales, normals outward. Add bevels where edges catch light.
- Triangle budget (LOD0, whole room): ≤ 450k. Hero props may be dense; walls and hidden faces must be lean.
