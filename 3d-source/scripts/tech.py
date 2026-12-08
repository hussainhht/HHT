"""Computer & technology props: monitor + arm, laptop, broadcast mic, mouse, headphones + stand,
desk mat + coaster, cables + power brick, two remotes, HHT light cube.
Spec: docs/3d-room/art-direction.md#desk-set. Owner: R-TECH.

Every part is built with its transform baked into the mesh data (`bake()`), so assemblies are
modelled in a convenient local frame and then placed with one matrix. This also sidesteps the
stale `matrix_world` that C.finish() would otherwise apply to freshly created objects.
"""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

import common as C

Z = C.DESK_Z
MAT_T = 0.003                       # desk mat thickness
MAT_TOP = Z + MAT_T
COASTER_TOP = Z + 0.008             # props.py: the glass stands here
CRIMSON = "#ff1a2e"

COLL = None
M_ = {}                             # material cache for this build


# =================================================================== materials

def _bsdf(mat):
    return mat.node_tree.nodes.get("Principled BSDF")


def _coords(nt, scale=(1.0, 1.0, 1.0)):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    return mp.outputs["Vector"]


def _bump(mat, height_socket, strength, distance):
    nt = mat.node_tree
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(height_socket, bump.inputs["Height"])
    nt.links.new(bump.outputs[0], _bsdf(mat).inputs["Normal"])


def grain(mat, scale, strength=0.15, distance=0.0004, rough_var=0.0):
    """Fine noise bump (moulded plastic, powder coat, blasted aluminium) + optional roughness mottling."""
    nt = mat.node_tree
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 3.0
    nt.links.new(_coords(nt), noise.inputs["Vector"])
    _bump(mat, noise.outputs["Fac"], strength, distance)
    if rough_var:
        base = _bsdf(mat).inputs["Roughness"].default_value
        big = nt.nodes.new("ShaderNodeTexNoise")
        big.inputs["Scale"].default_value = 28.0
        big.inputs["Detail"].default_value = 6.0
        nt.links.new(_coords(nt), big.inputs["Vector"])
        rng = nt.nodes.new("ShaderNodeMapRange")
        rng.inputs["From Min"].default_value = 0.3
        rng.inputs["From Max"].default_value = 0.7
        rng.inputs["To Min"].default_value = max(0.02, base - rough_var)
        rng.inputs["To Max"].default_value = min(1.0, base + rough_var)
        nt.links.new(big.outputs["Fac"], rng.inputs["Value"])
        nt.links.new(rng.outputs[0], _bsdf(mat).inputs["Roughness"])
    return mat


def cells(mat, scale, strength, distance, hole=None, base=None):
    """Voronoi cells: leather grain (bump only) or perforation (dark holes when `hole` is given)."""
    nt = mat.node_tree
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = scale
    vor.inputs["Randomness"].default_value = 0.1 if hole else 1.0
    nt.links.new(_coords(nt), vor.inputs["Vector"])
    if hole:
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.36
        ramp.color_ramp.elements[0].color = C.hex_rgb(hole)
        ramp.color_ramp.elements[1].position = 0.52
        ramp.color_ramp.elements[1].color = C.hex_rgb(base)
        nt.links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], _bsdf(mat).inputs["Base Color"])
    _bump(mat, vor.outputs["Distance"], strength, distance)
    return mat


def weave(mat, period, strength, distance):
    """Woven cloth: product of two band textures."""
    nt = mat.node_tree
    out = []
    for axis in ("X", "Y"):
        w = nt.nodes.new("ShaderNodeTexWave")
        w.wave_type = "BANDS"
        w.bands_direction = axis
        w.inputs["Scale"].default_value = math.pi / (10.0 * period)      # Blender bands: sin(20 * scale * x)
        w.inputs["Distortion"].default_value = 1.2
        w.inputs["Detail Scale"].default_value = 2.0
        nt.links.new(_coords(nt), w.inputs["Vector"])
        out.append(w.outputs["Fac"])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(out[0], mul.inputs[0])
    nt.links.new(out[1], mul.inputs[1])
    _bump(mat, mul.outputs[0], strength, distance)
    return mat


def build_materials():
    P = C.principled
    M_.clear()
    M_["black"] = grain(P("tech_plastic_black", "#121215", rough=0.46, spec=0.45), 1400, 0.12, rough_var=0.05)
    M_["black_soft"] = grain(P("tech_plastic_soft", "#0e0e11", rough=0.6, spec=0.4), 900, 0.2, rough_var=0.08)
    M_["hp_shell"] = grain(P("tech_hp_satin", "#222227", rough=0.3, metal=0.25), 1200, 0.1, rough_var=0.05)
    M_["gloss"] = P("tech_glass_black", "#050506", rough=0.09, spec=0.5)
    M_["alu"] = grain(P("tech_alu_spacegrey", "#52555d", rough=0.36, metal=1.0), 2600, 0.08, rough_var=0.04)
    M_["alu_dark"] = grain(P("tech_alu_dark", "#34363c", rough=0.36, metal=1.0), 2200, 0.08, rough_var=0.05)
    M_["steel"] = P("tech_steel", "#a9abb0", rough=0.24, metal=1.0)
    M_["powder"] = grain(P("tech_powdercoat", "#17171a", rough=0.38, metal=0.55), 1100, 0.18, rough_var=0.06)
    M_["keycap"] = grain(P("tech_keycap", "#17171b", rough=0.52, spec=0.45), 1800, 0.1)
    M_["keywell"] = P("tech_keywell", "#060608", rough=0.7, spec=0.3)
    M_["legend"] = P("tech_key_legend", "#8c8e95", rough=0.55)
    M_["trackpad"] = grain(P("tech_trackpad_glass", "#42454c", rough=0.34, metal=0.7), 3000, 0.04)
    M_["rubber"] = grain(P("tech_rubber_black", "#0c0c0e", rough=0.5, spec=0.4), 700, 0.1)
    M_["rubber_white"] = grain(P("tech_rubber_white", "#d9d7d2", rough=0.42), 700, 0.08)
    M_["leather"] = cells(P("tech_leather", "#131215", rough=0.4, spec=0.45), 520, 0.55, 0.0007)
    M_["cloth"] = weave(P("tech_deskmat_cloth", "#101014", rough=0.88, spec=0.22), 0.0016, 0.5, 0.0004)
    M_["stitch"] = weave(P("tech_deskmat_stitch", "#1a1a1f", rough=0.7, spec=0.3), 0.0022, 0.8, 0.0008)
    M_["tone"] = P("tech_mono_tone", "#36363d", rough=0.34, spec=0.5)
    M_["coaster"] = grain(P("tech_coaster_leather", "#0b0b0d", rough=0.78, spec=0.18), 500, 0.35)
    M_["mono_silver"] = P("tech_mono_silver", "#8f9096", rough=0.35, metal=0.6)
    M_["mono_red"] = P("tech_mono_red", "#8e1420", rough=0.4)
    M_["grille"] = cells(P("tech_mic_grille", "#2b2c31", rough=0.34, metal=0.85), 420, 0.9, 0.0009,
                         hole="#030303", base="#43454c")
    M_["speaker"] = cells(P("tech_speaker_perf", "#4a4d54", rough=0.4, metal=0.8), 640, 0.7, 0.0005,
                          hole="#050506", base="#5c6067")
    M_["white"] = grain(P("tech_remote_white", "#d6d4ce", rough=0.38, spec=0.5), 1500, 0.07, rough_var=0.05)
    M_["lcd"] = P("tech_lcd", "#8a9a86", rough=0.14, spec=0.5)
    M_["lcd_ink"] = P("tech_lcd_ink", "#1c231c", rough=0.4)
    M_["btn_grey"] = P("tech_btn_grey", "#4a4b52", rough=0.45)
    M_["btn_light"] = P("tech_btn_light", "#a9aab0", rough=0.45)
    M_["btn_red"] = P("tech_btn_red", "#b3202c", rough=0.4)
    M_["btn_green"] = P("tech_btn_green", "#1f7a46", rough=0.4)
    M_["btn_blue"] = P("tech_btn_blue", "#22509e", rough=0.4)
    M_["btn_amber"] = P("tech_btn_amber", "#b8741f", rough=0.4)
    M_["btn_white"] = P("tech_btn_white", "#d8d8da", rough=0.4)
    M_["led"] = C.emission_mat("tech_led_crimson", CRIMSON, 6.0)
    M_["led_dot"] = C.emission_mat("tech_led_white", "#dfe6ff", 2.0)
    M_["cube_mark"] = C.emission_mat("tech_cube_mark", "#ff5a62", 5.5)
    M_["cube_core"] = C.emission_mat("tech_cube_core", CRIMSON, 2.2)
    M_["acrylic"] = P("tech_acrylic_frost", "#ffc4c8", rough=0.2, transmission=1.0, ior=1.49,
                      emission=CRIMSON, emission_strength=0.12)


