#!/bin/bash
# bake_all.sh <samples> <size-shell> <size-desk-and-shelf> : bakes the five groups, three at a time, slowest first
cd "$(dirname "$0")/../.."; R=3d-source/real-room
b() { powershell -NoProfile -File 3d-source/scripts/blender.ps1 $R/bake.py -- $R/out/web.blend $1 $2 $3 5 2>&1 | grep -v '^$'; }
export -f b; export R; printf '%s\n' "shell $2" "decor $3" "desk $3" "shelf $3" "chair $3" | xargs -P 3 -I{} bash -c 'set -- {}; b $1 $2 '"$1"
