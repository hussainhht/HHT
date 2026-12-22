# Changing the room

Requires Blender 4.2 LTS, Python 3.11 with Pillow and NumPy, and the project's Node packages. Run everything from the project root in Git Bash.

## Try it without Blender

These live in the website code. Reload the page to see them.

| Change | Where |
| --- | --- |
| Light colours, levels of each lighting mode | `lightingModes`, `purple`, `gain` in `src/lib/room/materials.ts` |
| Text shown for an object, tour stops | `src/lib/room/captions.ts` |
| Panels with skills, education, games, contact | `src/components/room/RoomDialogs.astro` |
| What a click on an object does | `src/lib/room/runtime.ts` |

## Change a model

1. Edit its file in `3d-source/real-room/` (see `object-inventory.md` for which one).
2. Look at it alone. This takes a few seconds:
   ```
   powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/real-room/preview.py -- gear --views hsb --spp 16
   ```
   Images go to `3d-source/real-room/out/pv/`.
3. Build the website files:
   ```
   bash 3d-source/real-room/build_web.sh 16 1024 1024    # quick, about 3 minutes
   bash 3d-source/real-room/build_web.sh 40 2048 2048    # quality used for release
   ```
4. Look at it in the browser with `npx astro dev --port 4391`, or take pictures:
   ```
   node 3d-source/real-room/shots.mjs http://localhost:4391 3d-source/real-room/out/shots/new high hero,chair_front purple,day
   ```

View names are in `3d-source/real-room/views.py`.

The Ace canvas texture is made from an original photograph in `3d-source/references/private/`, which is not in Git. On another computer, copy that folder over before running `make_textures.py`. The finished texture is in `public/textures/room/`.

## Edit by hand in Blender

```
powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/real-room/assemble.py -- --master 3d-source/real-room/out/master/room-master.blend --assets 3d-source/real-room/out/master/assets
```

This writes the full scene and one file per hero object, for example `chair.blend` or `bookshelf.blend` with all its books. Each file opens with a camera and light, so F12 renders it at once. All contain packed textures and stay out of Git, so back up `3d-source/real-room/out/master/` yourself. Hand edits in those files do not flow back into the scripts, so repeat them in the module if the website should show them.

Render the full scene from any view in `views.py`:

```
powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/real-room/render_master.py -- 3d-source/real-room/out/master/room-master.blend 3d-source/real-room/out/master/renders hero,desk_seat 96 1600x900 purple
```

The last word can be `purple`, `day` or `study`.

## Change a texture

Edit `make_textures.py` (surfaces, art), or the atlas scripts (labels, spines, logos), then run for example `python 3d-source/real-room/make_textures.py scarf`. If only a texture changed, `python 3d-source/real-room/pack_web.py surfaces` is enough. No bake is needed.

## Update the screens

The laptop and monitor show the live site when opened. Until then they show captures. Refresh them after a visible change to the home or projects page:

```
node 3d-source/real-room/capture_screens.mjs http://localhost:4391
```

## Posters

`public/previews/room/poster-1280.webp` and `poster-1920.webp` are browser captures of the opening view. Replace both after a visible change to the room.

## Before you publish

```
npm run check && npm run test && npm run build && npm run check:links && npm run test:e2e
```

The previous room is still on `master`.
