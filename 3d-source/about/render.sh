#!/usr/bin/env bash
# All final pictures, in two independent halves at low priority.  bash 3d-source/about/render.sh [samples] [WxH]
set -o pipefail
cd "$(dirname "$0")/../.."
part() { ABOUT_THREADS=7 powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/about/render.py -- 3d-source/real-room/out/master/room-master.blend "3d-source/about/out/$1" "$2" all "${3:-22}" "${4:-1920x1200}" | grep -v "^Saved\|^$\| Time:"; }
part final-a desk,wide,name "$1" "$2" & a=$!
part final-b tablet,reboot,shelf "$1" "$2" & b=$!
wait $a; ra=$?; wait $b; rb=$?
exit $((ra + rb))
