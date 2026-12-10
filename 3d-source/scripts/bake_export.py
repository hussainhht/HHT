"""Crimson Room bake + LOD + GLB export + manifest (docs/3d-room/asset-contract.md).

  powershell -NoProfile -File 3d-source/scripts/blender.ps1 3d-source/scripts/bake_export.py -- \
      --blend 3d-source/blender/crimson-room.blend --size 2048 --base-size 1024 --samples 64

Steps
 1. open the master .blend produced by build_room.py --save
 2. per bake group: build a shared atlas UV map `BakeUV` (second UV layer → glTF TEXCOORD_1)
 3. Cycles DIFFUSE bake (direct+indirect+color) per group, two layers:
      full = every light, base = every light except the `led` group (LED lights + LED emissive meshes off)
    denoise each bake (compositor Denoise), save linear EXR + scaled sRGB PNG to 3d-source/textures/baked/
 4. LODs: copies with Decimate (only objects tagged lod=True and dense enough); LOD2 drops detail=2 props
 5. export room-lod{0,1,2}.glb (Draco, extras, flat PBR export materials, no embedded images)
 6. write public/models/room/manifest.json
Then run: node 3d-source/scripts/textures/export_atlases.mjs   (PNG → WebP size variants)

Flags: --skip-bake (re-export with existing atlases/UVs: requires a blend saved by a previous run with
--save-baked), --groups a,b, --save-baked PATH.
"""
import argparse
import json
import math
import os
import re
import sys
import time
from datetime import datetime, timezone

import bpy
import bmesh
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)

BAKED_DIR = os.path.join(REPO, "3d-source", "textures", "baked")
MODELS_DIR = os.path.join(REPO, "public", "models", "room")
GROUPS = ["shell", "furniture", "desk", "shelf", "decor"]
LED_NAME = re.compile(r"(^led_|^neon_|cove_strip|desk_strip|mouse_led|lightcube_glow|shelf_sign|led_string)")
BAKE_SCALE = 4.0  # stored = linear / scale, sRGB-encoded; runtime multiplies by scale
# detail tiers for the runtime "environment detail" setting (0 always, 1 medium+, 2 high+)
DETAIL_BY_ASSET = {
    "snacks": 2, "snack": 2, "pens": 2, "pen_cup": 2, "cables": 2, "succulent": 2,
    "remote_ac": 2, "ac_remote": 2, "boxes": 2, "storage_boxes": 2,
    "plant": 1, "figurines": 1, "figurine_fox": 1, "figurine_robot": 1,
    "books_small": 1, "orb_lamp": 1, "pothos": 1, "clock": 1,
}
INTERACT_LABELS = {
    "monitor": "Portfolio monitor", "laptop": "Laptop — GitHub", "bookshelf": "Bookshelf — education",
    "notebook": "Notebook — about", "resume": "Résumé — download", "posters": "Posters — projects & achievements",
    "remote": "Remote — room lighting", "headphones": "Headphones — ambient sound", "neon": "Neon sign",
    "lightcube": "Light cube",
}


def log(*a):
    print("[bake]", *a, flush=True)


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--blend", default=os.path.join(REPO, "3d-source", "blender", "crimson-room.blend"))
    p.add_argument("--size", type=int, default=2048)
    p.add_argument("--base-size", type=int, default=1024)
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--margin", type=int, default=6)
    p.add_argument("--groups", default=",".join(GROUPS))
    p.add_argument("--skip-bake", action="store_true")
    p.add_argument("--save-baked", default=os.path.join(REPO, "3d-source", "blender", "crimson-room-baked.blend"))
    p.add_argument("--device", default="CPU")
    p.add_argument("--no-export", action="store_true")
    return p.parse_args(argv)


# ------------------------------------------------------------------ classification

def is_glass(obj):
    for slot in obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if b and (b.inputs["Transmission Weight"].default_value > 0.5 or b.inputs["Alpha"].default_value < 0.5):
            return True
    return False