def screen_material(ctx, name, filename):
    path = os.path.normpath(os.path.join(ctx["root"], "..", "textures", "screens", filename))
    if os.path.exists(path):
        mat = C.image_mat(name, path, rough=0.22, emission_strength=1.2)
        nt = mat.node_tree
        bsdf = _bsdf(mat)
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
        for node in nt.nodes:
            if node.type == "TEX_IMAGE":
                node.extension = "EXTEND"
    else:
        print(f"[tech] screen texture missing, using placeholder: {filename}")
        mat = C.principled(name + "_off", "#05060a", rough=0.18, spec=0.3,
                           emission="#0b0f1a", emission_strength=1.0)
    mat["emissive"] = True
    return mat


# =================================================================== geometry helpers

def bake(obj):
    """Apply modifiers + transform into mesh data (transform must be up to date first)."""
    bpy.context.view_layer.update()
    C.apply_modifiers(obj)
    C.apply_transform(obj)
    return obj


def xform(objs, matrix):
    for o in objs:
        o.data.transform(matrix)
    return objs


def box(name, size, loc, mat, *, bevel=0.0, seg=2, rot=(0, 0, 0)):
    return bake(C.box(name, size, loc, COLL, mat=mat, bevel=bevel, segments=seg, rot=rot))


def cyl(name, radius, depth, loc, mat, *, verts=24, rot=(0, 0, 0), bevel=0.0, radius_top=None):
    return bake(C.cylinder(name, radius, depth, loc, COLL, mat=mat, verts=verts, rot=rot,
                           bevel=bevel, radius_top=radius_top))


def rod(name, p0, p1, radius, mat, *, verts=14, bevel=0.0):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    return cyl(name, radius, d.length, (p0 + p1) / 2, mat, verts=verts, bevel=bevel,
               rot=d.to_track_quat("Z", "Y").to_euler())


def bar(name, p0, p1, width, height, mat, *, bevel=0.004, seg=3):
    """Rectangular section beam from p0 to p1 (local X = length)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    return box(name, (d.length, width, height), (p0 + p1) / 2, mat, bevel=bevel, seg=seg,
               rot=d.to_track_quat("X", "Z").to_euler())


def _object_from_bm(name, bm, mat, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = C.mesh_object(name, bm, COLL)
    if mat:
        C.assign(obj, mat)
    return obj


def revolve(name, profile, mat, *, seg=32, matrix=None, scale_xy=(1.0, 1.0)):
    """Lathe a [(radius, z), ...] profile around local Z."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * scale_xy[0] * math.cos(2 * math.pi * i / seg),
                                        r * scale_xy[1] * math.sin(2 * math.pi * i / seg), z))
                          for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    obj = _object_from_bm(name, bm, mat)
    if matrix:
        obj.data.transform(matrix)
    return obj


