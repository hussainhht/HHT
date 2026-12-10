"""Wall decor: three framed posters, the HHT neon sign and a wall clock.
Owner: R-DECOR. Spec: docs/3d-room/art-direction.md#wall-decor.

Poster artwork comes from textures/make_posters.mjs (run it first if the PNGs are missing).
"""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

import common as C

D = C.ROOM_D
HERE = os.path.dirname(os.path.abspath(__file__))
POSTER_DIR = os.path.abspath(os.path.join(HERE, "..", "textures", "posters"))

# posters: outer size, frame face width / depth, how far the mat sits behind the frame face
P_W, P_H = 0.40, 0.55
FRAME_W, FRAME_D, MAT_RECESS = 0.025, 0.028, 0.010
PRINT_W, PRINT_H = 0.30, 0.45  # 2:3, same aspect as the 1600×2400 artwork
POSTER_Z = 1.95
POSTERS = (("hht", 2.35), ("topo", 2.85), ("build", 3.35))

# neon sign
NEON_X, NEON_Z = 1.40, 2.34             # z clears the orb lamp and boxes on the bookshelf top
NEON_H = 0.40                      # monogram height (SVG units 6..58)
NEON_S = NEON_H / 52.0             # metres per SVG unit
PLATE_W, PLATE_H, PLATE_T = 0.52, 0.48, 0.006
PLATE_FRONT = D - 0.032            # y of the acrylic face that looks into the room
TUBE_R = 0.0056
TUBE_Y = PLATE_FRONT - 0.0145

# ------------------------------------------------------------------ local helpers


def box_uv(obj):
    """Per-face planar UVs. (bake_export treats an all-zero UV0 as disposable, so a poster object
    that mixes textured and plain faces needs real UVs everywhere.)"""
    me = obj.data
    layer = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        a, b = [i for i in range(3) if i != axis]
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            layer.data[li].uv = (co[a] + 0.5, co[b] + 0.5)
    return obj


def mesh_from(name, verts, faces, coll, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    obj = bpy.data.objects.new(name, me)
    coll.objects.link(obj)
    C.assign(obj, mat)
    return obj


def loft(name, loops, coll, mat):
    """Join successive closed vertex loops with quads (loops ordered back → front → inwards)."""
    n = len(loops[0])
    verts = [v for loop in loops for v in loop]
    faces = []
    for k in range(len(loops) - 1):
        a, b = k * n, (k + 1) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append((a + i, a + j, b + j, b + i))
    return mesh_from(name, verts, faces, coll, mat)


def rect_loop(cx, cz, hw, hh, y):
    """Rectangle in the XZ plane, counter-clockwise as seen from the room (-Y)."""
    return [(cx - hw, y, cz - hh), (cx + hw, y, cz - hh), (cx + hw, y, cz + hh), (cx - hw, y, cz + hh)]


def poly_tube(name, points, radius, coll, mat, *, cyclic=False, bevel_res=3):
    """Tube along an explicit polyline (no bezier handles, so straight runs stay straight)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (co[0], co[1], co[2], 1.0)
    sp.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, cu)
    coll.objects.link(obj)
    C.assign(obj, mat)
    return C.convert_to_mesh(obj)


def rod(name, a, b, radius, coll, mat, *, verts=16, bevel=0.0):
    """Capped cylinder from point a to point b."""
    a, b = Vector(a), Vector(b)
    obj = C.cylinder(name, radius, (b - a).length, (a + b) / 2, coll, mat=mat, verts=verts, bevel=bevel)
    obj.rotation_mode = "XYZ"
    obj.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    bpy.context.view_layer.update()
    return obj


def merged(objs, name):
    """Bake each object's modifiers + transform into its mesh, then join."""
    bpy.context.view_layer.update()
    for o in objs:
        C.apply_modifiers(o)
        C.apply_transform(o)
    return C.join(objs, name)


# ------------------------------------------------------------------ materials


def print_material(key):
    path = os.path.join(POSTER_DIR, f"poster_{key}.png")
    if not os.path.exists(path):
        raise FileNotFoundError(f"{path} missing: run node 3d-source/scripts/textures/make_posters.mjs")
    mat = C.image_mat(f"decor_print_{key}", path, rough=0.55)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    # a coat stands in for the acrylic glazing: reflections without a pane that would block the bake
    bsdf.inputs["Specular IOR Level"].default_value = 0.2
    bsdf.inputs["Coat Weight"].default_value = 0.35
    bsdf.inputs["Coat Roughness"].default_value = 0.07
    mat.diffuse_color = C.hex_rgb("#141316")  # flat colour used by the GLB export
    return mat


def neon_material():
    """Hot core / saturated rim: emission strength falls off towards the tube silhouette.
    The colour socket stays constant so glTF export keeps the crimson."""
    mat = bpy.data.materials.get("decor_neon_glow")
    if mat:
        return mat
    mat = C.principled("decor_neon_glow", "#3a0409", rough=0.08, emission="#ff1a2e", emission_strength=6.0)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    weight = nt.nodes.new("ShaderNodeLayerWeight")
    weight.inputs["Blend"].default_value = 0.5
    ramp = nt.nodes.new("ShaderNodeValToRGB")  # facing 0 (core) → 1 (silhouette)
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (1.0, 1.0, 1.0, 1.0)
    els[1].position, els[1].color = 0.7, (0.07, 0.07, 0.07, 1.0)
    mid = ramp.color_ramp.elements.new(0.22)
    mid.color = (0.32, 0.32, 0.32, 1.0)
    gain = nt.nodes.new("ShaderNodeMath")
    gain.operation = "MULTIPLY"
    gain.inputs[1].default_value = 15.0
    nt.links.new(weight.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], gain.inputs[0])
    nt.links.new(gain.outputs[0], bsdf.inputs["Emission Strength"])
    mat["emissive"] = True
    return mat


