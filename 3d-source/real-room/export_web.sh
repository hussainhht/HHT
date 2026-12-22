#!/bin/bash
# After a bake: three detail levels in parallel, then textures and the manifest
cd "$(dirname "$0")/../.."; R=3d-source/real-room
for n in 0 1 2; do powershell -NoProfile -File 3d-source/scripts/blender.ps1 $R/export.py -- $R/out/web.blend $n & done; wait
python $R/pack_web.py; python $R/manifest.py
