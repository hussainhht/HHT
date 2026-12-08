"""Crimson Room build driver.

  blender -b --factory-startup --python 3d-source/scripts/build_room.py -- [options]

Options (after "--"):
  --modules a,b,c     modules to run in order (default: all in MODULES). Missing files are skipped.
  --save PATH         save .blend
  --render PATH       render a still (PNG) from --camera
  --camera NAME       camera object name (default cam_hero)
  --samples N         Cycles samples (default 48) ; --res WxH (default 1280x720)
  --device CPU|HIP    Cycles device (default CPU)
  --stats PATH        write JSON stats (objects, triangles per module/collection)
  --glb PATH          export GLB of the whole scene (quick blockout export, no LOD/bake)
  --keep-going        log and skip a module that raises instead of aborting

Each module exposes build(ctx) where ctx = {"args": namespace, "root": scripts dir}.
"""
import argparse
import importlib
import json
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

MODULES = ["room_shell", "furniture", "tech", "props", "shelf", "decor", "lighting", "cameras"]


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--modules", default=",".join(MODULES))
    p.add_argument("--save")
    p.add_argument("--render")
    p.add_argument("--camera", default="cam_hero")
    p.add_argument("--samples", type=int, default=48)
    p.add_argument("--res", default="1280x720")
    p.add_argument("--device", default="CPU")
    p.add_argument("--stats")
    p.add_argument("--glb")
    p.add_argument("--keep-going", action="store_true")
    p.add_argument("--view", default="Khronos PBR Neutral", help="view transform (matches three NeutralToneMapping)")
    p.add_argument("--exposure", type=float, default=-0.5)
    return p.parse_args(argv)


def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights,
                  bpy.data.curves, bpy.data.images):
        for d in list(block):
            if d.users == 0:
                block.remove(d)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def setup_render(args):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = args.samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    sc.cycles.max_bounces = 8
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 8
    sc.cycles.light_sampling_threshold = 0.01
    sc.cycles.sample_clamp_indirect = 6.0
    w, h = (int(v) for v in args.res.lower().split("x"))
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    try:
        sc.view_settings.view_transform = args.view
    except TypeError:
        sc.view_settings.view_transform = "AgX"
    if sc.view_settings.view_transform == "AgX":
        try:
            sc.view_settings.look = "AgX - Punchy"
        except TypeError:
            pass
    sc.view_settings.exposure = args.exposure
    if args.device.upper() != "CPU":
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = args.device.upper()
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    else:
        sc.cycles.device = "CPU"
    sc.render.threads_mode = "AUTO"


def collection_stats():
    deps = bpy.context.evaluated_depsgraph_get()
    out = {}
    total = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        n = len(me.loop_triangles)
        ev.to_mesh_clear()
        key = o.users_collection[0].name if o.users_collection else "?"
        out[key] = out.get(key, 0) + n
        total += n
    return {"total_triangles": total, "by_collection": out,
            "objects": len([o for o in bpy.context.scene.objects if o.type == "MESH"]),
            "materials": len(bpy.data.materials)}


class _Tee:
    """The Microsoft Store launcher swallows stdout; mirror it to $CRIMSON_LOG (or a default file)."""
    def __init__(self, stream, path):
        self.stream, self.f = stream, open(path, "w", encoding="utf-8", buffering=1)
    def write(self, s):
        self.f.write(s)
        try:
            self.stream.write(s)
        except Exception:
            pass
    def flush(self):
        self.f.flush()


def main():
    log = os.environ.get("CRIMSON_LOG") or os.path.join(HERE, "..", "renders", "scratch", "last-build.log")
    os.makedirs(os.path.dirname(os.path.abspath(log)), exist_ok=True)
    sys.stdout = sys.stderr = _Tee(sys.__stdout__, log)
    args = parse()
    t0 = time.time()
    reset_scene()
    setup_render(args)
    ctx = {"args": args, "root": HERE}
    ran = []
    for name in [m.strip() for m in args.modules.split(",") if m.strip()]:
        path = os.path.join(HERE, f"{name}.py")
        if not os.path.exists(path):
            print(f"[build] skip {name}: no module file")
            continue
        t = time.time()
        try:
            mod = importlib.import_module(name)
            importlib.reload(mod)
            mod.build(ctx)
        except Exception:
            if not args.keep_going:
                raise
            import traceback
            traceback.print_exc()
            print(f"[build] FAILED {name} (skipped, --keep-going)")
            continue
        ran.append(name)
        print(f"[build] {name}: {time.time() - t:.1f}s")
    st = collection_stats()
    print(f"[build] modules={ran} tris={st['total_triangles']} objects={st['objects']}")
    if args.stats:
        os.makedirs(os.path.dirname(os.path.abspath(args.stats)), exist_ok=True)
        with open(args.stats, "w", encoding="utf-8") as f:
            json.dump({"modules": ran, **st, "seconds": round(time.time() - t0, 1)}, f, indent=2)
    if args.save:
        os.makedirs(os.path.dirname(os.path.abspath(args.save)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.save), compress=True)
        print(f"[build] saved {args.save}")
    if args.glb:
        os.makedirs(os.path.dirname(os.path.abspath(args.glb)), exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(args.glb), export_format="GLB",
                                  export_extras=True, export_apply=True, export_yup=True,
                                  export_cameras=True, export_lights=False)
        print(f"[build] glb {args.glb}")
    if args.render:
        cam = bpy.data.objects.get(args.camera)
        if cam is None:
            print(f"[build] camera {args.camera} missing; using any camera")
            cam = next((o for o in bpy.data.objects if o.type == "CAMERA"), None)
        if cam is not None:
            bpy.context.scene.camera = cam
            bpy.context.scene.render.filepath = os.path.abspath(args.render)
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"[build] render {args.render} {time.time() - t:.1f}s")
    print(f"[build] done {time.time() - t0:.1f}s")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
