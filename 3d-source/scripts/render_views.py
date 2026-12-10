"""Render all Crimson Room camera angles from crimson-room.blend in one Blender session.

  powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/render_views.py -- \
      --blend 3d-source/blender/crimson-room.blend --out docs/3d-room/renders
"""
import argparse
import os
import sys
import time
import bpy

VIEWS = [
    ("cam_hero", "final-cam_hero.png", 1600, 900, 56),
    ("cam_desk", "final-cam_desk.png", 1280, 720, 40),
    ("cam_monitor", "final-cam_monitor.png", 1280, 720, 36),
    ("cam_shelf", "final-cam_shelf.png", 1280, 720, 40),
    ("cam_overview", "final-cam_overview.png", 1280, 720, 40),
]


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--blend", default="3d-source/blender/crimson-room.blend")
    p.add_argument("--out", default="docs/3d-room/renders")
    p.add_argument("--cameras", default="")
    return p.parse_args(argv)


def main():
    args = parse()
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    os.makedirs(args.out, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    only = {c.strip() for c in args.cameras.split(",") if c.strip()}
    for cam_name, fname, w, h, spp in VIEWS:
        if only and cam_name not in only:
            continue
        cam = bpy.data.objects.get(cam_name)
        if not cam:
            print(f"[views] skip missing {cam_name}", flush=True)
            continue
        sc.camera = cam
        sc.render.resolution_x = w
        sc.render.resolution_y = h
        sc.render.resolution_percentage = 100
        sc.cycles.samples = spp
        out = os.path.abspath(os.path.join(args.out, fname))
        sc.render.filepath = out
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[views] {cam_name} -> {fname} ({w}x{h} {spp}spp) {time.time() - t:.1f}s", flush=True)


if __name__ == "__main__":
    main()