# ------------------------------------------------------------------ posters


def poster(key, cx, coll, frame_mat, mat_mat):
    cz = POSTER_Z
    back, front = D - 0.0005, D - FRAME_D
    mat_y = front + MAT_RECESS
    hw, hh = P_W / 2, P_H / 2
    iw, ih = hw - FRAME_W, hh - FRAME_W

    frame = loft(f"decor_poster_{key}_frame", [
        rect_loop(cx, cz, hw, hh, back),
        rect_loop(cx, cz, hw, hh, front),
        rect_loop(cx, cz, iw, ih, front),
        rect_loop(cx, cz, iw, ih, mat_y + 0.001),
    ], coll, frame_mat)
    C.add_bevel(frame, 0.0028, 2)

    # passe-partout with a 45° cut showing the white core
    ow, oh, cut = PRINT_W / 2, PRINT_H / 2, 0.0018
    mount = loft(f"decor_poster_{key}_mat", [
        rect_loop(cx, cz, iw + 0.002, ih + 0.002, mat_y),
        rect_loop(cx, cz, ow + 0.0008, oh + 0.0008, mat_y),
        rect_loop(cx, cz, ow - 0.001, oh - 0.001, mat_y + cut),
    ], coll, mat_mat)

    art = mesh_from(f"decor_poster_{key}_print", rect_loop(cx, cz, ow, oh, mat_y + cut + 0.0002),
                    [(0, 1, 2, 3)], coll, print_material(key))
    uv = art.data.uv_layers.new(name="UVMap")
    for loop, co in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = co

    C.apply_modifiers(frame)
    box_uv(frame)
    box_uv(mount)
    obj = merged([art, frame, mount], f"decor_poster_{key}")
    C.finish(obj, asset="posters", bake_group="decor", lod=False, interact="posters")
    return obj


# ------------------------------------------------------------------ neon sign

# Tube centre lines in monogram SVG units (y down), inset 1 unit inside the brand rectangles so
# neighbouring tubes never touch. The facade rectangles union into one continuous bend.
TUBE_LINTEL = [(5, 7), (59, 7), (59, 11), (5, 11)]
TUBE_FACADE = [(10, 17), (16, 17), (16, 31), (29, 31), (29, 13), (35, 13), (35, 42), (48, 42), (48, 17),
               (54, 17), (54, 57), (48, 57), (48, 45), (35, 45), (35, 57), (29, 57), (29, 34), (16, 34),
               (16, 57), (10, 57)]


def sign_point(ux, uy, y=TUBE_Y):
    return Vector((NEON_X + (ux - 32) * NEON_S, y, NEON_Z - (uy - 32) * NEON_S))


def rounded_loop(units, radius, steps=5):
    pts = [sign_point(*u) for u in units]
    out = []
    for i, cur in enumerate(pts):
        prev, nxt = pts[i - 1], pts[(i + 1) % len(pts)]
        r = min(radius, (prev - cur).length * 0.48, (nxt - cur).length * 0.48)
        a = cur + (prev - cur).normalized() * r
        b = cur + (nxt - cur).normalized() * r
        for s in range(steps + 1):
            t = s / steps
            out.append(a * (1 - t) ** 2 + cur * 2 * t * (1 - t) + b * t ** 2)
    return out


def rounded_rect(cx, cz, hw, hh, r, y, steps=5):
    loop = []
    for sx, sz, start in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        ox, oz = cx + sx * (hw - r), cz + sz * (hh - r)
        for s in range(steps + 1):
            a = math.radians(start + 90 * s / steps)
            loop.append((ox + math.cos(a) * r, y, oz + math.sin(a) * r))
    return loop


