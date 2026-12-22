#!/bin/bash
# Full web build: build_web.sh <samples> <size-shell> <size-desk-and-shelf>
set -e; cd "$(dirname "$0")/../.."; R=3d-source/real-room; B="powershell -NoProfile -File 3d-source/scripts/blender.ps1"
[ "$4" = "--keep" ] || $B $R/assemble.py -- --web $R/out/web.blend
bash $R/bake_all.sh "$1" "$2" "$3"
bash $R/export_web.sh