def is_emissive(obj):
    if obj.get("emissive"):
        return True
    mats = [s.material for s in obj.material_slots if s.material]
    return bool(mats) and all(m.get("emissive") for m in mats)


def bake_targets(group):
    out = []
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.hide_render or not o.visible_get():
            continue
        if o.get("bake_group") != group or is_emissive(o) or is_glass(o):
            continue
        if len(o.data.polygons) == 0:
            continue
        out.append(o)
    return out


# ------------------------------------------------------------------ UVs

def build_atlas_uv(objs, margin):
    """Second UV layer BakeUV shared by all objs, smart-projected and packed together."""
    for o in objs:
        uvs = o.data.uv_layers
        if "BakeUV" in uvs:
            uvs.remove(uvs["BakeUV"])
        if len(uvs) == 0:
            uvs.new(name="UVMap")
        bake = uvs.new(name="BakeUV")
        uvs.active = bake
        # keep UV0 as the render UV for image-textured materials
        uvs[0].active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.reveal()
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    try:
        bpy.ops.uv.pack_islands(udim_source="CLOSEST_UDIM", rotate=True, margin_method="FRACTION",
                                margin=margin, shape_method="CONCAVE")
    except TypeError:
        bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")
    # objects that had no UV0: copy BakeUV into UVMap so TEXCOORD_0 is valid too
    for o in objs:
        uvs = o.data.uv_layers
        if uvs[0].name == "UVMap" and not any(abs(v.uv.x) + abs(v.uv.y) > 0 for v in uvs[0].data[:16]):
            buf = np.empty(len(uvs["BakeUV"].data) * 2, dtype=np.float32)
            uvs["BakeUV"].data.foreach_get("uv", buf)
            uvs[0].data.foreach_set("uv", buf)


# ------------------------------------------------------------------ bake

def set_led(enabled, stash):
    """Toggle the LED light group (lights + emissive LED meshes). stash keeps original values."""
    for o in bpy.context.scene.objects:
        if o.type == "LIGHT" and o.get("light_group") == "led":
            if "energy" not in stash.setdefault(o.name, {}):
                stash[o.name]["energy"] = o.data.energy
            o.data.energy = stash[o.name]["energy"] if enabled else 0.0
        elif o.type == "MESH" and is_emissive(o) and LED_NAME.search(o.name):
            o.hide_render = not enabled


def bake_group(group, objs, size, samples, layer, margin):
    name = f"bake_{group}_{layer}"
    img = bpy.data.images.get(name)
    if img:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True)
    try:
        img.colorspace_settings.name = "Linear Rec.709"
    except TypeError:
        img.colorspace_settings.name = "Non-Color"
    added = []
    for o in objs:
        for slot in o.material_slots:
            m = slot.material
            if m is None:
                continue
            if not m.use_nodes:
                m.use_nodes = True
            nt = m.node_tree
            node = nt.nodes.get("__bake_target")
            if node is None:
                node = nt.nodes.new("ShaderNodeTexImage")
                node.name = "__bake_target"
                added.append((m, node))
            node.image = img
            for n in nt.nodes:
                n.select = False
            node.select = True
            nt.nodes.active = node
        # objects without material get a neutral one
        if len(o.material_slots) == 0:
            o.data.materials.append(bpy.data.materials.get("room_wall_paint"))
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.render.bake.use_pass_direct = True
    sc.render.bake.use_pass_indirect = True
    sc.render.bake.use_pass_color = True
    sc.render.bake.margin = margin
    sc.render.bake.margin_type = "EXTEND"
    sc.render.bake.target = "IMAGE_TEXTURES"
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.active = o.data.uv_layers["BakeUV"]
    bpy.context.view_layer.objects.active = objs[0]
    t = time.time()
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT", "COLOR"}, margin=margin,
                        use_clear=True)
    log(f"{group}/{layer} {size}px {samples}spp {len(objs)} objs: {time.time() - t:.0f}s")
    return img


