#!/bin/bash
# bake.sh <size> <samples> [group...]: bakes the parts two at a time and prints one line per layer
cd "$(dirname "$0")/../.."; SIZE=$1; SPP=$2; shift 2
[ $# -eq 0 ] && set -- library hall arena drum pool gate board tower
export SIZE SPP THREADS=${THREADS:-6}
printf '%s\n' "$@" | xargs -P 2 -I{} bash -c 'powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/monument/bake.py -- {} $SIZE $SPP $THREADS 2>&1 | grep -v "^\s*$"'