def rrect(w, d, r, seg=6):
    """Counter-clockwise rounded rectangle outline in XY."""
    r = min(r, w / 2 - 1e-5, d / 2 - 1e-5)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90),
                       (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab(name, w, d, h, r, mat, *, loc=(0, 0, 0), bevel=0.0, bseg=2, seg=6):
    """Rounded-corner plate; loc = centre of its bottom face."""
    bm = bmesh.new()
    outline = rrect(w, d, r, seg)
    lo = [bm.verts.new((x, y, 0)) for x, y in outline]
    hi = [bm.verts.new((x, y, h)) for x, y in outline]
    n = len(outline)
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    obj = _object_from_bm(name, bm, mat)
    obj.location = Vector(loc)
    if bevel > 0:
        C.add_bevel(obj, bevel, bseg, angle_deg=40)
    return bake(obj)


def sweep(name, path, section, mat, *, closed=False, up=(0, 1, 0), cap=True):
    """Extrude a 2D section [(u, v)] along a path. u follows `up`, v = tangent x up."""
    path = [Vector(p) for p in path]
    up = Vector(up)
    n = len(path)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(path):
        a = path[(i - 1) % n] if (closed or i > 0) else p
        b = path[(i + 1) % n] if (closed or i < n - 1) else p
        t = (b - a).normalized()
        u = (up - t * up.dot(t)).normalized()
        v = t.cross(u).normalized()
        rings.append([bm.verts.new(p + u * su + v * sv) for su, sv in section])
    m = len(section)
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for k in range(m):
            l = (k + 1) % m
            bm.faces.new((a[k], a[l], b[l], b[k]))
    if cap and not closed:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    return _object_from_bm(name, bm, mat)


def circle_section(r, n=8):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def torus(name, major, minor, mat, *, matrix=None, seg=32, mseg=8):
    """Ring in the local XY plane."""
    path = [(major * math.cos(2 * math.pi * i / seg), major * math.sin(2 * math.pi * i / seg), 0)
            for i in range(seg)]
    obj = sweep(name, path, circle_section(minor, mseg), mat, closed=True, up=(0, 0, 1))
    if matrix:
        obj.data.transform(matrix)
    return obj


def cable(name, points, radius, mat):
    obj = C.curve_tube(name, points, radius, COLL, mat=mat, resolution=10, bevel_res=2)
    for v in obj.data.vertices:                     # bezier overshoot must not sink into floor / back wall
        v.co.z = max(v.co.z, 0.001)
        v.co.y = min(v.co.y, C.ROOM_D - 0.001)
    return obj


def uv_quad(name, corners, mat):
    """Single quad with UV0 = (0,0),(1,0),(1,1),(0,1) for corners BL, BR, TR, TL."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector(c) for c in corners], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for loop, coord in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = coord
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    COLL.objects.link(obj)
    return obj


def mark(name, height, matrix, facade, lintel, *, depth=0.0006):
    """HHT monogram lying in local XY (z = extrusion), re-centred on its bounding box, then placed."""
    obj = bake(C.monogram(name, height, (0, 0, 0), COLL, depth=depth, facade_mat=facade,
                          lintel_mat=lintel, rot=(0, 0, 0)))
    xs = [v.co.x for v in obj.data.vertices]
    ys = [v.co.y for v in obj.data.vertices]
    zs = [v.co.z for v in obj.data.vertices]
    obj.data.transform(Matrix.Translation((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs))))
    obj.data.transform(matrix)
    return obj


def done(parts, name, *, asset, bake_group="desk", interact=None, emissive=False, lod=True, smooth=35.0):
    obj = C.join(parts, name) if len(parts) > 1 else parts[0]
    obj.name = name
    obj.data.name = name
    return C.finish(obj, asset=asset, bake_group=bake_group, lod=lod, interact=interact,
                    emissive=emissive, smooth=smooth)


def T(x, y, z):
    return Matrix.Translation((x, y, z))


def R(deg, axis):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def lerp_keys(keys, t):
    """Piecewise smooth interpolation through [(t, value)]."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            k = (t - t0) / (t1 - t0)
            k = k * k * (3 - 2 * k)
            return v0 + (v1 - v0) * k
    return keys[-1][1]


# =================================================================== 1. monitor + arm

def build_monitor(ctx):
    cx, cy, cz = 3.0, 3.25, 1.18
    pw, ph = 0.62, 0.37
    z0, z1 = cz - ph / 2, cz + ph / 2
    front = cy - 0.0128
    sw = pw - 2 * 0.008
    sh = sw * 9 / 16
    s_top = z1 - 0.008
    s_bot = s_top - sh
    chin = s_bot - z0

    parts = []
    # thin panel slab + raised bezel lip + chin
    parts.append(box("tech_monitor_slab", (pw, 0.0105, ph), (cx, front + 0.0018 + 0.00525, cz), M_["black"],
                     bevel=0.0018))
    by = front + 0.0009
    parts.append(box("tech_bz_t", (pw - 0.001, 0.0018, 0.0076), (cx, by, z1 - 0.0042), M_["gloss"], bevel=0.0005, seg=1))
    for sx in (-1, 1):
        parts.append(box("tech_bz_s", (0.0076, 0.0018, sh), (cx + sx * (pw / 2 - 0.0042), by, s_bot + sh / 2),
                         M_["gloss"], bevel=0.0005, seg=1))
    parts.append(box("tech_bz_chin", (pw - 0.001, 0.0022, chin - 0.0004), (cx, by - 0.0002, z0 + chin / 2),
                     M_["black"], bevel=0.0008))
    # rear electronics housing with vent slots
    parts.append(box("tech_monitor_hump", (0.42, 0.024, 0.235), (cx, cy + 0.0075, cz - 0.04), M_["black_soft"],
                     bevel=0.011, seg=3))
    parts.append(box("tech_monitor_back_upper", (0.54, 0.006, 0.09), (cx, cy - 0.0005, z1 - 0.07), M_["black_soft"],
                     bevel=0.0028))
    for row in (0, 1):
        for i in range(14):
            parts.append(box("tech_vent", (0.011, 0.001, 0.0032),
                             (cx - 0.13 + i * 0.02, cy + 0.0196, cz + 0.045 - row * 0.011), M_["keywell"]))
    # underside OSD joystick + power LED
    parts.append(cyl("tech_osd_nub", 0.0045, 0.007, (cx + 0.22, cy - 0.006, z0 - 0.0025), M_["black"], verts=12,
                     bevel=0.001))
    done(parts, "tech_monitor_body", asset="monitor", interact="monitor")

    dot = box("tech_monitor_powerled", (0.006, 0.0006, 0.0014), (cx + 0.285, front - 0.0001, z0 + 0.007),
              M_["led_dot"])
    done([dot], "tech_monitor_powerled", asset="monitor", interact="monitor", emissive=True, lod=False, smooth=None)

    sy = front + 0.0010
    screen = uv_quad("monitor_screen", [(cx - sw / 2, sy, s_bot), (cx + sw / 2, sy, s_bot),
                                        (cx + sw / 2, sy, s_top), (cx - sw / 2, sy, s_top)],
                     screen_material(ctx, "tech_monitor_screen", "monitor-home.png"))
    C.finish(screen, asset="monitor", bake_group="desk", lod=False, interact="monitor", emissive=True, smooth=None)

    # ---- articulated gas-spring arm, desk clamp at the back edge
    arm = []
    px, py = 3.35, 3.355
    arm.append(box("tech_clamp_top", (0.095, 0.062, 0.012), (px, 3.351, Z + 0.006), M_["powder"], bevel=0.004))
    arm.append(box("tech_clamp_spine", (0.066, 0.012, 0.078), (px, 3.387, Z - 0.027), M_["powder"], bevel=0.003))
    arm.append(box("tech_clamp_jaw", (0.066, 0.062, 0.012), (px, 3.357, Z - 0.060), M_["powder"], bevel=0.003))
    arm.append(cyl("tech_clamp_screw", 0.006, 0.05, (px, 3.35, Z - 0.075), M_["steel"], verts=10))
    arm.append(cyl("tech_clamp_pad", 0.017, 0.006, (px, 3.35, Z - 0.0285), M_["rubber"], verts=16))
    arm.append(cyl("tech_clamp_knob", 0.019, 0.012, (px, 3.35, Z - 0.103), M_["black"], verts=14, bevel=0.003))
    arm.append(cyl("tech_pole_foot", 0.029, 0.016, (px, py, Z + 0.02), M_["powder"], bevel=0.004))
    arm.append(cyl("tech_pole", 0.0165, 0.34, (px, py, Z + 0.012 + 0.17), M_["powder"]))
    arm.append(cyl("tech_pole_cap", 0.0185, 0.012, (px, py, Z + 0.356), M_["black"], bevel=0.004))
    # shoulder collar -> lower arm -> elbow -> upper arm -> tilt head -> VESA
    shoulder = Vector((px, py, 0.912))
    elbow = Vector((3.125, 3.322, 0.928))
    head = Vector((3.012, 3.307, 1.128))
    arm.append(cyl("tech_collar", 0.025, 0.056, shoulder, M_["alu_dark"], bevel=0.004))
    arm.append(bar("tech_arm_lower", shoulder + Vector((-0.012, -0.004, 0.004)),
                   elbow + Vector((0.006, 0, 0.004)), 0.032, 0.040, M_["powder"], bevel=0.012))
    arm.append(rod("tech_arm_spring", shoulder + Vector((-0.02, -0.008, -0.022)),
                   elbow + Vector((0.012, -0.002, -0.014)), 0.0065, M_["alu_dark"]))
    arm.append(cyl("tech_elbow", 0.023, 0.062, elbow + Vector((0, 0, 0.004)), M_["alu_dark"], bevel=0.004))
    arm.append(cyl("tech_elbow_cap", 0.013, 0.004, elbow + Vector((0, 0, 0.037)), M_["steel"], verts=16))
    arm.append(bar("tech_arm_upper", elbow + Vector((-0.004, -0.004, 0.018)), head, 0.030, 0.036, M_["powder"],
                   bevel=0.011))
    arm.append(cyl("tech_head_joint", 0.021, 0.05, head, M_["alu_dark"], rot=(0, math.pi / 2, 0), bevel=0.004))
    vesa = Vector((cx, 3.2745, 1.163))
    arm.append(bar("tech_head_neck", head, vesa + Vector((0, 0.004, 0)), 0.034, 0.03, M_["powder"], bevel=0.007))
    arm.append(box("tech_vesa", (0.115, 0.009, 0.115), vesa, M_["powder"], bevel=0.004))
    for sx in (-1, 1):
        for sz in (-1, 1):
            arm.append(cyl("tech_vesa_screw", 0.0055, 0.004, vesa + Vector((sx * 0.04, 0.0055, sz * 0.04)),
                           M_["steel"], verts=10, rot=(math.pi / 2, 0, 0)))
    done(arm, "tech_monitor_arm", asset="monitor_arm", interact="monitor")


# =================================================================== 2. laptop

KEY_ROWS = (
    (0.56, [1.0] * 15),
    (1.0, [1.0] * 13 + [2.0]),
    (1.0, [1.5] + [1.0] * 12 + [1.5]),
    (1.0, [1.75] + [1.0] * 11 + [2.25]),
    (1.0, [2.25] + [1.0] * 10 + [2.75]),
    (1.0, [1.25, 1.0, 1.0, 1.25, 5.0, 1.25, 1.25]),
)

LAPTOP_M = T(2.35, 3.05, MAT_TOP) @ R(-8, "Z")


def laptop_point(x, y, z):
    return LAPTOP_M @ Vector((x, y, z))


def build_laptop(ctx):
    W, D = 0.31, 0.22
    z_bot, h = 0.0012, 0.0132
    top = z_bot + h
    base = [slab("tech_laptop_deck", W, D, h, 0.011, M_["alu"], loc=(0, 0, z_bot), bevel=0.0022, bseg=3)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            base.append(cyl("tech_laptop_foot", 0.007, 0.0016, (sx * 0.13, sy * 0.085, 0.0008), M_["rubber"], verts=12))
    # keyboard well, trackpad, speaker perforations, opening notch, ports
    unit = 0.0183
    kb_y = 0.036
    base.append(slab("tech_laptop_well", 15 * unit + 0.005, 5.56 * unit + 0.005, 0.0005, 0.004, M_["keywell"],
                     loc=(0, kb_y, top - 0.0002)))
    base.append(slab("tech_laptop_pad_gap", 0.1224, 0.0764, 0.0004, 0.0065, M_["keywell"],
                     loc=(0, -0.0615, top - 0.0002)))
    base.append(slab("tech_laptop_trackpad", 0.121, 0.075, 0.0006, 0.006, M_["trackpad"],
                     loc=(0, -0.0615, top - 0.0002)))
    for sx in (-1, 1):
        base.append(slab("tech_laptop_speaker", 0.0085, 0.098, 0.0004, 0.003, M_["speaker"],
                         loc=(sx * 0.1469, kb_y, top - 0.0002)))
    base.append(box("tech_laptop_notch", (0.052, 0.0016, 0.0028), (0, -D / 2 + 0.0002, top - 0.0016), M_["alu_dark"],
                    bevel=0.0006))
    for sx in (-1, 1):
        for y, ln in ((0.062, 0.010), (0.040, 0.010), (0.012, 0.016)):
            base.append(box("tech_laptop_port", (0.0008, ln, 0.0036), (sx * (W / 2 + 0.0001), y, z_bot + h * 0.48),
                            M_["keywell"], bevel=0.0003, seg=1))
    # hinge barrel
    base.append(cyl("tech_laptop_hinge", 0.0052, 0.232, (0, 0.1045, top + 0.0018), M_["black"], verts=20,
                    rot=(0, math.pi / 2, 0), bevel=0.0012))

    keys = []
    y = kb_y + 5.56 * unit / 2
    for row_i, (hu, widths) in enumerate(KEY_ROWS):
        kh = hu * unit
        x = -7.5 * unit
        for k, wu in enumerate(widths):
            keys.append(box("tech_key", (wu * unit - 0.0026, kh - 0.0026, 0.0016),
                            (x + wu * unit / 2, y - kh / 2, top + 0.0010), M_["keycap"], bevel=0.0007, seg=1))
            # a small printed legend per key (abstract mark, no text)
            lw = 0.0052 if wu > 1.0 else 0.0026 + 0.0008 * ((k + row_i) % 3)
            if not (row_i == 5 and k == 4):
                keys.append(box("tech_legend", (lw, 0.0018 if row_i else 0.0012, 0.0001),
                                (x + wu * unit / 2, y - kh / 2 + 0.001, top + 0.00185), M_["legend"]))
            x += wu * unit
        if row_i == 5:                              # inverted-T arrow cluster
            for col, offs in ((0, (-1,)), (1, (1, -1)), (2, (-1,))):
                for o in offs:
                    keys.append(box("tech_key_arrow", (unit - 0.0026, kh / 2 - 0.0018, 0.0016),
                                    (x + (col + 0.5) * unit, y - kh / 2 + o * kh / 4, top + 0.0010),
                                    M_["keycap"], bevel=0.0006, seg=1))
        y -= kh

    # ---- lid, modelled upright (x = width, z = up, front face -y) then tipped 20 deg back
    LH, LT = 0.215, 0.0052
    upright = T(0, 0, LH / 2) @ R(90, "X")          # slab XY -> XZ, extrusion towards -y
    lid = [slab("tech_laptop_lid_shell", W, LH, LT, 0.011, M_["alu"], bevel=0.0018, bseg=3)]
    xform(lid, upright)
    glass = slab("tech_laptop_glass", W - 0.0036, LH - 0.0036, 0.0005, 0.0095, M_["gloss"], loc=(0, 0, LT - 0.0001))
    xform([glass], upright)
    lid.append(glass)
    cam_dot = cyl("tech_laptop_cam", 0.0017, 0.0006, (0, -LT - 0.0006, LH - 0.0052), M_["alu_dark"], verts=10,
                  rot=(math.pi / 2, 0, 0))
    lid.append(cam_dot)

    sw = 0.296
    sh = sw / 1.6
    s0 = 0.021
    sy = -LT - 0.0007
    screen = uv_quad("laptop_screen", [(-sw / 2, sy, s0), (sw / 2, sy, s0), (sw / 2, sy, s0 + sh), (-sw / 2, sy, s0 + sh)],
                     screen_material(ctx, "tech_laptop_screen", "laptop-github.png"))

    lid_m = LAPTOP_M @ T(0, 0.1085, top + 0.0045) @ R(-20, "X")
    xform(lid, lid_m)
    xform([screen], lid_m)
    xform(base + keys, LAPTOP_M)

    done(base, "tech_laptop_base", asset="laptop", interact="laptop")
    done(keys, "tech_laptop_keys", asset="laptop", interact="laptop", smooth=30.0)
    done(lid, "tech_laptop_lid", asset="laptop", interact="laptop")
    C.finish(screen, asset="laptop", bake_group="desk", lod=False, interact="laptop", emissive=True, smooth=None)


# =================================================================== 3. broadcast microphone

MIC_BASE = Vector((2.0, 2.95, Z))
MIC_P = Vector((2.068, 2.905, 1.035))                       # centre of the mic body
MIC_AXIS = (Vector((2.45, 2.2, 1.14)) - MIC_P).normalized()  # towards the seated person


def build_microphone():
    stand = []
    stand.append(revolve("tech_mic_base", [(0, 0), (0.054, 0), (0.058, 0.003), (0.058, 0.014), (0.055, 0.019),
                                           (0.040, 0.0225), (0.016, 0.024), (0, 0.024)],
                         M_["powder"], seg=40, matrix=T(*MIC_BASE)))
    stand.append(torus("tech_mic_base_ring", 0.0555, 0.0011, M_["steel"], matrix=T(MIC_BASE.x, MIC_BASE.y, Z + 0.0182),
                       seg=40, mseg=6))
    j0 = Vector((MIC_BASE.x, MIC_BASE.y, Z + 0.135))
    stand.append(rod("tech_mic_post", (MIC_BASE.x, MIC_BASE.y, Z + 0.022), j0, 0.0095, M_["powder"]))
    stand.append(cyl("tech_mic_post_boss", 0.015, 0.022, (MIC_BASE.x, MIC_BASE.y, Z + 0.033), M_["alu_dark"], bevel=0.003))

    frame = T(*MIC_P) @ MIC_AXIS.to_track_quat("Z", "Y").to_matrix().to_4x4()
    down = Vector((0, 0, -1))
    down = (down - MIC_AXIS * down.dot(MIC_AXIS)).normalized()     # perpendicular to the mic, towards floor
    side = MIC_AXIS.cross(down).normalized()
    j1 = MIC_P - MIC_AXIS * 0.022 + down * 0.078

    def knob(name, at, axis):
        axis = Vector(axis).normalized()
        out = [rod(name, at - axis * 0.013, at + axis * 0.013, 0.015, M_["alu_dark"], verts=20, bevel=0.003),
               rod(name + "_screw", at - axis * 0.02, at + axis * 0.02, 0.0055, M_["steel"], verts=10),
               rod(name + "_wheel", at + axis * 0.017, at + axis * 0.024, 0.011, M_["black"], verts=12, bevel=0.0015)]
        return out

    hinge_axis = (j1 - j0).cross(Vector((0, 0, 1)))
    stand += knob("tech_mic_knob_low", j0, hinge_axis)
    stand.append(rod("tech_mic_boom", j0, j1, 0.0085, M_["powder"]))
    stand += knob("tech_mic_knob_high", j1, side)
    done(stand, "tech_mic_stand", asset="microphone")

    # shock mount: two cradle rings, inner collars, elastic suspension, yoke to the boom
    mount = []
    ring_s = (-0.050, 0.000)
    for i, s in enumerate(ring_s):
        at = frame @ T(0, 0, s)
        mount.append(torus(f"tech_mic_ring{i}", 0.047, 0.0042, M_["powder"], matrix=at, seg=36, mseg=8))
        mount.append(torus(f"tech_mic_collar{i}", 0.0288, 0.0028, M_["black"], matrix=at, seg=28, mseg=6))
        for k in range(8):
            a0 = 2 * math.pi * k / 8
            a1 = a0 + (0.42 if k % 2 else -0.42)
            p_out = at @ Vector((0.045 * math.cos(a0), 0.045 * math.sin(a0), 0))
            p_in = at @ Vector((0.029 * math.cos(a1), 0.029 * math.sin(a1), 0))
            mount.append(rod(f"tech_mic_elastic{i}_{k}", p_out, p_in, 0.0013, M_["rubber"], verts=6))
    for sgn in (-1, 1):
        edge = side * sgn * 0.047
        a = MIC_P + MIC_AXIS * ring_s[0] + edge
        b = MIC_P + MIC_AXIS * ring_s[1] + edge
        mount.append(rod("tech_mic_strut", a, b, 0.0036, M_["powder"], verts=10))
        mid = (a + b) / 2
        mount.append(cable("tech_mic_yoke", [mid, MIC_P - MIC_AXIS * 0.024 + side * sgn * 0.038 + down * 0.050,
                                             j1 + side * sgn * 0.012], 0.0042, M_["powder"]))
    done(mount, "tech_mic_mount", asset="microphone")

    # capsule body, trim ring and perforated grille
    head = []
    head.append(revolve("tech_mic_body", [(0, -0.088), (0.016, -0.088), (0.023, -0.085), (0.0262, -0.076),
                                          (0.0268, 0.010), (0.0282, 0.012), (0.0282, 0.018), (0.0268, 0.020),
                                          (0.0268, 0.022), (0, 0.022)], M_["powder"], seg=36, matrix=frame))
    head.append(revolve("tech_mic_grille", [(0.0285, 0.022), (0.0312, 0.027), (0.0315, 0.068), (0.0300, 0.078),
                                            (0.0245, 0.086), (0.0140, 0.0905), (0, 0.0915)],
                        M_["grille"], seg=36, matrix=frame))
    head.append(torus("tech_mic_trim", 0.0302, 0.0018, M_["steel"], matrix=frame @ T(0, 0, 0.0235), seg=36, mseg=6))
    head.append(torus("tech_mic_seam", 0.0317, 0.0011, M_["alu_dark"], matrix=frame @ T(0, 0, 0.066), seg=36, mseg=6))
    for k in range(12):
        a = 2 * math.pi * k / 12
        pts = [frame @ Vector((r * math.cos(a), r * math.sin(a), s))
               for r, s in ((0.0305, 0.025), (0.0319, 0.045), (0.0317, 0.068), (0.0298, 0.079), (0.0242, 0.0867),
                            (0.0138, 0.0912))]
        head.append(sweep("tech_mic_rib", pts, circle_section(0.00055, 4), M_["alu_dark"], up=(side.x, side.y, side.z)))
    # gain dial, status ring, XLR socket
    dial_at = MIC_P - MIC_AXIS * 0.045 - down * 0.0265
    head.append(rod("tech_mic_dial", dial_at, dial_at - down * 0.006, 0.0075, M_["alu_dark"], verts=16, bevel=0.0012))
    head.append(rod("tech_mic_xlr", MIC_P - MIC_AXIS * 0.087, MIC_P - MIC_AXIS * 0.108, 0.0105, M_["black"], bevel=0.002))
    done(head, "tech_mic_head", asset="microphone")

    led = torus("tech_mic_led", 0.02725, 0.0009, M_["led"], matrix=frame @ T(0, 0, -0.062), seg=36, mseg=6)
    done([led], "tech_mic_led", asset="microphone", emissive=True, lod=False)


# =================================================================== 4. ergonomic mouse

MOUSE_M = T(2.85, 2.86, MAT_TOP) @ R(7, "Z")
MOUSE_L = 0.122


def mouse_half_width(t, left):
    end = max(0.0, 1.0 - abs(2 * t - 1) ** (2.6 if t < 0.5 else 4.0)) ** 0.5
    w = lerp_keys([(0, 0.0318), (0.28, 0.0338), (0.55, 0.0292), (0.80, 0.0305), (1.0, 0.0292)], t)
    if left:
        w *= 1.0 - 0.10 * math.exp(-((t - 0.55) / 0.17) ** 2)
    else:
        w *= 0.97
    return w * end


def mouse_height(t):
    return lerp_keys([(0, 0.019), (0.12, 0.032), (0.36, 0.0405), (0.55, 0.0368), (0.75, 0.028),
                      (0.92, 0.021), (1.0, 0.015)], t)


def mouse_top(t, x=0.0):
    w = mouse_half_width(t, x < 0)
    h = mouse_height(t)
    if w < 1e-5:
        return h
    c = min(1.0, (abs(x) / w) ** (1 / 0.72))
    s = math.sqrt(max(0.0, 1 - c * c))
    return 0.0095 + (h - 0.0095) * s ** 0.82 * (1.0 + 0.09 * (-x / w))


def build_mouse():
    n_t, n_phi = 40, 26
    ts = [0.002 + 0.996 * (1 - math.cos(math.pi * i / n_t)) / 2 for i in range(n_t + 1)]
    bm = bmesh.new()
    rings = []
    for t in ts:
        y = (t - 0.5) * MOUSE_L
        pts = []
        wl, wr = mouse_half_width(t, True), mouse_half_width(t, False)
        pts.append((wr * 0.93, y, 0.0012))
        pts.append((wr * 0.99, y, 0.0035))
        for k in range(n_phi + 1):
            phi = math.pi * k / n_phi
            cp, sp = math.cos(phi), math.sin(phi)
            w = wr if cp >= 0 else wl
            x = w * math.copysign(abs(cp) ** 0.72, cp)
            z = 0.0095 + (mouse_height(t) - 0.0095) * abs(sp) ** 0.82 * (1.0 + 0.09 * (-x / max(w, 1e-5)))
            pts.append((x, y, z))
        pts.append((-wl * 0.99, y, 0.0035))
        pts.append((-wl * 0.93, y, 0.0012))
        rings.append([bm.verts.new(p) for p in pts])
    m = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(m - 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bm.faces.new((a[m - 1], a[0], b[0], b[m - 1]))          # flat underside
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    body = _object_from_bm("tech_mouse_shell", bm, M_["black_soft"])
    parts = [body]

    # button split + palm seam, following the surface
    split = [(0.0, (t - 0.5) * MOUSE_L, mouse_top(t) + 0.0001) for t in [0.60 + 0.375 * i / 14 for i in range(15)]]
    parts.append(sweep("tech_mouse_split", split, circle_section(0.0007, 5), M_["keywell"], up=(1, 0, 0)))
    cross = []
    for i in range(21):
        u = -0.92 + 1.84 * i / 20
        t = 0.555 + 0.035 * u * u
        x = u * mouse_half_width(t, u < 0)
        cross.append((x, (t - 0.5) * MOUSE_L, mouse_top(t, x) + 0.0001))
    parts.append(sweep("tech_mouse_cross", cross, circle_section(0.00055, 5), M_["keywell"], up=(0, 1, 0)))

    # scroll wheel in a dark slot, DPI button
    tw = 0.775
    wz = mouse_top(tw) - 0.0052
    wy = (tw - 0.5) * MOUSE_L
    parts.append(box("tech_mouse_slot", (0.0125, 0.026, 0.002), (0, wy, mouse_top(tw) - 0.0004), M_["keywell"],
                     bevel=0.0008, rot=(math.radians(-17), 0, 0)))
    parts.append(cyl("tech_mouse_wheel", 0.0102, 0.0072, (0, wy, wz), M_["rubber"], verts=28,
                     rot=(0, math.pi / 2, 0), bevel=0.0014))
    parts.append(torus("tech_mouse_wheel_ring", 0.0103, 0.00045, M_["steel"],
                       matrix=T(0, wy, wz) @ R(90, "Y"), seg=32, mseg=5))
    td = 0.66
    parts.append(box("tech_mouse_dpi", (0.006, 0.011, 0.0022), (0, (td - 0.5) * MOUSE_L, mouse_top(td) - 0.0001),
                     M_["alu_dark"], bevel=0.001, rot=(math.radians(-17), 0, 0)))
    # thumb buttons
    for i, t in enumerate((0.47, 0.62)):
        x = -mouse_half_width(t, True) * 0.955
        parts.append(box("tech_mouse_side", (0.0034, 0.0155, 0.0058), (x, (t - 0.5) * MOUSE_L, 0.0185), M_["alu_dark"],
                         bevel=0.0016, rot=(0, math.radians(14), 0)))
    xform(parts, MOUSE_M)
    done(parts, "tech_mouse_body", asset="mouse", smooth=48.0)

    # LED light band around the base
    outline = []
    for t in ts[1:-1]:
        outline.append((mouse_half_width(t, False), (t - 0.5) * MOUSE_L))
    for t in reversed(ts[1:-1]):
        outline.append((-mouse_half_width(t, True), (t - 0.5) * MOUSE_L))
    bm = bmesh.new()
    lo, hi = [], []
    for x, y in outline:
        lo.append(bm.verts.new((x * 1.022, y * 1.006, 0.0042)))
        hi.append(bm.verts.new((x * 1.034, y * 1.008, 0.0068)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    led = _object_from_bm("mouse_led", bm, M_["led"], recalc=False)
    led.data.transform(MOUSE_M)
    done([led], "mouse_led", asset="mouse", emissive=True, lod=False, smooth=60.0)


# =================================================================== 5. headphones + stand (bookshelf)

def build_headphones():
    place = T(1.17, 3.232, 0.45) @ R(-38, "Z")
    zc = 0.128                          # ear-cup centre above the shelf board

    stand = [revolve("tech_hp_base", [(0, 0), (0.058, 0), (0.060, 0.003), (0.060, 0.009), (0.056, 0.012),
                                      (0.018, 0.0135), (0, 0.0135)], M_["powder"], seg=40)]
    stand.append(torus("tech_hp_base_ring", 0.0575, 0.0009, M_["steel"], matrix=T(0, 0, 0.0112), seg=40, mseg=5))
    stand.append(box("tech_hp_post", (0.020, 0.012, 0.234), (0, 0, 0.013 + 0.117), M_["alu_dark"], bevel=0.004, seg=3))

    def band_point(theta, inset=0.0):
        c, s = math.cos(theta), math.sin(theta)
        x = (0.081 - inset) * math.copysign(abs(c) ** 0.8, c)
        z = zc + 0.060 + (0.077 - inset) * abs(s) ** 0.8
        return (x, 0.0, z)

    def arc(a0, a1, n, inset=0.0):
        return [band_point(math.radians(a0 + (a1 - a0) * i / n), inset) for i in range(n + 1)]

    saddle = sweep("tech_hp_saddle", arc(62, 118, 12, 0.0182), rrect(0.044, 0.008, 0.003, 3), M_["powder"])
    stand.append(saddle)
    xform(stand, place)
    done(stand, "tech_headphone_stand", asset="headphones", bake_group="shelf", interact="headphones")

    parts = []
    parts.append(sweep("tech_hp_band", arc(0, 180, 40), rrect(0.027, 0.0068, 0.0028, 3), M_["hp_shell"]))
    parts.append(sweep("tech_hp_band_pad", arc(38, 142, 24, 0.0087), rrect(0.025, 0.0108, 0.005, 4), M_["leather"]))
    parts.append(sweep("tech_hp_band_inlay", [(p[0] * 1.045, 0, p[2] + 0.0012) for p in arc(50, 130, 18)],
                       rrect(0.008, 0.0014, 0.0006, 2), M_["alu_dark"]))
    ry, rz = 0.039, 0.049
    for s in (-1, 1):
        # cup frame: local +Z points outwards from the head
        cup = T(s * 0.059, 0, zc) @ R(s * 90, "Y")
        # in the cup frame local X maps to world Z, local Y to world Y
        shell = revolve("tech_hp_shell", [(0, -0.002), (0.97, -0.002), (1.0, 0.002), (1.02, 0.008), (0.99, 0.017),
                                          (0.88, 0.0235), (0.62, 0.0272), (0, 0.0285)],
                        M_["hp_shell"], seg=40, matrix=cup, scale_xy=(rz, ry))
        parts.append(shell)
        parts.append(revolve("tech_hp_plate", [(0, 0.027), (0.60, 0.027), (0.62, 0.0285), (0.56, 0.0305), (0, 0.0312)],
                             M_["alu_dark"], seg=40, matrix=cup, scale_xy=(rz, ry)))
        accent = sweep("tech_hp_accent", [(rz * 0.66 * math.cos(2 * math.pi * i / 36), ry * 0.66 * math.sin(2 * math.pi * i / 36),
                                           0.0288) for i in range(36)], circle_section(0.0013, 6), M_["steel"],
                       closed=True, up=(0, 0, 1))
        accent.data.transform(cup)
        parts.append(accent)
        parts.append(revolve("tech_hp_driver", [(0, -0.0035), (0.70, -0.0035), (0.70, -0.001), (0, -0.001)],
                             M_["grille"], seg=32, matrix=cup, scale_xy=(rz, ry)))
        ring = [(0.0385 * math.cos(2 * math.pi * i / 40), 0.0292 * math.sin(2 * math.pi * i / 40), -0.0095)
                for i in range(40)]
        cushion = sweep("tech_hp_cushion", ring, [(0.0092 * math.cos(a), 0.0106 * math.sin(a))
                                                  for a in (2 * math.pi * k / 12 for k in range(12))],
                        M_["leather"], closed=True, up=(0, 0, 1))
        cushion.data.transform(cup)
        parts.append(cushion)
        # yoke fork with pivot screws, slider stem up into the headband
        px = s * 0.069
        fork = [(px, -(ry + 0.004), zc)]
        for i in range(1, 12):
            a = math.pi - math.pi * i / 12
            fork.append((px, (ry + 0.004) * math.cos(a), zc + (rz + 0.007) * math.sin(a) ** 0.75))
        fork.append((px, ry + 0.004, zc))
        parts.append(sweep("tech_hp_yoke", fork, rrect(0.0085, 0.0048, 0.002, 2), M_["alu_dark"], up=(1, 0, 0)))
        for sy in (-1, 1):
            parts.append(cyl("tech_hp_pivot", 0.006, 0.006, (px, sy * (ry + 0.0035), zc), M_["steel"], verts=14,
                             rot=(math.pi / 2, 0, 0), bevel=0.001))
        parts.append(rod("tech_hp_stem", (px, 0, zc + rz + 0.005), (s * 0.081, 0, zc + 0.062), 0.0052, M_["steel"]))
        parts.append(box("tech_hp_slider", (0.0105, 0.021, 0.022), (s * 0.0808, 0, zc + 0.066), M_["black"],
                         bevel=0.0035, seg=3))
    xform(parts, place)
    done(parts, "tech_headphones", asset="headphones", bake_group="shelf", interact="headphones", smooth=45.0)


# =================================================================== 6. desk mat + coaster

def build_mat_and_coaster():
    mx, my = 2.55, 3.0
    mat = [slab("tech_mat_cloth", 0.90, 0.40, MAT_T, 0.016, M_["cloth"], loc=(mx, my, Z), bevel=0.0009)]
    edge = [(mx + x, my + y, MAT_TOP - 0.0007) for x, y in rrect(0.894, 0.394, 0.0135, 6)]
    # subdivide the straight runs so the stitched edge keeps its cross-section at the corners
    path = []
    for a, b in zip(edge, edge[1:] + edge[:1]):
        a, b = Vector(a), Vector(b)
        path.append(a)
        if (b - a).length > 0.05:
            path += [a.lerp(b, 0.012 / (b - a).length), a.lerp(b, 1 - 0.012 / (b - a).length)]
    mat.append(sweep("tech_mat_stitch", path, circle_section(0.0013, 6), M_["stitch"], closed=True, up=(0, 0, 1)))
    done(mat, "tech_deskmat", asset="desk_mat")

    mono = mark("tech_deskmat_mono", 0.030, T(2.933, 2.838, MAT_TOP - 0.0001), M_["tone"], M_["tone"], depth=0.0005)
    done([mono], "tech_deskmat_mono", asset="desk_mat", lod=False, smooth=None)

    cx, cy, r = 2.30, 2.82, 0.054
    coaster = [revolve("tech_coaster_disc", [(0, 0), (r - 0.002, 0), (r, 0.002), (r, 0.0062), (r - 0.0018, 0.008),
                                             (0, 0.008)], M_["coaster"], seg=48, matrix=T(cx, cy, Z))]
    coaster.append(torus("tech_coaster_rim", r - 0.0036, 0.0004, M_["stitch"], matrix=T(cx, cy, COASTER_TOP - 0.0001),
                         seg=48, mseg=4))
    done(coaster, "tech_coaster", asset="coaster")
    mono = mark("tech_coaster_mono", 0.0105, T(cx, cy - 0.0445, COASTER_TOP - 0.0001), M_["mono_silver"],
                M_["mono_red"], depth=0.0005)
    done([mono], "tech_coaster_mono", asset="coaster", lod=False, smooth=None)


# =================================================================== 7. cables + power brick

def build_cables():
    r = 0.0026
    zd = Z + r                                   # resting on the desk
    zm = MAT_TOP + r                             # resting on the mat

    brick = [slab("tech_brick_body", 0.112, 0.052, 0.029, 0.009, M_["black"], loc=(3.30, 3.30, Z), bevel=0.0045, bseg=3)]
    brick.append(slab("tech_brick_label", 0.058, 0.028, 0.0003, 0.002, M_["black_soft"], loc=(3.296, 3.30, Z + 0.0289)))
    for i in range(3):
        brick.append(box("tech_brick_print", (0.034 - i * 0.007, 0.0014, 0.0001),
                         (3.288 - i * 0.0035, 3.306 - i * 0.005, Z + 0.02935), M_["btn_grey"]))
    for x in (3.2415, 3.3585):
        brick.append(cyl("tech_brick_relief", 0.0048, 0.012, (x, 3.30, Z + 0.0135), M_["rubber"], verts=12,
                         rot=(0, math.pi / 2, 0), bevel=0.001))
    done(brick, "tech_power_brick", asset="power_brick")

    dot = box("tech_brick_led", (0.0035, 0.0006, 0.0018), (3.333, 3.2737, Z + 0.016), M_["led_dot"])
    done([dot], "tech_brick_led", asset="power_brick", emissive=True, lod=False, smooth=None)

    # white laptop charger: laptop right-hand port -> along the back of the mat -> brick
    white = []
    plug_at = laptop_point(0.164, 0.062, 0.0078)
    white.append(box("tech_plug_white", (0.016, 0.0095, 0.0062), plug_at, M_["rubber_white"], bevel=0.0022,
                     rot=(0, 0, math.radians(-8))))
    white.append(box("tech_plug_tip", (0.004, 0.0075, 0.003), laptop_point(0.1556, 0.062, 0.0078), M_["steel"],
                     rot=(0, 0, math.radians(-8))))
    white.append(cable("tech_cable_charger", [
        laptop_point(0.171, 0.062, 0.0078), laptop_point(0.196, 0.062, 0.006),
        (2.575, 3.075, zm), (2.60, 3.17, zm), (2.69, 3.235, zd), (2.80, 3.215, zd), (2.93, 3.262, zd),
        (3.02, 3.352, zd), (3.15, 3.360, zd), (3.212, 3.325, Z + 0.011), (3.238, 3.30, Z + 0.0135),
    ], r * 0.9, M_["rubber_white"]))
    done(white, "tech_cable_white", asset="cables")

    black = []
    # brick mains lead: over the back edge and down to the floor
    black.append(cable("tech_cable_mains", [
        (3.362, 3.30, Z + 0.0135), (3.392, 3.301, Z + 0.011), (3.415, 3.318, zd), (3.43, 3.355, zd),
        (3.432, 3.386, zd + 0.002), (3.432, 3.394, Z - 0.05), (3.42, 3.392, 0.46), (3.40, 3.378, 0.14),
        (3.33, 3.355, 0.012), (3.18, 3.34, 0.006),
    ], 0.0032, M_["rubber"]))
    # monitor power
    black.append(cable("tech_cable_monitor_power", [
        (3.055, 3.265, 1.04), (3.056, 3.268, 1.012), (3.07, 3.30, 0.93), (3.105, 3.352, 0.845),
        (3.14, 3.389, 0.79), (3.155, 3.393, 0.71), (3.18, 3.39, 0.46), (3.17, 3.378, 0.11), (3.22, 3.34, 0.006),
    ], 0.0034, M_["rubber"]))
    # monitor video: loops lower, touches the desk, then drops behind it
    black.append(cable("tech_cable_monitor_video", [
        (2.945, 3.265, 1.04), (2.944, 3.272, 1.005), (2.925, 3.30, 0.90), (2.875, 3.30, 0.812),
        (2.84, 3.318, Z + 0.004), (2.80, 3.36, Z + 0.004), (2.78, 3.392, Z - 0.005), (2.775, 3.394, 0.66),
        (2.80, 3.388, 0.35), (2.85, 3.375, 0.08), (2.93, 3.35, 0.006),
    ], 0.0034, M_["rubber"]))
    for x in (3.055, 2.945):
        black.append(box("tech_cable_boot", (0.012, 0.008, 0.018), (x, 3.265, 1.044), M_["rubber"], bevel=0.0025))
    # spare lead, loosely coiled beside the brick
    cx, cy = 3.158, 3.268
    coil = [(3.243, 3.292, Z + 0.011), (3.215, 3.30, zd)]
    steps = 22
    for i in range(steps + 1):
        a = math.radians(40) + 2 * math.pi * 2.25 * i / steps
        wob = 0.046 + 0.006 * math.sin(i * 1.7)
        coil.append((cx + wob * math.cos(a) + 0.003 * math.sin(i * 0.9), cy + wob * 0.86 * math.sin(a),
                     zd + 0.0058 * (i / steps) + 0.001 * math.sin(i * 2.3) ** 2))
    coil.append((3.10, 3.345, zd + 0.001))
    coil.append((3.07, 3.385, zd + 0.002))
    coil += [(3.062, 3.395, Z - 0.09), (3.07, 3.388, 0.42), (3.075, 3.372, 0.08), (3.02, 3.345, 0.006)]
    black.append(cable("tech_cable_spare", coil, r, M_["rubber"]))
    # microphone lead
    xlr = MIC_P - MIC_AXIS * 0.106
    black.append(cable("tech_cable_mic", [
        xlr, xlr - MIC_AXIS * 0.03, (1.975, 3.055, 0.93), (1.945, 3.10, 0.81), (1.95, 3.17, zd),
        (2.02, 3.26, zd), (2.005, 3.345, zd), (1.995, 3.39, Z - 0.005), (1.995, 3.394, 0.62), (2.01, 3.385, 0.30), (2.04, 3.37, 0.06), (2.13, 3.35, 0.006),
    ], 0.003, M_["rubber"]))
    done(black, "tech_cables_black", asset="cables")


# =================================================================== 8. remotes

def build_remotes():
    # dark lighting remote
    m = T(3.25, 2.85, Z) @ R(15, "Z")
    W, L, H = 0.052, 0.148, 0.0155
    parts = [slab("tech_tv_body", W, L, H, 0.012, M_["black"], bevel=0.0052, bseg=3)]
    parts.append(slab("tech_tv_face", W - 0.009, L - 0.012, 0.0005, 0.008, M_["gloss"], loc=(0, -0.001, H - 0.0002)))
    parts.append(slab("tech_tv_ir", 0.018, 0.005, 0.006, 0.002, M_["gloss"], loc=(0, L / 2 - 0.0016, 0.006)))

    def button(name, x, y, mat, rad=0.0042):
        return revolve(name, [(rad, 0), (rad, 0.0014), (rad * 0.82, 0.0025), (0, 0.0028)], mat, seg=14,
                       matrix=T(x, y, H))

    parts.append(button("tech_tv_power", -0.0125, 0.056, M_["btn_red"], 0.005))
    parts.append(button("tech_tv_on", 0.0125, 0.056, M_["btn_white"], 0.005))
    rows = [("btn_red", "btn_green", "btn_blue", "btn_white"),
            ("btn_amber", "btn_green", "btn_blue", "btn_grey"),
            ("btn_amber", "btn_green", "btn_blue", "btn_grey"),
            ("btn_red", "btn_grey", "btn_blue", "btn_grey"),
            ("btn_grey", "btn_grey", "btn_grey", "btn_grey"),
            ("btn_grey", "btn_grey", "btn_grey", "btn_grey")]
    for j, row in enumerate(rows):
        for i, key in enumerate(row):
            parts.append(button("tech_tv_btn", -0.0159 + i * 0.0106, 0.036 - j * 0.0182, M_[key]))
    xform(parts, m)
    done(parts, "tech_remote_tv", asset="tv_remote", interact="remote", smooth=40.0)

    # white air-conditioner remote with a segmented LCD
    m = T(3.42, 2.80, Z) @ R(-9, "Z")
    W, L, H = 0.057, 0.142, 0.019
    parts = [slab("tech_ac_body", W, L, H, 0.013, M_["white"], bevel=0.006, bseg=3)]
    parts.append(slab("tech_ac_bezel", 0.046, 0.046, 0.0006, 0.005, M_["btn_light"], loc=(0, 0.036, H - 0.0002)))
    parts.append(slab("tech_ac_lcd", 0.041, 0.040, 0.0004, 0.003, M_["lcd"], loc=(0, 0.036, H + 0.0002)))
    zl = H + 0.00065
    seg_pos = {"a": (0, 0.0085, 0.0062, 0.0017), "g": (0, 0, 0.0062, 0.0017), "d": (0, -0.0085, 0.0062, 0.0017),
               "b": (0.0042, 0.0043, 0.0017, 0.0066), "c": (0.0042, -0.0043, 0.0017, 0.0066),
               "f": (-0.0042, 0.0043, 0.0017, 0.0066), "e": (-0.0042, -0.0043, 0.0017, 0.0066)}
    for dx, segs in ((-0.0095, "abged"), (0.0045, "fgbc")):             # "24"
        for s in segs:
            x, y, w, h = seg_pos[s]
            parts.append(box("tech_ac_digit", (w, h, 0.0001), (dx + x, 0.037 + y, zl), M_["lcd_ink"]))
    parts.append(cyl("tech_ac_degree", 0.0016, 0.0001, (0.0138, 0.045, zl), M_["lcd_ink"], verts=10))
    for i in range(4):
        parts.append(box("tech_ac_fanbar", (0.0022, 0.002 + i * 0.0012, 0.0001),
                         (-0.012 + i * 0.0042, 0.0205 + i * 0.0006, zl), M_["lcd_ink"]))

    parts.append(slab("tech_ac_power", 0.017, 0.0095, 0.0026, 0.0045, M_["btn_red"], loc=(0, -0.0005, H - 0.0004),
                      bevel=0.0008))
    for j in range(3):
        for i in range(3):
            parts.append(slab("tech_ac_btn", 0.012, 0.0088, 0.0022, 0.0038, M_["btn_light"],
                              loc=(-0.0155 + i * 0.0155, -0.017 - j * 0.0155, H - 0.0004), bevel=0.0007))
    xform(parts, m)
    done(parts, "tech_remote_ac", asset="ac_remote", smooth=40.0)


# =================================================================== 9. HHT light cube

def build_lightcube():
    m = T(3.30, 3.22, Z) @ R(-24, "Z")
    base = [slab("tech_cube_base", 0.094, 0.094, 0.008, 0.007, M_["powder"], bevel=0.0018)]
    xform(base, m)
    done(base, "tech_lightcube_base", asset="lightcube", interact="lightcube")

    shell = slab("tech_lightcube_shell", 0.09, 0.09, 0.082, 0.007, M_["acrylic"], loc=(0, 0, 0.008),
                 bevel=0.0045, bseg=3)
    xform([shell], m)
    done([shell], "tech_lightcube_shell", asset="lightcube", interact="lightcube", emissive=True, lod=False)

    glow = [slab("tech_cube_core", 0.070, 0.070, 0.004, 0.006, M_["cube_core"], loc=(0, 0, 0.0095))]
    upright = T(0, -0.0402, 0.058) @ R(90, "X")
    glow.append(mark("tech_cube_logo", 0.034, upright, M_["cube_mark"], M_["cube_mark"], depth=0.0012))
    text = bake(C.text_mesh("tech_cube_text", "HHT", (0, 0, 0), COLL, size=0.0165, extrude=0.0004,
                            mat=M_["cube_mark"], rot=(math.pi / 2, 0, 0)))
    text.data.transform(T(0, -0.0408, 0.028))
    glow.append(text)
    xform(glow, m)
    done(glow, "tech_lightcube_glow", asset="lightcube", interact="lightcube", emissive=True, lod=False, smooth=None)


# =================================================================== module entry

def build(ctx):
    global COLL
    COLL = C.collection("tech")
    build_materials()
    build_monitor(ctx)
    build_laptop(ctx)
    build_microphone()
    build_mouse()
    build_headphones()
    build_mat_and_coaster()
    build_cables()
    build_remotes()
    build_lightcube()
    print(f"[tech] {C.stats(list(COLL.objects))}")