def backplate(coll):
    """Clear acrylic sheet; the polished edge is a second, brighter material that catches the neon."""
    face = C.principled("decor_neon_acrylic", "#cfd8de", rough=0.04, spec=1.0, alpha=0.07, coat=0.6,
                        coat_rough=0.03)
    edge = C.principled("decor_neon_acrylic_edge", "#e8a6ac", rough=0.12, alpha=0.45,
                        emission="#ff1a2e", emission_strength=0.7)
    hw, hh, r, y0, y1 = PLATE_W / 2, PLATE_H / 2, 0.022, PLATE_FRONT + PLATE_T, PLATE_FRONT
    loops = [rounded_rect(NEON_X, NEON_Z, hw, hh, r, y0),
             rounded_rect(NEON_X, NEON_Z, hw, hh, r, y1)]
    n = len(loops[0])
    plate = loft("decor_neon_plate", loops, coll, face)
    bm = bmesh.new()
    bm.from_mesh(plate.data)
    bm.verts.ensure_lookup_table()
    sides = list(bm.faces)
    front = bm.faces.new([bm.verts[n + i] for i in range(n)])
    for f in sides:
        f.material_index = 1
    front.material_index = 0
    bm.to_mesh(plate.data)
    bm.free()
    plate.data.materials.append(edge)
    box_uv(plate)
    C.finish(plate, asset="neon_sign", bake_group="decor", lod=False, interact="neon")
    return plate


def neon_sign(coll):
    glow = neon_material()
    chrome = C.principled("decor_neon_chrome", "#c9cbd1", rough=0.18, metal=1.0)
    boot = C.principled("decor_neon_boot", "#0c0c0e", rough=0.45)
    clip = C.principled("decor_neon_clip", "#b9bcc2", rough=0.2, metal=0.4)
    cable = C.principled("decor_neon_cable", "#0b0b0c", rough=0.5)

    backplate(coll)

    # glass tubes
    for name, units in (("neon_tube_lintel", TUBE_LINTEL), ("neon_tube_facade", TUBE_FACADE)):
        tube = poly_tube(name, rounded_loop(units, 1.25 * NEON_S), TUBE_R, coll, glow, cyclic=True)
        C.finish(tube, asset="neon_sign", bake_group="decor", lod=False, interact="neon", emissive=True,
                 smooth=60.0)

    hardware = []
    # wall standoffs at the plate corners: barrel behind, domed cap in front
    for i, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        x = NEON_X + sx * (PLATE_W / 2 - 0.028)
        z = NEON_Z + sz * (PLATE_H / 2 - 0.028)
        hardware.append(rod(f"decor_neon_standoff{i}", (x, D, z), (x, PLATE_FRONT + PLATE_T, z), 0.0075,
                            coll, chrome))
        hardware.append(rod(f"decor_neon_cap{i}", (x, PLATE_FRONT, z), (x, PLATE_FRONT - 0.007, z), 0.0105,
                            coll, chrome, verts=20, bevel=0.0025))
    # tube supports
    supports = ((14, 7), (50, 7), (14, 11), (50, 11), (10, 28), (10, 48), (16, 48), (29, 22), (35, 22),
                (29, 49), (54, 28), (54, 48), (48, 30), (41, 42))
    for i, (ux, uy) in enumerate(supports):
        a = sign_point(ux, uy, PLATE_FRONT)
        b = sign_point(ux, uy, TUBE_Y + TUBE_R * 0.7)
        hardware.append(rod(f"decor_neon_clip{i}", a, b, 0.0032, coll, clip, verts=8))
    # electrode boots (where each glass tube is terminated) and their leads back to the plate
    for i, (ux, uy) in enumerate(((55.5, 11), (51, 57))):
        c = sign_point(ux, uy)
        hardware.append(rod(f"decor_neon_boot{i}", c - Vector((0.011, 0, 0)), c + Vector((0.011, 0, 0)),
                            TUBE_R + 0.0016, coll, boot, verts=14, bevel=0.0015))
        hardware.append(rod(f"decor_neon_lead{i}", c, sign_point(ux, uy, PLATE_FRONT), 0.0026, coll, boot,
                            verts=8))
    hw_obj = merged(hardware, "decor_neon_hardware")
    box_uv(hw_obj)
    C.finish(hw_obj, asset="neon_sign", bake_group="decor", lod=True, smooth=40.0)

    # power cable: leaves the plate behind the lower electrode, drops behind the bookshelf
    start = sign_point(51, 57, PLATE_FRONT + PLATE_T)
    wall_y = D - 0.0045
    path = [
        (start.x, start.y, start.z),
        (start.x + 0.004, wall_y - 0.006, start.z - 0.035),
        (start.x + 0.012, wall_y, NEON_Z - PLATE_H / 2 - 0.02),
        (start.x + 0.022, wall_y, 1.90),
        (start.x + 0.012, wall_y, 1.55),
        (start.x + 0.030, wall_y, 1.05),
        (start.x + 0.018, wall_y, 0.55),
        (start.x + 0.024, wall_y, 0.16),
    ]
    lead = C.curve_tube("decor_neon_cable", path, 0.0028, coll, mat=cable, resolution=8, bevel_res=2)
    box_uv(lead)
    C.finish(lead, asset="neon_sign", bake_group="decor", lod=True, smooth=60.0)