def denoise(img):
    """OIDN via compositor on a temp scene (written to a temp EXR, read back). Returns (h, w, 4)."""
    os.makedirs(BAKED_DIR, exist_ok=True)
    w, h = img.size
    src = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(src)
    sc = bpy.data.scenes.new("__denoise")
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.use_nodes = True
    nt = sc.node_tree
    nt.nodes.clear()
    n_img = nt.nodes.new("CompositorNodeImage")
    n_img.image = img
    n_dn = nt.nodes.new("CompositorNodeDenoise")
    n_dn.use_hdr = True
    try:
        n_dn.prefilter = "ACCURATE"
    except Exception:
        pass
    n_comp = nt.nodes.new("CompositorNodeComposite")
    nt.links.new(n_img.outputs[0], n_dn.inputs["Image"])
    nt.links.new(n_dn.outputs[0], n_comp.inputs[0])
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_depth = "32"
    sc.render.image_settings.color_mode = "RGBA"
    tmp = os.path.join(BAKED_DIR, f"__denoise_{img.name}.exr")
    sc.render.filepath = tmp
    cam_data = bpy.data.cameras.new("__dn_cam")
    cam = bpy.data.objects.new("__dn_cam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    out = None
    try:
        bpy.ops.render.render(scene=sc.name, write_still=True)
        if os.path.exists(tmp):
            res = bpy.data.images.load(tmp)
            if tuple(res.size) == (w, h):
                out = np.empty(w * h * 4, dtype=np.float32)
                res.pixels.foreach_get(out)
            bpy.data.images.remove(res)
            os.remove(tmp)
    except Exception as e:  # keep the raw bake if denoise fails
        log("denoise failed:", e)
    bpy.data.objects.remove(cam)
    bpy.data.cameras.remove(cam_data)
    bpy.data.scenes.remove(sc)
    if out is None or not np.isfinite(out).all() or (out.max() == 0 and src.max() > 0):
        log("denoise unavailable; using raw bake")
        out = src
    else:
        log("denoised")
    return out.reshape(h, w, 4)


def srgb_encode(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def save_outputs(arr, group, layer):
    os.makedirs(BAKED_DIR, exist_ok=True)
    h, w, _ = arr.shape
    # linear EXR (source of truth, kept locally / gitignored)
    exr = bpy.data.images.new(f"__exr_{group}_{layer}", w, h, alpha=False, float_buffer=True)
    exr.pixels.foreach_set(arr.ravel())
    exr.filepath_raw = os.path.join(BAKED_DIR, f"{group}-{layer}.exr")
    exr.file_format = "OPEN_EXR"
    exr.save()
    bpy.data.images.remove(exr)
    # scaled sRGB PNG (input for WebP variants)
    enc = arr.copy()
    enc[..., :3] = srgb_encode(arr[..., :3] / BAKE_SCALE)
    # triangular dither (±1.6 LSB) breaks the 8-bit banding that shows on the large smooth
    # wall/floor gradients once the atlas is scaled back up by 4 in the runtime
    rng = np.random.default_rng(7)
    d = (rng.random((h, w, 1), dtype=np.float32) - rng.random((h, w, 1), dtype=np.float32))
    enc[..., :3] = np.clip(enc[..., :3] + d * (1.6 / 255.0), 0.0, 1.0)
    enc[..., 3] = 1.0
    png = bpy.data.images.new(f"__png_{group}_{layer}", w, h, alpha=False, float_buffer=False)
    png.colorspace_settings.name = "sRGB"
    png.pixels.foreach_set(enc.ravel().astype(np.float32))
    png.filepath_raw = os.path.join(BAKED_DIR, f"{group}-{layer}.png")
    png.file_format = "PNG"
    png.save()
    bpy.data.images.remove(png)
    stats = {"max": float(arr[..., :3].max()), "p99": float(np.percentile(arr[..., :3], 99)),
             "clipped_pct": float((arr[..., :3] / BAKE_SCALE > 1).mean() * 100)}
    log(f"{group}/{layer} saved; linear max {stats['max']:.2f} p99 {stats['p99']:.3f} clipped {stats['clipped_pct']:.2f}%")
    return stats


def bake_exterior():
    """Bake procedural night-city exterior emission to a 1024x512 sRGB PNG (1 sample, <1s)."""
    city = bpy.data.objects.get("room_exterior_city")
    if not city or city.type != "MESH" or not city.material_slots:
        return
    m = city.material_slots[0].material
    if not m or not m.use_nodes:
        return
    os.makedirs(BAKED_DIR, exist_ok=True)
    name = "bake_exterior_city"
    img = bpy.data.images.get(name)
    if img:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, 1024, 512, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "sRGB"
    nt = m.node_tree
    node = nt.nodes.get("__bake_target") or nt.nodes.new("ShaderNodeTexImage")
    node.name = "__bake_target"
    node.image = img
    for n in nt.nodes:
        n.select = False
    node.select = True
    nt.nodes.active = node
    sc = bpy.context.scene
    prev_samples = sc.cycles.samples
    sc.cycles.samples = 1
    bpy.ops.object.select_all(action="DESELECT")
    city.select_set(True)
    bpy.context.view_layer.objects.active = city
    if city.data.uv_layers:
        city.data.uv_layers.active = city.data.uv_layers[0]
    bpy.ops.object.bake(type="EMIT", margin=4, use_clear=True)
    img.filepath_raw = os.path.join(BAKED_DIR, "exterior-city.png")
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    sc.cycles.samples = prev_samples
    log("exterior-city 1024x512 baked")


def cleanup_bake_nodes():
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree.nodes.get("__bake_target"):
            m.node_tree.nodes.remove(m.node_tree.nodes["__bake_target"])


# ------------------------------------------------------------------ export materials

def flat_export_material(m):
    """glTF-friendly flat PBR copy: base colour/roughness/metal factors (+emission)."""
    name = f"x_{m.name}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.use_nodes else None
    xm = bpy.data.materials.new(name)
    xm.use_nodes = True
    xb = xm.node_tree.nodes.get("Principled BSDF")
    col = list(m.diffuse_color)
    rough, metal, alpha, trans = 0.5, 0.0, 1.0, 0.0
    em_col, em_str = None, 0.0
    if b:
        if not b.inputs["Base Color"].is_linked:
            col = list(b.inputs["Base Color"].default_value)
        rough = b.inputs["Roughness"].default_value if not b.inputs["Roughness"].is_linked else 0.5
        metal = b.inputs["Metallic"].default_value if not b.inputs["Metallic"].is_linked else 0.0
        alpha = b.inputs["Alpha"].default_value
        trans = b.inputs["Transmission Weight"].default_value
        if b.inputs["Emission Strength"].default_value > 0:
            em_col = list(b.inputs["Emission Color"].default_value)
            em_str = b.inputs["Emission Strength"].default_value
    elif m.use_nodes:
        em = next((n for n in m.node_tree.nodes if n.type == "EMISSION"), None)
        if em:
            em_col = list(m.diffuse_color) if em.inputs["Color"].is_linked else list(em.inputs["Color"].default_value)
            em_str = em.inputs["Strength"].default_value
    vol_abs = next((n for n in m.node_tree.nodes if n.type == "VOLUME_ABSORPTION"), None) if m.use_nodes else None
    xb.inputs["Base Color"].default_value = col
    xb.inputs["Roughness"].default_value = rough
    xb.inputs["Metallic"].default_value = metal
    if trans > 0.5:
        if vol_abs is not None:
            ac = list(vol_abs.inputs["Color"].default_value)
            xb.inputs["Base Color"].default_value = [ac[0] * 0.25, ac[1] * 0.25, ac[2] * 0.25, 1.0]
            xb.inputs["Alpha"].default_value = 0.72
        else:
            xb.inputs["Alpha"].default_value = 0.18
        xb.inputs["Roughness"].default_value = min(rough, 0.08)
        xm.blend_method = "BLEND"
    elif alpha < 1:
        xb.inputs["Alpha"].default_value = alpha
        xm.blend_method = "BLEND"
    if em_col:
        xb.inputs["Emission Color"].default_value = em_col
        xb.inputs["Emission Strength"].default_value = em_str
    return xm


def prepare_export_object(o):
    for i, slot in enumerate(o.material_slots):
        if slot.material:
            o.material_slots[i].material = flat_export_material(slot.material)
    o["detail"] = DETAIL_BY_ASSET.get(o.get("asset", ""), 0)
    if is_glass(o) or any(s.material and s.material.blend_method == "BLEND" for s in o.material_slots):
        o["glass"] = True
    o["baked"] = bool(o.data.uv_layers.get("BakeUV")) and not is_emissive(o)


def decimate_copy(o, ratio):
    me = o.data.copy()
    c = o.copy()
    c.data = me
    bpy.context.scene.collection.objects.link(c)
    mod = c.modifiers.new("lod", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = False
    deps = bpy.context.evaluated_depsgraph_get()
    new_me = bpy.data.meshes.new_from_object(c.evaluated_get(deps))
    c.modifiers.clear()
    c.data = new_me
    bpy.data.meshes.remove(me)
    return c


def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def export_lod(level, mesh_objs, cams, path):
    """Export a LOD: level 0 originals; 1/2 decimated copies of lod=True dense meshes."""
    temp = []
    export_objs = []
    for o in mesh_objs:
        if level == 2 and o.get("detail", 0) >= 2:
            continue
        n = tri_count(o)
        if level > 0 and o.get("lod") and n > (1500 if level == 1 else 400):
            ratio = 0.5 if level == 1 else 0.2
            c = decimate_copy(o, ratio)
            c.name = o.name + f"__lod{level}"
            temp.append(c)
            export_objs.append((o, c))
        else:
            export_objs.append((o, o))
    # swap names so exported node names stay identical across LODs
    renamed = []
    for orig, c in export_objs:
        if c is not orig:
            oname = orig.name
            orig.name = oname + "__orig"
            c.name = oname
            renamed.append((orig, c, oname))
    bpy.ops.object.select_all(action="DESELECT")
    for _, c in export_objs:
        c.select_set(True)
    for cam in cams:
        cam.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_extras=True, export_yup=True,
        export_apply=True, export_cameras=True, export_lights=False, export_texcoords=True,
        export_normals=True, export_materials="EXPORT", export_image_format="NONE",
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12)
    tris = sum(tri_count(c) for _, c in export_objs)
    for orig, c, oname in renamed:
        c.name = oname + f"__lod{level}"
        orig.name = oname
    for c in temp:
        me = c.data
        bpy.data.objects.remove(c)
        bpy.data.meshes.remove(me)
    log(f"LOD{level}: {len(export_objs)} meshes {tris} tris → {os.path.basename(path)} {os.path.getsize(path) / 1e6:.2f} MB")
    return {"file": os.path.basename(path), "bytes": os.path.getsize(path), "triangles": tris}


# ------------------------------------------------------------------ manifest helpers

def to_three(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


def camera_entry(cam):
    from mathutils import Vector
    fwd = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    pos = cam.matrix_world.translation
    authored = cam.get("target")
    target = Vector(authored) if authored is not None and len(authored) == 3 else pos + fwd * 1.5
    lens = cam.data.lens
    sensor = cam.data.sensor_width
    hfov = 2 * math.atan(sensor / 2 / lens)
    vfov = 2 * math.atan(math.tan(hfov / 2) / (16 / 9))
    return {"position": to_three(pos), "target": to_three(target), "fov": round(math.degrees(vfov), 2),
            "lens": round(lens, 1)}


def main():
    args = parse()
    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU" if args.device.upper() == "CPU" else "GPU"
    sc.cycles.use_denoising = False
    groups = [g for g in args.groups.split(",") if g]
    bake_stats = {}
    if not args.skip_bake:
        stash = {}
        for g in groups:
            objs = bake_targets(g)
            if not objs:
                log(f"group {g}: no objects")
                continue
            log(f"group {g}: {len(objs)} objects → atlas UVs")
            build_atlas_uv(objs, 0.004)
            for layer, size in (("full", args.size), ("base", args.base_size)):
                set_led(layer == "full", stash)
                img = bake_group(g, objs, size, args.samples, layer, args.margin)
                arr = denoise(img)
                bake_stats[f"{g}-{layer}"] = save_outputs(arr, g, layer)
            set_led(True, stash)
        bake_exterior()
        cleanup_bake_nodes()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.save_baked), compress=True)
        log("saved baked blend", args.save_baked)
    if args.no_export:
        return
    os.makedirs(MODELS_DIR, exist_ok=True)
    mesh_objs = [o for o in sc.objects if o.type == "MESH" and not o.hide_render and o.visible_get()
                 and not o.name.startswith("cam_dbg")]
    for o in mesh_objs:
        prepare_export_object(o)
    cams = [o for o in sc.objects if o.type == "CAMERA" and o.name.startswith("cam_") and not o.name.startswith("cam_dbg")]
    lods = {}
    for level in (0, 1, 2):
        lods[str(level)] = export_lod(level, mesh_objs, cams, os.path.join(MODELS_DIR, f"room-lod{level}.glb"))
    interactions = {}
    for o in mesh_objs:
        i = o.get("interact")
        if i:
            interactions.setdefault(i, []).append(o.name)
    present = {g for g in GROUPS if any(o.get("bake_group") == g and o.get("baked") for o in mesh_objs)}
    sizes_full = [s for s in (512, 1024, 2048, 4096) if s <= args.size]
    sizes_base = [s for s in (512, 1024, 2048, 4096) if s <= args.base_size]
    manifest = {
        "version": 1,
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "lods": lods,
        "bake": {
            "scale": BAKE_SCALE,
            "layers": ["full", "base"],
            "groups": {g: {"sizes": sizes_full, "baseSizes": sizes_base} for g in GROUPS if g in present},
            "pattern": "textures/room/{group}-{layer}-{size}.webp",
            "stats": bake_stats,
        },
        "screens": {
            "monitor": {"object": "monitor_screen", "aspect": 1.7778,
                        "textures": {str(s): f"textures/room/screen-monitor-{s}.webp" for s in (1024, 2048)}},
            "laptop": {"object": "laptop_screen", "aspect": 1.6,
                       "textures": {str(s): f"textures/room/screen-laptop-{s}.webp" for s in (1024,)}},
            "exterior": {"object": "room_exterior_city", "aspect": 2.3333,
                         "textures": {"1024": "textures/room/exterior-city-1024.webp"}},
        },
        "cameras": {c.name: camera_entry(c) for c in cams},
        "leds": {"color": "#ff1a2e"},
        # Blender look = Khronos PBR Neutral at -0.5 EV → three NeutralToneMapping, exposure 2^-0.5
        "tone": {"mapping": "neutral", "exposure": round(2 ** -0.5, 4)},
        "interactions": [{"id": k, "label": INTERACT_LABELS.get(k, k), "objects": v} for k, v in sorted(interactions.items())],
        "bounds": {"min": [0.2, 0.15, -3.2], "max": [3.4, 2.45, -0.2]},
    }
    with open(os.path.join(MODELS_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    log(f"manifest written; total {time.time() - t0:.0f}s")


class _Tee:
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


if __name__ == "__main__":
    logp = os.environ.get("CRIMSON_LOG") or os.path.join(REPO, "3d-source", "renders", "scratch", "last-bake.log")
    os.makedirs(os.path.dirname(logp), exist_ok=True)
    sys.stdout = sys.stderr = _Tee(sys.__stdout__, logp)
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
