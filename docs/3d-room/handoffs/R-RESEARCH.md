# R-RESEARCH — handoff

**Status:** done, docs only. No git commands, no installs, no downloads, no code changes.
**Branch:** `feature/crimson-room` (shared checkout, untouched).

## Files

- `docs/3d-room/research.md` — 250 lines: pipeline rationale with per-claim sources and status labels.
- `docs/3d-room/skills-inventory.md` — ~150 lines: what exists and was used on this machine.
- `docs/3d-room/handoffs/R-RESEARCH.md` — this file.

## What was done

Read `BRIEF.md` §3 and §16, `asset-contract.md`, `art-direction.md`, `package.json`, `agent-assignments.md`,
`build_room.py`, `bake_export.py`, `common.py`, `lighting.py`, `blender.ps1`, `src/lib/three/*`, the texture
scripts, and the installed `three@0.187.0` package. Verified system facts through Windows CIM. Tested all
documentation URLs in both docs with HTTP GET (38 unique); every one returned 200 except
`blender.org/about/license/` (403 to automated fetch — marked unverified).

## Findings the leader should act on

1. **`shell-base` baked black** (`max 0`, `3d-source/textures/baked/shell-base.png`, 1.1 KB). No non-LED light
   reaches the shell, so runtime `base + (full − base) × k` would render black. Either the warm/moon/screen
   lights are not in the build yet or `set_led()` is zeroing more than the `led` group.
2. **LOD is untested:** all three GLBs are byte-identical (1254 tris) because only `shell` exists and no shell
   mesh is `lod=True`. Do not report LOD as working until a furniture export runs.
3. **WebP variants missing:** `export_atlases.mjs` is referenced by `bake_export.py:15` but absent, and
   `public/textures/room/` is empty, so the manifest's texture paths are dead. `public/draco/` is also not
   created yet, so the loader's decoder path would 404 until the copy step exists.
4. **Contract verified for geometry:** the first GLB has glTF 2.0 header, Draco, `TEXCOORD_0`+`TEXCOORD_1`,
   extras `{asset, bake_group, lod, emissive, detail, baked}`, 5 cameras, no embedded images.
5. Blender version `4.2.23` is reported, not read: the Store launcher suppresses stdout.

## Decisions recorded (for reviewers)

Diffuse-only bake; two layers by collection toggling rather than Cycles Light Groups; WebP over KTX2 because no
`toktx`/`basisu` exists; Draco over Meshopt because it is inside the Blender exporter; vanilla three over R3F;
`CSS3DRenderer` + iframe for the monitor. Each is justified with a source or with code in `research.md`.

## Evidence

- `public/models/room/room-lod{0,1,2}.glb`, `manifest.json` — inspected with a local GLB/JSON parse.
- `3d-source/textures/baked/shell-{full,base}.{exr,png}` — sizes and clip stats read from the manifest.
- `3d-source/renders/scratch/*.png` — Blender actually rendered.
- `node_modules/three/examples/jsm/**` — addon presence, `SMAAPass`/`FXAAPass` self-containment, AgX tone mapping.

## Risks

None to the build: no source file, asset or config was touched. Only risk is staleness — the bake and export
pipeline changed while these notes were being written, so figures in §2/§3/§4 of `research.md` describe the
21:09 run and must be refreshed after the next full bake.