# ------------------------------------------------------------------ wall clock (right wall)

CLOCK_Y, CLOCK_Z = 2.42, 1.80


def circle_loop(r, z, n=56):
    return [(math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r, z) for i in range(n)]


def wall_clock(coll):
    case = C.principled("decor_clock_case", "#0e0e10", rough=0.28, metal=0.35, coat=0.3)
    dial = C.principled("decor_clock_dial", "#17171a", rough=0.7)
    mark = C.principled("decor_clock_mark", "#e4e4e7", rough=0.45)
    red = C.principled("decor_clock_red", "#b91c1c", rough=0.4)

    # built face-up in local XY (+Z towards the viewer), then stood on the right wall
    parts = [loft("decor_clock_bezel", [
        circle_loop(0.142, 0.0), circle_loop(0.142, 0.029), circle_loop(0.1375, 0.035),
        circle_loop(0.1295, 0.035), circle_loop(0.1250, 0.031), circle_loop(0.1235, 0.015),
    ], coll, case)]
    parts.append(mesh_from("decor_clock_face", circle_loop(0.1245, 0.016), [tuple(range(56))], coll, dial))

    def bar(name, length, width, angle_deg, inner, z, mat):
        """Radial bar; angle clockwise from 12 o'clock, starting `inner` from the centre."""
        a = math.radians(angle_deg)
        mid = inner + length / 2
        return C.box(name, (width, length, 0.0016), (math.sin(a) * mid, math.cos(a) * mid, z), coll,
                     mat=mat, rot=(0, 0, -a))

    for i in range(12):
        major = i % 3 == 0
        parts.append(bar(f"decor_clock_tick{i}", 0.020 if major else 0.011, 0.0055 if major else 0.0025,
                         i * 30, 0.092 if major else 0.101, 0.0168, mark))
    hours, minutes, seconds = 10, 8, 35  # late evening; hands stay clear of the mark
    parts.append(bar("decor_clock_hour", 0.074, 0.0075, (hours % 12 + minutes / 60) * 30, -0.012, 0.0205, mark))
    parts.append(bar("decor_clock_minute", 0.108, 0.0048, minutes * 6, -0.014, 0.0232, mark))
    parts.append(bar("decor_clock_second", 0.132, 0.0018, seconds * 6, -0.030, 0.0258, red))
    parts.append(C.cylinder("decor_clock_pin", 0.0065, 0.012, (0, 0, 0.022), coll, mat=red, verts=20,
                            bevel=0.0012))
    # small HHT mark under 12 (rectangles from the brand monogram)
    s = 0.030 / 52.0
    for i, (ux, uy, w, h) in enumerate([C.MONO_LINTEL] + C.MONO_FACADE):
        parts.append(C.box(f"decor_clock_mono{i}", (w * s, h * s, 0.0008),
                           ((ux + w / 2 - 32) * s, 0.048 - (uy + h / 2 - 32) * s, 0.0165), coll,
                           mat=red if i == 0 else mark))

    clock = merged(parts, "decor_wall_clock")
    # local X → world -Y (viewer's right), local Y → up, local Z → into the room (-X)
    stand = Matrix(((0, 0, -1, C.ROOM_W - 0.0005),
                    (-1, 0, 0, CLOCK_Y),
                    (0, 1, 0, CLOCK_Z),
                    (0, 0, 0, 1)))
    clock.data.transform(stand)
    clock.data.update()
    box_uv(clock)
    C.finish(clock, asset="clock", bake_group="decor", lod=True)


# ------------------------------------------------------------------ build


def build(ctx):
    coll = C.collection("decor")
    frame_mat = C.principled("decor_frame_black", "#0c0c0e", rough=0.32, coat=0.25, coat_rough=0.12)
    mount_mat = C.principled("decor_mat_white", "#e7e4de", rough=0.85, spec=0.3)
    for key, x in POSTERS:
        poster(key, x, coll, frame_mat, mount_mat)
    neon_sign(coll)
    wall_clock(coll)
