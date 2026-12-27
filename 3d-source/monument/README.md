# The HHT monument

The homepage ships the packed model, eight lighting textures and forty-four stills in `public/monument/`. A normal Astro build uses these files directly. Blender and Python are only needed to change the building.

## Change the building

Run the commands below from the repository root. The scripts use the site's installed Archivo font, Blender 4.2 with Cycles, and Python with fonttools, brotli, NumPy and Pillow. The Windows launcher in `3d-source/scripts/` is an alternative to putting Blender on PATH.

```sh
python 3d-source/monument/font.py
blender -b --factory-startup --python-exit-code 1 --python 3d-source/monument/build.py
blender -b --factory-startup --python-exit-code 1 --python 3d-source/monument/bake.py -- gate 1024 64 6
```

Repeat the last command for `drum`, `pool`, `board`, `library`, `hall`, `arena` and `tower`. The last three arguments set the texture size, samples and CPU threads. On Windows, Git Bash can bake two parts at once with `bash 3d-source/monument/bake.sh 1024 64`.

```sh
python 3d-source/monument/pack.py
node 3d-source/monument/stills.mjs
```

The PureCut hall also shows real footage. `film.py` makes it from PureCut's own working folder and finished copy, and needs FFmpeg. Its header lists the three commands: `strip` (one picture of every shot), `screen` (The Kiss before and after) and `page` (the reel on `/work/purecut/`).

Keep `out/` local. The model uses metres with positive Y pointing into the building and positive Z pointing up. The packer converts positions to Three.js coordinates. It stores the three indirect lighting passes side by side in each WebP so the browser can mix sky, bounced sunlight and lamps. Direct shadows and reflections are rendered live.

## Review the walk

When only the camera, lighting or shaders change, rerun the stills command with the project's Playwright Chromium installed. A contact sheet can be rendered without replacing the public images.

```sh
node 3d-source/monument/stills.mjs sheet test-results/cameras.jpg 390x844 4 30 3.02 3.5 6.02:1 6.5:1
```

Each view is a scroll position with an optional daylight fraction. The example checks both ends of the lighthouse stop at night and the hall by day. The renderer runs its own temporary Vite server and uses the same scene and match as the homepage.
