"""Bookshelf contents for the Crimson Room (metres, Z-up).

Collection: "shelf". Spec: docs/3d-room/art-direction.md#bookshelf-geometry-and-slot-allocation.
Carcass lives in furniture.py (inner x 1.018..1.782, y 3.08..3.372, board tops at z 0.10, 0.45,
0.80, 1.15, 1.50, carcass top 1.95). Headphones at z 0.45 x~1.17 live in tech.py.
"""
from __future__ import annotations

import math
import os
import random
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

import common as C

# Bookshelf inner/outer bounds (matching furniture.py and art-direction.md)
X_OUT_L, X_OUT_R = 1.000, 1.800
X_IN_L, X_IN_R = 1.018, 1.782
Y_FRONT, Y_BACK = 3.080, 3.372
Z_TOP = 1.950

CRIMSON = "#ff1a2e"


# ---------------------------------------------------------------- material helpers

def _add_cloth_bump(mat, scale: float = 340.0, strength: float = 0.14, dist: float = 0.0004,
                    rough_range: tuple[float, float] | None = None):
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    coord = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.65
    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = dist
    l.new(noise.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    if rough_range is not None:
        mr = n.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = rough_range[0]
        mr.inputs["To Max"].default_value = rough_range[1]
        l.new(noise.outputs["Fac"], mr.inputs["Value"])
        l.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    return mat


def _page_material():
    mat = bpy.data.materials.get("shelf_book_pages")
    if mat:
        return mat
    mat = C.principled("shelf_book_pages", "#dcd3c2", rough=0.86, spec=0.22)
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    coord = n.new("ShaderNodeTexCoord")
    wave = n.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 260.0
    wave.inputs["Distortion"].default_value = 1.2
    wave.inputs["Detail"].default_value = 2.0
    l.new(coord.outputs["Object"], wave.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = C.hex_rgb("#b9ae9a")
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = C.hex_rgb("#e4dccb")
    l.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.0003
    l.new(wave.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def _orb_glow_material():
    mat = bpy.data.materials.get("shelf_led_orb_glow")
    if mat:
        return mat
    mat = bpy.data.materials.new("shelf_led_orb_glow")
    mat.use_nodes = True
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    coord = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 18.0
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Distortion"].default_value = 0.9
    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.28
    ramp.color_ramp.elements[0].color = C.hex_rgb("#5e040d")
    el_mid = ramp.color_ramp.elements.new(0.58)
    el_mid.color = C.hex_rgb("#d60e24")
    ramp.color_ramp.elements[1].position = 0.86
    ramp.color_ramp.elements[1].color = C.hex_rgb("#ff3b2f")
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 6.5
    l.new(ramp.outputs["Color"], em.inputs["Color"])
    l.new(em.outputs[0], out.inputs[0])
    mat.diffuse_color = C.hex_rgb("#ff2834")
    mat["emissive"] = True
    return mat


def _leaf_material(name: str, color_a: str, color_b: str, rough: float = 0.28):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = C.principled(name, color_a, rough=rough, spec=0.52, coat=0.36, coat_rough=0.20, subsurface=0.18)
    mat.use_backface_culling = False
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    coord = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 22.0
    noise.inputs["Detail"].default_value = 4.0
    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = C.hex_rgb(color_a)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = C.hex_rgb(color_b)
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.0005
    l.new(noise.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def _font_path(bold: bool = True) -> str | None:
    if bold:
        candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\bahnschrift.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
        ]
    else:
        candidates = [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\bahnschrift.ttf",
            r"C:\Windows\Fonts\arial.ttf",
        ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return None


def _finish(obj, **kwargs):
    """Ensure Blender updates matrix_world from location/rotation before C.finish() calls apply_transform()."""
    bpy.context.view_layer.update()
    return C.finish(obj, **kwargs)


# ---------------------------------------------------------------- geometry helpers

def _mesh_with_mats(name: str, bm: bmesh.types.BMesh, coll, mats) -> bpy.types.Object:
    """Create mesh object with material slots assigned BEFORE bm.to_mesh so material_index is preserved."""
    me = bpy.data.meshes.new(name)
    for m in mats:
        me.materials.append(m)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    coll.objects.link(obj)
    return obj


def _add_box_to_bm(bm: bmesh.types.BMesh, size, center, mat_idx: int = 0, rot: Matrix | None = None):
    sx, sy, sz = size
    m = Matrix.Translation(Vector(center))
    if rot is not None:
        m = m @ rot
    m = m @ Matrix.Diagonal((sx, sy, sz, 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = set(res["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return res["verts"]


def _loft_bm(bm: bmesh.types.BMesh, rings: list[list[Vector]], mat_idx: int = 0,
             cap_start: bool = True, cap_end: bool = True, loop: bool = False):
    v_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    n_seg = len(rings[0])
    n_rings = len(v_rings)
    count = n_rings if loop else n_rings - 1
    faces = []
    for j in range(count):
        r0 = v_rings[j]
        r1 = v_rings[(j + 1) % n_rings]
        for i in range(n_seg):
            k = (i + 1) % n_seg
            f = bm.faces.new((r0[i], r0[k], r1[k], r1[i]))
            f.material_index = mat_idx
            faces.append(f)
    if not loop:
        if cap_start:
            f = bm.faces.new(list(reversed(v_rings[0])))
            f.material_index = mat_idx
            faces.append(f)
        if cap_end:
            f = bm.faces.new(v_rings[-1])
            f.material_index = mat_idx
            faces.append(f)
    return faces


def _catmull_rom(pts: list[Vector], samples_per_seg: int = 8) -> list[Vector]:
    """Smooth Catmull-Rom interpolation through control points."""
    if len(pts) < 2:
        return list(pts)
    ext = [pts[0] + (pts[0] - pts[1])] + list(pts) + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        steps = samples_per_seg
        for s in range(steps):
            t = s / steps
            t2 = t * t
            t3 = t2 * t
            co = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(co)
    out.append(pts[-1].copy())
    return out


def _sample_polyline(pts: list[Vector], count: int, margin_start: float = 0.0,
                     margin_end: float = 0.0) -> list[tuple[Vector, Vector]]:
    """Sample evenly spaced (position, tangent) pairs along a polyline by arc length."""
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + (pts[i] - pts[i - 1]).length)
    total = cum[-1]
    if total <= 1e-6:
        return [(pts[0], Vector((0, 0, -1)))]
    s0 = margin_start
    s1 = max(s0 + 1e-4, total - margin_end)
    samples = []
    idx = 0
    for k in range(count):
        u = k / max(1, count - 1)
        dist = s0 + u * (s1 - s0)
        while idx < len(cum) - 2 and cum[idx + 1] < dist:
            idx += 1
        seg_len = max(1e-6, cum[idx + 1] - cum[idx])
        f = (dist - cum[idx]) / seg_len
        pos = pts[idx].lerp(pts[idx + 1], f)
        tan = (pts[idx + 1] - pts[idx]).normalized()
        samples.append((pos, tan))
    return samples


def _sweep_tube_bm(bm: bmesh.types.BMesh, pts: list[Vector], r_start: float, r_end: float,
                   sides: int = 6, mat_idx: int = 0):
    """Lightweight tapered tube along polyline in bmesh."""
    rings = []
    prev_n = None
    n_pts = len(pts)
    for i, p in enumerate(pts):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_pts - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if prev_n is None:
            up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
            n = t.cross(up).normalized()
        else:
            n = (prev_n - t * prev_n.dot(t))
            if n.length < 1e-5:
                up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
                n = t.cross(up).normalized()
            else:
                n.normalize()
        prev_n = n
        b = t.cross(n).normalized()
        u = i / max(1, n_pts - 1)
        r = r_start + (r_end - r_start) * u
        ring = []
        for s in range(sides):
            ang = math.tau * s / sides
            ring.append(p + (n * math.cos(ang) + b * math.sin(ang)) * r)
        rings.append(ring)
    _loft_bm(bm, rings, mat_idx=mat_idx, cap_start=True, cap_end=True)


# ---------------------------------------------------------------- 1. Books (~41 books + bookend)

def _append_book(bm: bmesh.types.BMesh, thickness: float, depth: float, height: float,
                 xform: Matrix, cover_idx: int, page_idx: int, band_idx: int, band_style: int):
    """Build one detailed hardcover book (rounded spine facing -Y, recessed pages, spine bands)
    in local coords (X in [-t/2, t/2], Y in [-d/2, d/2], Z in [0, h]) and transform by xform."""
    t, d, h = thickness, depth, height
    bt = 0.0022  # hardcover board thickness
    over_z = 0.0032
    over_back = 0.0030
    spine_bulge = min(0.0045, t * 0.16)

    # Local bmesh so we can transform cleanly
    loc = bmesh.new()

    # 1. Left & right cover boards
    half_t = t / 2.0
    half_d = d / 2.0
    board_d = d - 0.003
    board_yc = 0.0015
    _add_box_to_bm(loc, (bt, board_d, h), (-half_t + bt / 2.0, board_yc, h / 2.0), cover_idx)
    _add_box_to_bm(loc, (bt, board_d, h), (half_t - bt / 2.0, board_yc, h / 2.0), cover_idx)

    # 2. Curved hardcover spine with subtle hinge grooves (at y = -half_d)
    # Build profile across X from left board outer edge to right board outer edge
    hinge = 0.0010
    prof_outer = [
        (-half_t, -half_d + 0.0045),
        (-half_t + hinge, -half_d + 0.0020),
        (-half_t * 0.72, -half_d - spine_bulge * 0.65),
        (0.0, -half_d - spine_bulge),
        (half_t * 0.72, -half_d - spine_bulge * 0.65),
        (half_t - hinge, -half_d + 0.0020),
        (half_t, -half_d + 0.0045),
    ]
    prof_inner = [(x * 0.88, y + bt) for (x, y) in reversed(prof_outer)]
    ring_2d = prof_outer + prof_inner
    r_bot = [Vector((x, y, 0.0)) for (x, y) in ring_2d]
    r_top = [Vector((x, y, h)) for (x, y) in ring_2d]
    _loft_bm(loc, [r_bot, r_top], mat_idx=cover_idx, cap_start=True, cap_end=True)

    # 3. Recessed page block (visible from top, bottom, and fore-edge +Y)
    pg_t = max(0.004, t - 2.0 * bt - 0.0004)
    pg_d = d - over_back - 0.004
    pg_h = h - 2.0 * over_z
    pg_yc = (0.004 - over_back) / 2.0
    _add_box_to_bm(loc, (pg_t, pg_d, pg_h), (0.0, pg_yc, h / 2.0), page_idx)

    # 4. Generic spine bands / stripes (no real titles)
    bands = []
    if band_style == 0:
        # Twin thin bands near top & bottom
        bands = [(h * 0.14, 0.007), (h * 0.84, 0.007)]
    elif band_style == 1:
        # Upper colour-block band + thin lower stripe
        bands = [(h * 0.76, h * 0.18), (h * 0.16, 0.006)]
    elif band_style == 2:
        # Three crisp architectural stripes
        bands = [(h * 0.22, 0.005), (h * 0.52, 0.012), (h * 0.80, 0.005)]
    elif band_style == 3:
        # Broad lower-mid band + top bar
        bands = [(h * 0.34, h * 0.14), (h * 0.86, 0.010)]
    else:
        # Minimalist double-bar near upper third
        bands = [(h * 0.70, 0.006), (h * 0.76, 0.006)]

    eps = 0.0011
    band_outer = [(x * 0.99, y - eps) for (x, y) in prof_outer[1:-1]]
    band_inner = [(x * 0.96, y + 0.0012) for (x, y) in reversed(prof_outer[1:-1])]
    b_ring_2d = band_outer + band_inner
    for zc, bh in bands:
        z0, z1 = max(0.006, zc - bh / 2.0), min(h - 0.006, zc + bh / 2.0)
        if z1 <= z0 + 0.002:
            continue
        rb = [Vector((x, y, z0)) for (x, y) in b_ring_2d]
        rt = [Vector((x, y, z1)) for (x, y) in b_ring_2d]
        _loft_bm(loc, [rb, rt], mat_idx=band_idx, cap_start=True, cap_end=True)

    bmesh.ops.transform(loc, matrix=xform, verts=loc.verts)
    bmesh.ops.recalc_face_normals(loc, faces=loc.faces)

    # Copy into target bmesh preserving material indices
    vmap = {}
    for v in loc.verts:
        vmap[v] = bm.verts.new(v.co)
    for f in loc.faces:
        nf = bm.faces.new([vmap[v] for v in f.verts])
        nf.material_index = f.material_index
    loc.free()


def _build_books(coll):
    rng = random.Random(4207)

    # Book cover materials (dark reds, blacks, creams, greys — crisp readable tonal range under red lighting)
    covers = [
        _add_cloth_bump(C.principled("shelf_book_crimson_deep", "#6e141f", rough=0.56, spec=0.40, sheen=0.15),
                        scale=380, strength=0.12, rough_range=(0.48, 0.66)),
        _add_cloth_bump(C.principled("shelf_book_oxblood", "#47111a", rough=0.54, spec=0.42),
                        scale=420, strength=0.11, rough_range=(0.46, 0.64)),
        _add_cloth_bump(C.principled("shelf_book_obsidian", "#1a1b21", rough=0.48, spec=0.48, coat=0.12),
                        scale=350, strength=0.10, rough_range=(0.40, 0.58)),
        _add_cloth_bump(C.principled("shelf_book_charcoal", "#31333b", rough=0.58, spec=0.38, sheen=0.14),
                        scale=360, strength=0.13, rough_range=(0.50, 0.68)),
        _add_cloth_bump(C.principled("shelf_book_cream", "#e5ddd0", rough=0.62, spec=0.32),
                        scale=320, strength=0.11, rough_range=(0.54, 0.72)),
        _add_cloth_bump(C.principled("shelf_book_stone", "#bcb5a8", rough=0.60, spec=0.34),
                        scale=340, strength=0.12, rough_range=(0.52, 0.70)),
        _add_cloth_bump(C.principled("shelf_book_slate", "#666b75", rough=0.56, spec=0.40),
                        scale=370, strength=0.12, rough_range=(0.48, 0.66)),
        _add_cloth_bump(C.principled("shelf_book_crimson_bright", "#a41e2a", rough=0.50, spec=0.45, coat=0.15),
                        scale=360, strength=0.10, rough_range=(0.42, 0.60)),
    ]
    pages = _page_material()
    bands = [
        C.principled("shelf_book_band_crimson", "#cc222a", rough=0.38, spec=0.55),
        C.principled("shelf_book_band_brass", "#d4b062", rough=0.26, metal=0.86),
        C.principled("shelf_book_band_silver", "#bfc2cb", rough=0.24, metal=0.88),
        C.principled("shelf_book_band_cream", "#f0e9dc", rough=0.52, spec=0.32),
        C.principled("shelf_book_band_black", "#141418", rough=0.42, spec=0.45),
    ]
    metal_bookend = C.principled("shelf_bookend_steel", "#1d1e24", rough=0.34, metal=0.80)

    mats = covers + [pages] + bands + [metal_bookend]
    page_idx = len(covers)
    band_start = page_idx + 1
    bookend_idx = band_start + len(bands)

    bm = bmesh.new()
    book_count = 0

    def pick_band(cov_i: int) -> int:
        # Ensure visible contrast between cover and band
        if cov_i in (4, 5):  # cream / stone covers get dark or crimson bands
            return band_start + rng.choice([0, 4, 1])
        if cov_i in (0, 1, 7):  # reds get brass, silver, cream, black
            return band_start + rng.choice([1, 2, 3, 4])
        return band_start + rng.choice([0, 1, 2, 3])

    def place_standing(x_center: float, y_spine: float, z_shelf: float,
                       t: float, d: float, h: float, lean_deg: float, cov_i: int,
                       yaw_deg: float = 0.0):
        nonlocal book_count
        rad = math.radians(lean_deg)
        # Keep lowest corner touching z_shelf cleanly
        dz = (t / 2.0) * abs(math.sin(rad))
        yc = y_spine + d / 2.0
        m = (
            Matrix.Translation((x_center, yc, z_shelf + dz))
            @ Euler((0.0, rad, math.radians(yaw_deg)), "XYZ").to_matrix().to_4x4()
        )
        _append_book(bm, t, d, h, m, cov_i, page_idx, pick_band(cov_i), rng.randint(0, 4))
        book_count += 1

    # ---- Level z = 0.45: horizontal stack (4 books) + 3 leaning books, x 1.35..1.77 ----
    # (Leave x < 1.35 completely clear for tech.py headphones at x ~ 1.17)
    z045 = 0.450
    stack_specs = [
        # (thickness, width/depth_y, length_x, yaw_deg, cov_i)
        (0.030, 0.195, 0.240, 2.0, 2),
        (0.026, 0.180, 0.228, -3.5, 4),
        (0.024, 0.172, 0.215, 4.5, 0),
        (0.021, 0.160, 0.198, -2.0, 5),
    ]
    z_cur = z045
    for idx_s, (t, d_book, h_book, yaw, cov_i) in enumerate(stack_specs):
        xc = 1.480 + rng.uniform(-0.005, 0.005)
        yc = 3.195 + rng.uniform(-0.006, 0.006)
        yaw_use = yaw + (10.0 if idx_s == 3 else 0.0)
        m = (
            Matrix.Translation((xc, yc, z_cur + t / 2.0))
            @ Euler((0.0, 0.0, math.radians(yaw_use)), "XYZ").to_matrix().to_4x4()
            @ Matrix.Translation((-h_book / 2.0, 0.0, 0.0))
            @ Euler((0.0, math.pi / 2.0, 0.0), "XYZ").to_matrix().to_4x4()
        )
        _append_book(bm, t, d_book, h_book, m, cov_i, page_idx, pick_band(cov_i), rng.randint(0, 4))
        z_cur += t + 0.0004
        book_count += 1

    # 3 leaning books to the right of the horizontal stack (leaning against right wall x = 1.782)
    lean_045 = [
        (0.032, 0.185, 0.245, 13.0, 7),
        (0.026, 0.175, 0.230, 16.5, 4),
        (0.024, 0.168, 0.215, 20.0, 2),
    ]
    x_base_right = 1.780
    for i_l, (t, d, h, ang, cov_i) in enumerate(lean_045):
        rad = math.radians(ang)
        if i_l == 0:
            xc = x_base_right - 0.003 - (t / 2.0) * math.cos(rad) - h * math.sin(rad)
        else:
            xc -= (t / math.cos(rad) + 0.004)
        place_standing(xc, 3.100 + rng.uniform(-0.006, 0.012), z045, t, d, h, ang, cov_i,
                       yaw_deg=rng.uniform(-1.5, 1.5))

    # ---- Level z = 0.80: standing cluster + leaning tail, x 1.45..1.77 (10 books) ----
    # Matches concept art: 6 upright against right wall + 4 leaning stylishly into them!
    z080 = 0.800
    upright_080 = [
        (0.028, 0.185, 0.248, 2),
        (0.022, 0.172, 0.224, 4),
        (0.030, 0.192, 0.256, 0),
        (0.020, 0.165, 0.205, 5),
        (0.026, 0.180, 0.238, 3),
        (0.024, 0.178, 0.228, 7),
    ]
    x_cursor = X_IN_R - 0.003
    for t, d, h, cov_i in upright_080:
        x_cursor -= t / 2.0
        place_standing(x_cursor, 3.096 + rng.uniform(-0.006, 0.014), z080, t, d, h,
                       rng.uniform(-1.0, 1.0), cov_i, yaw_deg=rng.uniform(-1.2, 1.2))
        x_cursor -= t / 2.0 + 0.0022

    # 4 leaning books leaning right into the upright row (x ~ 1.445..1.62)
    lean_080 = [
        (0.024, 0.175, 0.232, 13.0, 6),
        (0.021, 0.168, 0.218, 15.5, 4),
        (0.026, 0.180, 0.236, 18.0, 2),
        (0.020, 0.162, 0.204, 20.5, 7),
    ]
    lean_top_x = x_cursor
    for i_l, (t, d, h, ang, cov_i) in enumerate(lean_080):
        rad = math.radians(ang)
        if i_l == 0:
            xc = lean_top_x - 0.002 - (t / 2.0) * math.cos(rad) - h * math.sin(rad)
        else:
            xc -= (t / math.cos(rad) + 0.003)
        if xc - t / 2.0 < 1.440:
            break
        place_standing(xc, 3.100 + rng.uniform(-0.006, 0.014), z080, t, d, h, ang, cov_i,
                       yaw_deg=rng.uniform(-1.5, 1.5))

    # ---- Level z = 1.15: standing books x 1.03..1.45 (11 books) + minimalist L-bookend ----
    z115 = 1.150
    row_115 = [
        (0.032, 0.188, 0.252, 0),
        (0.024, 0.175, 0.228, 4),
        (0.028, 0.182, 0.240, 2),
        (0.020, 0.166, 0.204, 6),
        (0.034, 0.194, 0.258, 3),
        (0.022, 0.170, 0.218, 7),
        (0.026, 0.178, 0.234, 5),
        (0.019, 0.162, 0.196, 1),
        (0.030, 0.184, 0.244, 4),
        (0.024, 0.174, 0.222, 2),
        (0.026, 0.176, 0.230, 0),
    ]
    x_cursor = X_IN_L + 0.004
    for idx_b, (t, d, h, cov_i) in enumerate(row_115):
        x_cursor += t / 2.0
        lean = rng.uniform(-1.2, 1.2)
        if idx_b >= 9:
            lean = -3.5 if idx_b == 9 else -6.0
        place_standing(x_cursor, 3.096 + rng.uniform(-0.006, 0.014), z115, t, d, h,
                       lean, cov_i, yaw_deg=rng.uniform(-1.2, 1.2))
        x_cursor += t / 2.0 + 0.0025

    # Sleek matte-black steel L-bookend right at x_cursor (~1.34..1.42)
    bx = min(1.435, x_cursor + 0.008)
    _add_box_to_bm(bm, (0.003, 0.125, 0.155), (bx, 3.195, z115 + 0.0775), bookend_idx)
    _add_box_to_bm(bm, (0.070, 0.125, 0.003), (bx - 0.0335, 3.195, z115 + 0.0015), bookend_idx)

    # ---- Level z = 1.50: standing books x 1.28..1.77 (13 books) ----
    # (Leave x < 1.26 clear for Figurine B retro robot at x ~ 1.12)
    z150 = 1.500
    upright_150 = [
        (0.030, 0.185, 0.246, 3),
        (0.022, 0.170, 0.214, 4),
        (0.034, 0.190, 0.258, 0),
        (0.024, 0.174, 0.226, 2),
        (0.020, 0.164, 0.194, 5),
        (0.028, 0.180, 0.238, 6),
        (0.026, 0.178, 0.232, 7),
        (0.022, 0.168, 0.210, 4),
        (0.030, 0.186, 0.248, 2),
    ]
    x_cursor = X_IN_R - 0.003
    for t, d, h, cov_i in upright_150:
        x_cursor -= t / 2.0
        place_standing(x_cursor, 3.096 + rng.uniform(-0.006, 0.014), z150, t, d, h,
                       rng.uniform(-1.0, 1.0), cov_i, yaw_deg=rng.uniform(-1.2, 1.2))
        x_cursor -= t / 2.0 + 0.0025

    # 4 slightly leaning books on the left end of this row (x ~ 1.30..1.50)
    lean_150 = [
        (0.025, 0.175, 0.228, 11.0, 4),
        (0.022, 0.168, 0.214, 13.5, 0),
        (0.027, 0.180, 0.236, 16.0, 3),
        (0.021, 0.162, 0.198, 18.5, 6),
    ]
    lean_top_x = x_cursor
    for i_l, (t, d, h, ang, cov_i) in enumerate(lean_150):
        rad = math.radians(ang)
        if i_l == 0:
            xc = lean_top_x - 0.002 - (t / 2.0) * math.cos(rad) - h * math.sin(rad)
        else:
            xc -= (t / math.cos(rad) + 0.0035)
        if xc - t / 2.0 < 1.285:
            break
        place_standing(xc, 3.100 + rng.uniform(-0.006, 0.014), z150, t, d, h, ang, cov_i,
                       yaw_deg=rng.uniform(-1.5, 1.5))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_with_mats("prop_shelf_books", bm, coll, mats)
    _finish(obj, asset="books", bake_group="shelf", lod=True, smooth=35.0)
    return book_count


# ---------------------------------------------------------------- 2. Acrylic HHT Sign (z = 0.80, x 1.04..1.40)

def _rounded_plate_obj(name: str, w: float, t: float, h: float, r_top: float, loc, coll, mat):
    """Extruded clear acrylic plate standing upright in XZ (thickness along Y) with rounded top corners."""
    steps = 6
    pts_xz = [(-w / 2.0, 0.0), (w / 2.0, 0.0)]
    # Top-right rounded corner
    cx_r, cz_r = w / 2.0 - r_top, h - r_top
    for i in range(steps + 1):
        ang = (math.pi / 2.0) * (i / steps)
        pts_xz.append((cx_r + r_top * math.cos(ang), cz_r + r_top * math.sin(ang)))
    # Top-left rounded corner
    cx_l, cz_l = -w / 2.0 + r_top, h - r_top
    for i in range(steps + 1):
        ang = math.pi / 2.0 + (math.pi / 2.0) * (i / steps)
        pts_xz.append((cx_l + r_top * math.cos(ang), cz_l + r_top * math.sin(ang)))

    bm = bmesh.new()
    front = [Vector((x, -t / 2.0, z)) for (x, z) in pts_xz]
    back = [Vector((x, t / 2.0, z)) for (x, z) in pts_xz]
    _loft_bm(bm, [front, back], mat_idx=0, cap_start=True, cap_end=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = C.mesh_object(name, bm, coll)
    obj.location = Vector(loc)
    C.assign(obj, mat)
    C.add_bevel(obj, 0.0012, 2)
    return obj, pts_xz


def _text_mesh_lowres(name: str, body: str, loc, coll, *, size: float, extrude: float,
                      mat, font_path: str | None = None, res_u: int = 4,
                      space_char: float = 1.0) -> bpy.types.Object:
    """Create crisp text mesh with controlled curve resolution so triangle count stays lean."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = 0.0
    cu.resolution_u = res_u
    cu.space_character = space_char
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    if font_path:
        try:
            cu.font = bpy.data.fonts.load(font_path, check_existing=True)
        except RuntimeError:
            pass
    obj = bpy.data.objects.new(name, cu)
    coll.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler((math.pi / 2.0, 0.0, 0.0))
    C.assign(obj, mat)
    return C.convert_to_mesh(obj)


def _build_acrylic_sign(coll):
    cx, cy, z0 = 1.220, 3.210, 0.800
    base_w, base_d, base_h = 0.330, 0.062, 0.022
    plate_w, plate_t, plate_h = 0.300, 0.008, 0.156

    mat_base = C.principled("shelf_sign_base_metal", "#121216", rough=0.32, metal=0.65, spec=0.5)
    mat_trim = C.principled("shelf_sign_base_trim", "#2a2b32", rough=0.28, metal=0.85)
    mat_acrylic = C.principled("shelf_acrylic_clear", "#fff5f6", rough=0.04, spec=0.6,
                               coat=0.5, coat_rough=0.02, transmission=0.90, ior=1.49, alpha=0.18)
    mat_emissive_text = C.emission_mat("shelf_led_sign_crimson", CRIMSON, strength=11.5)
    mat_emissive_sub = C.emission_mat("shelf_led_sign_sub_crimson", CRIMSON, strength=6.8)
    mat_emissive_rim = C.emission_mat("shelf_led_sign_rim", CRIMSON, strength=7.5)

    # 1. Base stand (anodized matte-black chamfered block + subtle slot collar)
    b_main = C.box("prop_shelf_sign_base_body", (base_w, base_d, base_h),
                   (cx, cy, z0), coll, mat=mat_base, bevel=0.003, segments=2, origin="bottom")
    b_lip_f = C.box("prop_shelf_sign_lip_f", (plate_w + 0.008, 0.006, 0.005),
                    (cx, cy - plate_t / 2.0 - 0.0035, z0 + base_h), coll, mat=mat_trim,
                    bevel=0.001, origin="bottom")
    b_lip_b = C.box("prop_shelf_sign_lip_b", (plate_w + 0.008, 0.006, 0.005),
                    (cx, cy + plate_t / 2.0 + 0.0035, z0 + base_h), coll, mat=mat_trim,
                    bevel=0.001, origin="bottom")
    bpy.context.view_layer.update()
    base = C.join([b_main, b_lip_f, b_lip_b], "prop_shelf_sign_base")
    _finish(base, asset="shelf_sign", bake_group="shelf", lod=True)

    # 2. Clear acrylic plate
    plate, outline_xz = _rounded_plate_obj(
        "prop_shelf_sign_acrylic", plate_w, plate_t, plate_h, 0.011,
        (cx, cy, z0 + base_h - 0.002), coll, mat_acrylic
    )
    _finish(plate, asset="shelf_sign", bake_group="shelf", lod=False, smooth=30.0)

    # 3. Glowing etched parts (separate emissive object `led_shelf_sign`, interact UNSET!)
    fp_bold = _font_path(bold=True)
    fp_reg = _font_path(bold=False)
    y_etch = cy - plate_t / 2.0 - 0.0005  # flush/proud on front face so clearly visible from -Y

    # HHT Monogram on left side of plate
    mono = C.monogram("led_shelf_sign_mono", 0.068, (cx - 0.092, y_etch + 0.0015, z0 + base_h + 0.080),
                      coll, depth=0.0022, facade_mat=mat_emissive_text, lintel_mat=mat_emissive_text)

    # "HHT" bold headline
    txt_hht = _text_mesh_lowres(
        "led_shelf_sign_hht", "HHT", (cx + 0.036, y_etch, z0 + base_h + 0.099),
        coll, size=0.056, extrude=0.0010, mat=mat_emissive_text, font_path=fp_bold, res_u=4,
        space_char=1.08
    )
    # "THE CRIMSON ARCHITECT" crisp readable subtitle (regular weight + wider tracking)
    txt_sub = _text_mesh_lowres(
        "led_shelf_sign_sub", "THE CRIMSON ARCHITECT", (cx + 0.042, y_etch, z0 + base_h + 0.052),
        coll, size=0.0142, extrude=0.0006, mat=mat_emissive_sub, font_path=fp_reg, res_u=3,
        space_char=1.12
    )

    # Fine edge-lit perimeter rim + bottom slot light strip (real edge-lit acrylic glow!)
    rim_pts = [Vector((cx + x, cy, z0 + base_h - 0.001 + z)) for (x, z) in outline_xz]
    rim_pts.append(rim_pts[0].copy())
    bm_rim = bmesh.new()
    _sweep_tube_bm(bm_rim, rim_pts, 0.0011, 0.0011, sides=6, mat_idx=0)
    # Bottom LED bar inside slot
    _add_box_to_bm(bm_rim, (plate_w - 0.006, plate_t, 0.0040),
                   (cx, cy, z0 + base_h + 0.0012), mat_idx=1)
    bmesh.ops.recalc_face_normals(bm_rim, faces=bm_rim.faces)
    rim_obj = _mesh_with_mats("led_shelf_sign_rim", bm_rim, coll, [mat_emissive_rim, mat_emissive_text])

    bpy.context.view_layer.update()
    led_sign = C.join([mono, txt_hht, txt_sub, rim_obj], "led_shelf_sign")
    _finish(led_sign, asset="shelf_sign", bake_group="shelf", lod=False, emissive=True, smooth=None)


# ---------------------------------------------------------------- 3A. Figurine A: Geometric Origami Fox (z = 1.15, x ~ 1.62)

def _build_figurine_fox(coll):
    cx, cy, z0 = 1.620, 3.200, 1.150
    rot_z = math.radians(-22.0)

    mat_fox = C.principled("shelf_fox_vinyl_crimson", "#c92b30", rough=0.25, spec=0.55, coat=0.45, coat_rough=0.12)
    mat_cream = C.principled("shelf_fox_vinyl_cream", "#ebe4d8", rough=0.28, spec=0.5, coat=0.35, coat_rough=0.14)
    mat_dark = C.principled("shelf_fox_vinyl_dark", "#141418", rough=0.12, spec=0.65, coat=0.75, coat_rough=0.06)
    mat_plinth = C.principled("shelf_fox_plinth", "#1b1c21", rough=0.38, spec=0.45)
    mat_ring = C.principled("shelf_fox_ring", "#8f929a", rough=0.28, metal=0.85)

    mats = [mat_fox, mat_cream, mat_dark, mat_plinth, mat_ring]
    bm = bmesh.new()

    # 1. Circular bevelled display plinth (local z 0..0.012)
    plinth_segs = 24
    plinth_rings = []
    for r, z in ((0.050, 0.0), (0.052, 0.002), (0.052, 0.010), (0.049, 0.012)):
        plinth_rings.append([Vector((r * math.cos(math.tau * i / plinth_segs),
                                     r * math.sin(math.tau * i / plinth_segs), z))
                             for i in range(plinth_segs)])
    _loft_bm(bm, plinth_rings, mat_idx=3, cap_start=True, cap_end=True)

    # Metallic trim ring on plinth top
    ring_pts = [Vector((0.046 * math.cos(math.tau * i / 24),
                        0.046 * math.sin(math.tau * i / 24), 0.0122)) for i in range(25)]
    _sweep_tube_bm(bm, ring_pts, 0.0012, 0.0012, sides=6, mat_idx=4)

    # 2. Seated geometric faceted fox body (local z 0.012..0.104)
    # 7-sided angular polygon lofted from seated haunches up to neck
    def poly_ring(rx, ry, yc, z, sides=7, phase=math.pi / 2.0):
        return [Vector((rx * math.cos(phase + math.tau * i / sides),
                        yc + ry * math.sin(phase + math.tau * i / sides), z))
                for i in range(sides)]

    body_rings = [
        poly_ring(0.032, 0.032, 0.004, 0.012),
        poly_ring(0.036, 0.036, 0.002, 0.036),
        poly_ring(0.030, 0.030, -0.001, 0.068),
        poly_ring(0.022, 0.022, -0.004, 0.092),
        poly_ring(0.015, 0.015, -0.005, 0.105),
    ]
    _loft_bm(bm, body_rings, mat_idx=0, cap_start=True, cap_end=True)

    # Cream chest bib (diamond faceted shield on front -Y of torso)
    bib_rings = [
        [Vector((-0.005, -0.027, 0.030)), Vector((0.005, -0.027, 0.030)),
         Vector((0.0, -0.034, 0.030))],
        [Vector((-0.017, -0.026, 0.062)), Vector((0.017, -0.026, 0.062)),
         Vector((0.0, -0.036, 0.060))],
        [Vector((-0.013, -0.019, 0.090)), Vector((0.013, -0.019, 0.090)),
         Vector((0.0, -0.027, 0.090))],
    ]
    _loft_bm(bm, bib_rings, mat_idx=1, cap_start=True, cap_end=True)

    # Two tidy seated front legs + paws
    for sx in (-1.0, 1.0):
        leg_rings = [
            poly_ring(0.0085, 0.011, -0.026, 0.012, sides=6, phase=0.0),
            poly_ring(0.0075, 0.009, -0.024, 0.024, sides=6, phase=0.0),
            poly_ring(0.0070, 0.0075, -0.021, 0.062, sides=6, phase=0.0),
        ]
        leg_rings = [[p + Vector((sx * 0.014, 0.0, 0.0)) for p in r] for r in leg_rings]
        _loft_bm(bm, leg_rings, mat_idx=0, cap_start=True, cap_end=True)
        # Cream paw tip
        _add_box_to_bm(bm, (0.013, 0.010, 0.009), (sx * 0.014, -0.032, 0.0165), mat_idx=1)

    # 3. Geometric faceted Fox Head (tilted playfully!)
    head_bm = bmesh.new()
    # Loft from back of skull (+Y) forward to sharp pointed muzzle (-Y)
    head_rings = [
        [Vector((0.0, 0.024, 0.010)), Vector((0.014, 0.022, 0.002)), Vector((0.010, 0.020, -0.010)),
         Vector((-0.010, 0.020, -0.010)), Vector((-0.014, 0.022, 0.002))],
        [Vector((0.0, 0.004, 0.023)), Vector((0.031, 0.002, 0.003)), Vector((0.022, 0.000, -0.016)),
         Vector((-0.022, 0.000, -0.016)), Vector((-0.031, 0.002, 0.003))],
        [Vector((0.0, -0.018, 0.013)), Vector((0.022, -0.018, -0.001)), Vector((0.014, -0.018, -0.015)),
         Vector((-0.014, -0.018, -0.015)), Vector((-0.022, -0.018, -0.001))],
        [Vector((0.0, -0.038, 0.001)), Vector((0.008, -0.038, -0.004)), Vector((0.005, -0.038, -0.011)),
         Vector((-0.005, -0.038, -0.011)), Vector((-0.008, -0.038, -0.004))],
    ]
    _loft_bm(head_bm, head_rings, mat_idx=0, cap_start=True, cap_end=True)

    # Cream lower cheek/muzzle facets on head
    cheek_rings = [
        [Vector((-0.029, 0.001, -0.001)), Vector((0.029, 0.001, -0.001)),
         Vector((0.020, -0.001, -0.017)), Vector((-0.020, -0.001, -0.017))],
        [Vector((-0.021, -0.018, -0.003)), Vector((0.021, -0.018, -0.003)),
         Vector((0.013, -0.018, -0.016)), Vector((-0.013, -0.018, -0.016))],
        [Vector((-0.007, -0.037, -0.005)), Vector((0.007, -0.037, -0.005)),
         Vector((0.004, -0.037, -0.012)), Vector((-0.004, -0.037, -0.012))],
    ]
    _loft_bm(head_bm, cheek_rings, mat_idx=1, cap_start=True, cap_end=True)

    # Glossy obsidian nose tip
    res_n = bmesh.ops.create_icosphere(head_bm, subdivisions=2, radius=0.0048,
                                       matrix=Matrix.Translation((0.0, -0.041, -0.004)))
    n_verts = set(res_n["verts"])
    for f in head_bm.faces:
        if all(v in n_verts for v in f.verts):
            f.material_index = 2

    # Minimalist glossy vinyl eyes
    for sx in (-1.0, 1.0):
        res_e = bmesh.ops.create_icosphere(
            head_bm, subdivisions=2, radius=0.0036,
            matrix=Matrix.Translation((sx * 0.0145, -0.0195, 0.0035))
        )
        e_verts = set(res_e["verts"])
        for f in head_bm.faces:
            if all(v in e_verts for v in f.verts):
                f.material_index = 2

    # Tall pointed triangular fox ears + dark inner recess
    for sx in (-1.0, 1.0):
        ear_base = [
            Vector((sx * 0.006, 0.002, 0.018)),
            Vector((sx * 0.024, 0.000, 0.010)),
            Vector((sx * 0.016, 0.015, 0.013)),
        ]
        ear_tip = [
            Vector((sx * 0.022, 0.003, 0.050)),
            Vector((sx * 0.025, 0.004, 0.048)),
            Vector((sx * 0.023, 0.006, 0.049)),
        ]
        _loft_bm(head_bm, [ear_base, ear_tip], mat_idx=0, cap_start=True, cap_end=True)
        # Inner dark triangle facing forward
        in_base = [
            Vector((sx * 0.010, -0.0005, 0.017)),
            Vector((sx * 0.021, -0.0015, 0.012)),
            Vector((sx * 0.015, 0.003, 0.015)),
        ]
        in_tip = [
            Vector((sx * 0.020, 0.001, 0.042)),
            Vector((sx * 0.022, 0.001, 0.041)),
            Vector((sx * 0.021, 0.003, 0.042)),
        ]
        _loft_bm(head_bm, [in_base, in_tip], mat_idx=2, cap_start=True, cap_end=True)

    # Transform head onto neck with slight curious tilt & turn
    m_head = (
        Matrix.Translation((0.0, -0.008, 0.118))
        @ Euler((math.radians(-6.0), math.radians(8.0), math.radians(-10.0)), "XYZ").to_matrix().to_4x4()
    )
    bmesh.ops.transform(head_bm, matrix=m_head, verts=head_bm.verts)
    bmesh.ops.recalc_face_normals(head_bm, faces=head_bm.faces)
    vmap = {v: bm.verts.new(v.co) for v in head_bm.verts}
    for f in head_bm.faces:
        nf = bm.faces.new([vmap[v] for v in f.verts])
        nf.material_index = f.material_index
    head_bm.free()

    # 4. Curled bushy geometric tail wrapping around right flank with cream tip
    tail_ctrl = [
        (Vector((0.005, 0.028, 0.026)), 0.011, 0),
        (Vector((0.032, 0.022, 0.028)), 0.018, 0),
        (Vector((0.042, -0.004, 0.030)), 0.021, 0),
        (Vector((0.034, -0.028, 0.026)), 0.017, 1),
        (Vector((0.016, -0.040, 0.021)), 0.009, 1),
        (Vector((0.004, -0.044, 0.018)), 0.003, 1),
    ]
    t_rings = []
    t_mats = []
    pts_only = [p for p, _, _ in tail_ctrl]
    for i, (p, rad, mi) in enumerate(tail_ctrl):
        if i == 0:
            tan = (pts_only[1] - pts_only[0]).normalized()
        elif i == len(pts_only) - 1:
            tan = (pts_only[-1] - pts_only[-2]).normalized()
        else:
            tan = (pts_only[i + 1] - pts_only[i - 1]).normalized()
        up = Vector((0, 0, 1))
        right = tan.cross(up).normalized()
        real_up = right.cross(tan).normalized()
        ring = [p + (right * math.cos(math.tau * s / 6) + real_up * math.sin(math.tau * s / 6)) * rad
                for s in range(6)]
        t_rings.append(ring)
        t_mats.append(mi)
    # Loft segment by segment so tail tip turns crisp cream
    for i in range(len(t_rings) - 1):
        _loft_bm(bm, [t_rings[i], t_rings[i + 1]], mat_idx=t_mats[i + 1],
                 cap_start=(i == 0), cap_end=(i == len(t_rings) - 2))

    # Place figurine in world space (slightly scaled up 1.10x for confident shelf presence)
    m_world = (
        Matrix.Translation((cx, cy, z0))
        @ Euler((0.0, 0.0, rot_z), "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((1.10, 1.10, 1.10, 1.0))
    )
    bmesh.ops.transform(bm, matrix=m_world, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    obj = _mesh_with_mats("prop_shelf_figurine_fox", bm, coll, mats)
    # Keep sharp faceted origami planes by using crisp smooth angle
    _finish(obj, asset="figurine_fox", bake_group="shelf", lod=True, smooth=18.0)


# ---------------------------------------------------------------- 3B. Figurine B: Retro Vinyl Robot (z = 1.50, x ~ 1.12)

def _build_figurine_robot(coll):
    cx, cy, z0 = 1.120, 3.200, 1.500
    rot_z = math.radians(16.0)

    mat_ivory = C.principled("shelf_robot_vinyl_ivory", "#e3ded4", rough=0.24, spec=0.55, coat=0.45, coat_rough=0.10)
    mat_crimson = C.principled("shelf_robot_vinyl_crimson", "#b51b26", rough=0.24, spec=0.55, coat=0.48, coat_rough=0.10)
    mat_graphite = C.principled("shelf_robot_graphite", "#23252b", rough=0.38, spec=0.45, metal=0.25)
    mat_visor = C.principled("shelf_robot_visor", "#0a0b0f", rough=0.05, spec=0.8, coat=0.95, coat_rough=0.03)
    mat_titanium = C.principled("shelf_robot_titanium", "#989ca5", rough=0.26, metal=0.85)
    mat_eye = C.principled("shelf_robot_eye", "#f5e9da", rough=0.15, spec=0.6, coat=0.5)
    mat_brass = C.principled("shelf_robot_brass", "#cca450", rough=0.28, metal=0.85)

    parts = []
    # Build in local coords around (0,0,0) then join & move to world
    # 1. Chamfered display base (z 0..0.010)
    parts.append(C.box("r_base", (0.088, 0.072, 0.010), (0, 0, 0), coll,
                       mat=mat_graphite, bevel=0.0025, segments=2, origin="bottom"))

    # 2. Boots & articulated legs (z 0.010..0.068)
    for sx in (-1.0, 1.0):
        lx = sx * 0.017
        # Boot
        parts.append(C.box("r_boot", (0.022, 0.034, 0.016), (lx, -0.004, 0.010), coll,
                           mat=mat_graphite, bevel=0.0035, segments=2, origin="bottom"))
        parts.append(C.box("r_toe", (0.018, 0.010, 0.011), (lx, -0.019, 0.010), coll,
                           mat=mat_crimson, bevel=0.0025, segments=2, origin="bottom"))
        # Leg cylinder + knee rings
        parts.append(C.cylinder("r_leg", 0.0075, 0.042, (lx, 0.0, 0.025), coll,
                                mat=mat_titanium, verts=16, origin="bottom"))
        for kz in (0.034, 0.044, 0.054):
            parts.append(C.cylinder("r_lring", 0.0095, 0.004, (lx, 0.0, kz), coll,
                                    mat=mat_graphite, verts=16, origin="bottom"))

    # Pelvis block
    parts.append(C.box("r_pelvis", (0.048, 0.034, 0.014), (0, 0, 0.060), coll,
                       mat=mat_graphite, bevel=0.003, segments=2, origin="bottom"))

    # 3. Torso (z 0.072..0.124)
    parts.append(C.box("r_torso", (0.056, 0.042, 0.052), (0, 0, 0.072), coll,
                       mat=mat_crimson, bevel=0.006, segments=3, origin="bottom"))
    # Chest bezel & buttons (facing -Y)
    parts.append(C.box("r_chest_plate", (0.040, 0.005, 0.032), (0, -0.0215, 0.098), coll,
                       mat=mat_titanium, bevel=0.0012, segments=2))
    parts.append(C.box("r_chest_inner", (0.034, 0.004, 0.026), (0, -0.0228, 0.098), coll,
                       mat=mat_graphite, bevel=0.0008, segments=1))
    # 3 miniature dial buttons
    for bx, bmat in ((-0.010, mat_crimson), (0.0, mat_ivory), (0.010, mat_brass)):
        parts.append(C.cylinder("r_btn", 0.0032, 0.004, (bx, -0.0252, 0.104), coll,
                                mat=bmat, verts=12, rot=(math.pi / 2.0, 0, 0)))
    # 2 vent bars below buttons
    for vz in (0.094, 0.089):
        parts.append(C.box("r_vent", (0.024, 0.0025, 0.0022), (0, -0.0250, vz), coll, mat=mat_titanium))
    # Twin backpack cylinders on back (+Y)
    for sx in (-1.0, 1.0):
        parts.append(C.cylinder("r_pack", 0.0085, 0.034, (sx * 0.012, 0.024, 0.098), coll,
                                mat=mat_ivory, verts=14, bevel=0.0015))

    # 4. Arms (left relaxed, right slightly raised in friendly wave)
    # Left arm (-X)
    parts.append(C.sphere("r_sh_l", 0.009, (-0.034, 0.0, 0.112), coll, mat=mat_graphite, segments=12, rings=8))
    parts.append(C.cylinder("r_uarm_l", 0.0065, 0.026, (-0.039, 0.0, 0.097), coll,
                            mat=mat_titanium, verts=12, rot=(0.0, math.radians(14), 0.0)))
    parts.append(C.sphere("r_elb_l", 0.0075, (-0.043, 0.0, 0.084), coll, mat=mat_graphite, segments=10, rings=6))
    parts.append(C.cylinder("r_farm_l", 0.0060, 0.022, (-0.043, -0.004, 0.072), coll,
                            mat=mat_ivory, verts=12, rot=(math.radians(18), 0.0, 0.0)))
    parts.append(C.box("r_hand_l", (0.012, 0.014, 0.012), (-0.043, -0.009, 0.059), coll,
                       mat=mat_crimson, bevel=0.0025, segments=2))

    # Right arm (+X, bent forward & up in friendly gesture)
    parts.append(C.sphere("r_sh_r", 0.009, (0.034, 0.0, 0.112), coll, mat=mat_graphite, segments=12, rings=8))
    parts.append(C.cylinder("r_uarm_r", 0.0065, 0.025, (0.043, -0.004, 0.108), coll,
                            mat=mat_titanium, verts=12, rot=(math.radians(15), math.radians(-68), 0.0)))
    parts.append(C.sphere("r_elb_r", 0.0075, (0.053, -0.009, 0.104), coll, mat=mat_graphite, segments=10, rings=6))
    parts.append(C.cylinder("r_farm_r", 0.0060, 0.022, (0.054, -0.016, 0.115), coll,
                            mat=mat_ivory, verts=12, rot=(math.radians(28), math.radians(-8), 0.0)))
    parts.append(C.box("r_hand_r", (0.012, 0.014, 0.012), (0.056, -0.022, 0.128), coll,
                       mat=mat_crimson, bevel=0.0025, segments=2))

    # 5. Neck & Retro CRT Head (z 0.124..0.180, slight head turn for personality)
    parts.append(C.cylinder("r_neck", 0.010, 0.012, (0, 0, 0.122), coll,
                            mat=mat_graphite, verts=16, origin="bottom"))

    head_parts = []
    # Chunky rounded-box ivory CRT shell
    head_parts.append(C.box("r_head", (0.068, 0.050, 0.048), (0, 0, 0.153), coll,
                            mat=mat_ivory, bevel=0.008, segments=3))
    # Front visor bezel + glossy dark CRT glass
    head_parts.append(C.box("r_visor_frame", (0.054, 0.008, 0.034), (0, -0.0235, 0.153), coll,
                            mat=mat_graphite, bevel=0.003, segments=2))
    head_parts.append(C.box("r_visor_glass", (0.047, 0.006, 0.027), (0, -0.0258, 0.153), coll,
                            mat=mat_visor, bevel=0.002, segments=2))
    # Cute pill-shaped eyes inside visor + tiny smile bar
    for sx in (-1.0, 1.0):
        head_parts.append(C.cylinder("r_eye", 0.0048, 0.003, (sx * 0.0115, -0.0282, 0.156), coll,
                                     mat=mat_eye, verts=14, rot=(math.pi / 2.0, 0, 0)))
        head_parts.append(C.cylinder("r_eye_pupil", 0.0022, 0.0034, (sx * 0.0115, -0.0286, 0.156), coll,
                                     mat=mat_crimson, verts=10, rot=(math.pi / 2.0, 0, 0)))
    head_parts.append(C.box("r_mouth", (0.012, 0.002, 0.0022), (0, -0.0285, 0.1465), coll, mat=mat_eye))

    # Stepped cylindrical ear-dials on left & right
    for sx in (-1.0, 1.0):
        head_parts.append(C.cylinder("r_ear_a", 0.011, 0.008, (sx * 0.036, 0.0, 0.153), coll,
                                     mat=mat_crimson, verts=16, rot=(0, math.pi / 2.0, 0)))
        head_parts.append(C.cylinder("r_ear_b", 0.007, 0.006, (sx * 0.041, 0.0, 0.153), coll,
                                     mat=mat_titanium, verts=14, rot=(0, math.pi / 2.0, 0)))

    # Top antenna (dome + slender rod + crimson ball tip)
    head_parts.append(C.cylinder("r_ant_base", 0.009, 0.006, (0, 0, 0.177), coll,
                                 mat=mat_titanium, verts=14, origin="bottom", radius_top=0.004))
    head_parts.append(C.cylinder("r_ant_rod", 0.0018, 0.018, (0, 0, 0.181), coll,
                                 mat=mat_titanium, verts=10, origin="bottom"))
    head_parts.append(C.sphere("r_ant_tip", 0.0052, (0, 0, 0.201), coll,
                               mat=mat_crimson, segments=12, rings=8))

    bpy.context.view_layer.update()
    head_joined = C.join(head_parts, "r_head_grp")
    head_joined.rotation_euler = Euler((math.radians(-4.0), 0.0, math.radians(-8.0)))
    parts.append(head_joined)

    bpy.context.view_layer.update()
    robot = C.join(parts, "prop_shelf_figurine_robot")
    robot.location = Vector((cx, cy, z0))
    robot.rotation_euler = Euler((0.0, 0.0, rot_z))
    _finish(robot, asset="figurine_robot", bake_group="shelf", lod=True, smooth=35.0)


# ---------------------------------------------------------------- 4A. Top Pothos Plant (z = 1.95, x ~ 1.10)

def _append_heart_leaf(bm: bmesh.types.BMesh, xform: Matrix, length: float, width: float,
                       droop: float, mat_idx: int):
    """Add one cupped heart-shaped pothos leaf + short petiole (36 quads/tris, clean midrib crease)."""
    # Parametric grid: u along leaf length 0..1 (0 = base notch, 1 = pointed tip)
    # Heart width profile w(u): flares out at base lobes (y < 0 slightly), widest near u=0.28, tapers to point at u=1
    u_vals = [0.0, 0.12, 0.30, 0.55, 0.80, 1.0]
    # Half-width multiplier & longitudinal shift for heart lobes
    w_prof = [0.10, 0.44, 0.50, 0.38, 0.18, 0.0]
    y_lobe = [-0.14, -0.06, 0.0, 0.0, 0.0, 0.0]  # outer edge curves backward at base to form heart cleft!

    rows = []
    for u, wf, yl in zip(u_vals, w_prof, y_lobe):
        # Center spine drops gracefully along length
        yc = u * length
        zc = -droop * (u * u) * length
        hw = wf * width
        if hw < 1e-5:
            rows.append([Vector((0.0, yc, zc))])
        else:
            # 5 points across width: left margin, left mid, center midrib, right mid, right margin
            cup = 0.065 * width * math.sin(u * math.pi)
            y_out = yc + yl * length
            y_mid = yc + (yl * 0.45) * length
            rows.append([
                Vector((-hw, y_out, zc + cup * 0.9)),
                Vector((-hw * 0.5, y_mid, zc + cup * 0.55)),
                Vector((0.0, yc, zc)),
                Vector((hw * 0.5, y_mid, zc + cup * 0.55)),
                Vector((hw, y_out, zc + cup * 0.9)),
            ])

    # Create vertices transformed by xform
    v_rows = [[bm.verts.new(xform @ p) for p in r] for r in rows]
    for r_i in range(len(v_rows) - 1):
        r0, r1 = v_rows[r_i], v_rows[r_i + 1]
        if len(r1) == 1:
            tip = r1[0]
            for c in range(len(r0) - 1):
                f = bm.faces.new((r0[c], r0[c + 1], tip))
                f.material_index = mat_idx
        else:
            for c in range(len(r0) - 1):
                f = bm.faces.new((r0[c], r0[c + 1], r1[c + 1], r1[c]))
                f.material_index = mat_idx


def _build_pothos(coll):
    px, py, pz = 1.100, 3.200, Z_TOP

    # 1. Ribbed matte charcoal ceramic planter pot + saucer + soil
    mat_pot = _add_cloth_bump(
        C.principled("shelf_pot_ceramic", "#222227", rough=0.46, spec=0.42),
        scale=260, strength=0.07, dist=0.0005, rough_range=(0.40, 0.54)
    )
    mat_soil = _add_cloth_bump(
        C.principled("shelf_pot_soil", "#1b1410", rough=0.94, spec=0.15),
        scale=180, strength=0.35, dist=0.002
    )

    bm_pot = bmesh.new()
    segs = 32
    # Saucer base (z 0..0.014)
    saucer_prof = [(0.056, 0.0), (0.064, 0.002), (0.068, 0.014), (0.063, 0.014), (0.058, 0.006)]
    s_rings = [
        [Vector((px + r * math.cos(math.tau * i / segs),
                 py + r * math.sin(math.tau * i / segs), pz + z)) for i in range(segs)]
        for r, z in saucer_prof
    ]
    _loft_bm(bm_pot, s_rings, mat_idx=0, cap_start=True, cap_end=False)

    # Ribbed ceramic body (z 0.006..0.132) with subtle vertical fluting
    pot_prof = [
        (0.056, 0.006, 0.0),
        (0.062, 0.025, 0.0012),
        (0.072, 0.085, 0.0014),
        (0.078, 0.122, 0.0010),
        (0.081, 0.128, 0.0),
        (0.079, 0.134, 0.0),
        (0.072, 0.134, 0.0),
        (0.069, 0.105, 0.0),
    ]
    p_rings = []
    for r, z, flute in pot_prof:
        ring = []
        for i in range(segs):
            ang = math.tau * i / segs
            rr = r + flute * math.cos(ang * 16.0)
            ring.append(Vector((px + rr * math.cos(ang), py + rr * math.sin(ang), pz + z)))
        p_rings.append(ring)
    _loft_bm(bm_pot, p_rings, mat_idx=0, cap_start=True, cap_end=True)

    # Domed soil mound inside pot (z ~ 0.112..0.124)
    soil_rings = [
        [Vector((px + 0.071 * math.cos(math.tau * i / 20),
                 py + 0.071 * math.sin(math.tau * i / 20), pz + 0.112)) for i in range(20)],
        [Vector((px + 0.044 * math.cos(math.tau * i / 20),
                 py + 0.044 * math.sin(math.tau * i / 20), pz + 0.121)) for i in range(20)],
        [Vector((px + 0.015 * math.cos(math.tau * i / 20),
                 py + 0.015 * math.sin(math.tau * i / 20), pz + 0.124)) for i in range(20)],
    ]
    _loft_bm(bm_pot, soil_rings, mat_idx=1, cap_start=False, cap_end=True)
    bmesh.ops.recalc_face_normals(bm_pot, faces=bm_pot.faces)

    pot_obj = _mesh_with_mats("prop_shelf_pot", bm_pot, coll, [mat_pot, mat_soil])
    _finish(pot_obj, asset="pothos", bake_group="shelf", lod=True, smooth=35.0)

    # 2. Vines & heart-shaped pothos leaves cascading down the LEFT side of bookshelf (x < 1.0, down to ~z 0.88)
    mat_stem = C.principled("shelf_pothos_stem", "#264d24", rough=0.58, spec=0.35)
    leaf_mats = [
        _leaf_material("shelf_pothos_leaf_deep", "#163d1b", "#245728", rough=0.30),
        _leaf_material("shelf_pothos_leaf_mid", "#1f4d22", "#31682e", rough=0.34),
        _leaf_material("shelf_pothos_leaf_var", "#265928", "#4f7c36", rough=0.32),
    ]

    bm_plant = bmesh.new()
    rng = random.Random(7731)

    # Vine control points: (control_pts, leaf_count, base_leaf_len, tip_leaf_len, outward_bias)
    vines = [
        # Vine 1: Longest trailing vine down front-left edge (down to z = 0.88)
        ([
            Vector((1.09, 3.18, 2.07)),
            Vector((1.04, 3.13, 2.13)),
            Vector((0.985, 3.09, 2.04)),
            Vector((0.955, 3.07, 1.82)),
            Vector((0.970, 3.09, 1.56)),
            Vector((0.935, 3.08, 1.30)),
            Vector((0.960, 3.10, 1.08)),
            Vector((0.945, 3.09, 0.88)),
        ], 26, 0.080, 0.044, Vector((-0.65, -0.75, -0.20))),

        # Vine 2: Deep mid-left trailing vine (down to z = 1.02)
        ([
            Vector((1.08, 3.21, 2.07)),
            Vector((1.02, 3.20, 2.12)),
            Vector((0.965, 3.19, 1.98)),
            Vector((0.915, 3.17, 1.72)),
            Vector((0.940, 3.21, 1.44)),
            Vector((0.905, 3.18, 1.22)),
            Vector((0.920, 3.19, 1.02)),
        ], 22, 0.078, 0.042, Vector((-0.85, -0.45, -0.22))),

        # Vine 3: Outer-left graceful sway (down to z = 1.22)
        ([
            Vector((1.09, 3.16, 2.07)),
            Vector((1.01, 3.12, 2.15)),
            Vector((0.930, 3.10, 2.02)),
            Vector((0.880, 3.12, 1.78)),
            Vector((0.865, 3.11, 1.50)),
            Vector((0.885, 3.13, 1.22)),
        ], 19, 0.076, 0.045, Vector((-0.80, -0.55, -0.25))),

        # Vine 4: Back-left trailing vine (down to z = 1.26)
        ([
            Vector((1.08, 3.24, 2.07)),
            Vector((1.01, 3.26, 2.11)),
            Vector((0.965, 3.27, 1.92)),
            Vector((0.945, 3.26, 1.64)),
            Vector((0.965, 3.28, 1.42)),
            Vector((0.940, 3.26, 1.26)),
        ], 16, 0.072, 0.042, Vector((-0.90, -0.25, -0.20))),

        # Vine 5: Front-left corner drape (framing top-left shelf opening, down to z = 1.54)
        ([
            Vector((1.11, 3.17, 2.07)),
            Vector((1.07, 3.10, 2.12)),
            Vector((1.01, 3.05, 1.98)),
            Vector((1.03, 3.04, 1.76)),
            Vector((0.99, 3.05, 1.54)),
        ], 14, 0.076, 0.044, Vector((-0.25, -0.95, -0.20))),

        # Vine 6: Crown bushy right-front arch (gives lush canopy over pot)
        ([
            Vector((1.11, 3.19, 2.07)),
            Vector((1.15, 3.13, 2.18)),
            Vector((1.21, 3.10, 2.15)),
            Vector((1.25, 3.12, 2.05)),
        ], 11, 0.078, 0.052, Vector((0.35, -0.85, 0.20))),

        # Vine 7: Crown upright-back fullness
        ([
            Vector((1.09, 3.22, 2.07)),
            Vector((1.06, 3.24, 2.21)),
            Vector((1.13, 3.24, 2.25)),
            Vector((1.19, 3.21, 2.19)),
        ], 12, 0.075, 0.052, Vector((0.0, -0.60, 0.55))),
    ]

    for ctrl_pts, n_leaves, l_start, l_end, out_bias in vines:
        curve_pts = _catmull_rom(ctrl_pts, samples_per_seg=6)
        _sweep_tube_bm(bm_plant, curve_pts, 0.0028, 0.0014, sides=5, mat_idx=0)
        samples = _sample_polyline(curve_pts, n_leaves, margin_start=0.035, margin_end=0.005)

        for idx_l, (pos, tan) in enumerate(samples):
            u = idx_l / max(1, n_leaves - 1)
            leaf_len = (l_start + (l_end - l_start) * u) * rng.uniform(0.86, 1.14)
            leaf_w = leaf_len * rng.uniform(0.76, 0.90)
            side = 1.0 if (idx_l % 2 == 0) else -1.0

            # Build outward-facing leaf basis: +Y = leaf blade direction, +Z = leaf upper normal
            side_vec = tan.cross(Vector((0, 0, 1)))
            if side_vec.length < 0.05:
                side_vec = Vector((1, 0, 0))
            side_vec.normalize()

            blade_dir = (
                out_bias.normalized() * 0.72
                + side_vec * (side * 0.45)
                + tan * 0.35
                + Vector((rng.uniform(-0.18, 0.18), rng.uniform(-0.18, 0.18), rng.uniform(-0.22, 0.10)))
            ).normalized()

            # Leaf upper normal tilts towards room/sky so glossy faces catch crimson light
            ref_up = Vector((-0.25, -0.45, 0.85)).normalized()
            x_axis = blade_dir.cross(ref_up)
            if x_axis.length < 0.05:
                x_axis = Vector((1, 0, 0))
            x_axis.normalize()
            z_axis = x_axis.cross(blade_dir).normalized()

            # Short petiole offset from vine stem
            pet_end = pos + blade_dir * 0.012 + z_axis * 0.004
            _sweep_tube_bm(bm_plant, [pos, pet_end], 0.0012, 0.0008, sides=4, mat_idx=0)

            rot_m = Matrix((
                (x_axis.x, blade_dir.x, z_axis.x, 0.0),
                (x_axis.y, blade_dir.y, z_axis.y, 0.0),
                (x_axis.z, blade_dir.z, z_axis.z, 0.0),
                (0.0, 0.0, 0.0, 1.0),
            ))
            roll = Euler((rng.uniform(-0.25, 0.25), rng.uniform(-0.35, 0.35), 0.0), "XYZ").to_matrix().to_4x4()
            xform = Matrix.Translation(pet_end) @ rot_m @ roll
            leaf_mat_idx = 1 + rng.choices([0, 1, 2], weights=[45, 40, 15])[0]
            _append_heart_leaf(bm_plant, xform, leaf_len, leaf_w, droop=rng.uniform(0.24, 0.42),
                               mat_idx=leaf_mat_idx)

    bmesh.ops.recalc_face_normals(bm_plant, faces=bm_plant.faces)
    plant_obj = _mesh_with_mats("prop_shelf_plant", bm_plant, coll, [mat_stem] + leaf_mats)
    _finish(plant_obj, asset="pothos", bake_group="shelf", lod=True, smooth=45.0)


# ---------------------------------------------------------------- 4B. Top Orb Lamp (z = 1.95, x ~ 1.45)

def _build_orb_lamp(coll):
    cx, cy, z0 = 1.450, 3.200, Z_TOP
    orb_r = 0.070
    orb_z = z0 + 0.026 + orb_r

    mat_base = C.principled("shelf_orb_base_black", "#17171c", rough=0.35, metal=0.65)
    mat_brass = C.principled("shelf_orb_brass", "#b8904a", rough=0.28, metal=0.88)
    mat_glow = _orb_glow_material()

    # Base pedestal + decorative open orbital rings (separate non-emissive object)
    parts = [
        C.cylinder("orb_foot", 0.056, 0.016, (cx, cy, z0), coll,
                   mat=mat_base, verts=28, origin="bottom", bevel=0.0025, radius_top=0.052),
        C.cylinder("orb_collar", 0.044, 0.012, (cx, cy, z0 + 0.015), coll,
                   mat=mat_brass, verts=28, origin="bottom", bevel=0.0015, radius_top=0.046),
        C.cylinder("orb_cup", 0.042, 0.010, (cx, cy, z0 + 0.024), coll,
                   mat=mat_base, verts=24, origin="bottom", radius_top=0.048),
    ]

    # 3 slim decorative architectural meridian/gyro rings embracing the orb (leaving >85% unobstructed!)
    bm_rings = bmesh.new()
    ring_r = orb_r + 0.008
    n_seg = 36
    ring_tilts = [
        Euler((math.radians(24), math.radians(15), 0.0), "XYZ").to_matrix(),
        Euler((math.radians(-30), math.radians(-22), math.radians(55)), "XYZ").to_matrix(),
        Euler((math.radians(78), math.radians(8), math.radians(-25)), "XYZ").to_matrix(),
    ]
    center = Vector((cx, cy, orb_z))
    for r_idx, rmat in enumerate(ring_tilts):
        pts = []
        for i in range(n_seg + 1):
            ang = math.tau * i / n_seg
            p = rmat @ Vector((ring_r * math.cos(ang), ring_r * math.sin(ang), 0.0)) + center
            pts.append(p)
        _sweep_tube_bm(bm_rings, pts, 0.0022, 0.0022, sides=6, mat_idx=0 if r_idx != 2 else 1)
    bmesh.ops.recalc_face_normals(bm_rings, faces=bm_rings.faces)
    rings_obj = _mesh_with_mats("orb_rings", bm_rings, coll, [mat_base, mat_brass])
    parts.append(rings_obj)

    bpy.context.view_layer.update()
    base_obj = C.join(parts, "prop_shelf_orb_base")
    _finish(base_obj, asset="orb_lamp", bake_group="shelf", lod=True, smooth=35.0)

    # Glowing orb itself (emissive=True, separate object!)
    orb = C.sphere("led_shelf_orb", orb_r, (cx, cy, orb_z), coll, mat=mat_glow, segments=28, rings=18)
    _finish(orb, asset="orb_lamp", bake_group="shelf", lod=False, emissive=True, smooth=60.0)


# ---------------------------------------------------------------- 4C. Top Storage Boxes (z = 1.95, x ~ 1.68)

def _build_storage_boxes(coll):
    mat_box_dark = _add_cloth_bump(
        C.principled("shelf_box_charcoal", "#32343d", rough=0.72, spec=0.30, sheen=0.24),
        scale=420, strength=0.16, rough_range=(0.64, 0.80)
    )
    mat_box_red = _add_cloth_bump(
        C.principled("shelf_box_oxblood", "#72202a", rough=0.68, spec=0.32, sheen=0.22),
        scale=420, strength=0.16, rough_range=(0.60, 0.76)
    )
    mat_metal = C.principled("shelf_box_label_metal", "#9ca0aa", rough=0.26, metal=0.88)
    mat_card = C.principled("shelf_box_label_card", "#e8e0d4", rough=0.78, spec=0.24)

    def make_box(tag: str, w: float, d: float, h: float, loc, yaw_deg: float, mat_body):
        lid_h = 0.024
        body_h = h - 0.004
        parts = [
            C.box(f"{tag}_body", (w, d, body_h), (0, 0, 0), coll,
                  mat=mat_body, bevel=0.002, segments=2, origin="bottom"),
            C.box(f"{tag}_lid", (w + 0.008, d + 0.008, lid_h), (0, 0, h - lid_h), coll,
                  mat=mat_body, bevel=0.0022, segments=2, origin="bottom"),
            # Front metallic label frame + ivory card (facing -Y)
            C.box(f"{tag}_lframe", (0.056, 0.004, 0.024), (0, -d / 2.0 - 0.0015, body_h * 0.48),
                  coll, mat=mat_metal, bevel=0.0008, segments=1),
            C.box(f"{tag}_lcard", (0.048, 0.003, 0.017), (0, -d / 2.0 - 0.0024, body_h * 0.48),
                  coll, mat=mat_card),
        ]
        bpy.context.view_layer.update()
        grp = C.join(parts, f"tmp_{tag}")
        grp.location = Vector(loc)
        grp.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)))
        return grp

    # Bottom archival box: spans x ~ 1.57..1.78, y ~ 3.11..3.33, z 1.95..2.055
    b1 = make_box("box1", 0.210, 0.220, 0.105, (1.675, 3.220, Z_TOP), -2.5, mat_box_dark)
    # Top archival box: resting squarely on b1 with slight casual angle
    b2 = make_box("box2", 0.172, 0.184, 0.084, (1.668, 3.212, Z_TOP + 0.105), 6.5, mat_box_red)

    bpy.context.view_layer.update()
    boxes = C.join([b1, b2], "prop_shelf_boxes")
    _finish(boxes, asset="storage_boxes", bake_group="shelf", lod=True, smooth=30.0)


# ---------------------------------------------------------------- 5. LED Fairy String (~60 warm-red LED beads + wire)

def _build_led_string(coll):
    mat_wire = C.principled("shelf_led_wire", "#181517", rough=0.45, metal=0.45)
    mat_led = C.emission_mat("shelf_led_fairy_crimson", "#ff1c2c", strength=22.0)

    # Path matching 01-real-workspace.png & 02-crimson-room-concept.png:
    # Draped along top front edge (x 1.06 -> 1.804, y ~ 3.072, gentle catenary sag)
    # and cascading down right front edge (x ~ 1.805, y ~ 3.072, z 1.94 -> 0.22) with gentle swags.
    ctrl_pts = [
        # Top front run (3 gentle sags)
        Vector((1.060, 3.074, 1.956)),
        Vector((1.185, 3.070, 1.922)),
        Vector((1.310, 3.074, 1.954)),
        Vector((1.435, 3.069, 1.918)),
        Vector((1.560, 3.074, 1.953)),
        Vector((1.685, 3.070, 1.920)),
        Vector((1.802, 3.074, 1.946)),
        # Top-right corner curve
        Vector((1.810, 3.071, 1.860)),
        # Right front edge vertical run with subtle organic swags between tack points
        Vector((1.814, 3.068, 1.710)),
        Vector((1.804, 3.074, 1.520)),
        Vector((1.815, 3.067, 1.335)),
        Vector((1.804, 3.074, 1.150)),
        Vector((1.814, 3.068, 0.975)),
        Vector((1.804, 3.074, 0.800)),
        Vector((1.813, 3.068, 0.625)),
        Vector((1.804, 3.074, 0.450)),
        Vector((1.811, 3.070, 0.310)),
        Vector((1.804, 3.075, 0.200)),
    ]
    wire_pts = _catmull_rom(ctrl_pts, samples_per_seg=6)

    # 1. Thin wire mesh
    bm_wire = bmesh.new()
    _sweep_tube_bm(bm_wire, wire_pts, 0.00085, 0.00085, sides=5, mat_idx=0)
    bmesh.ops.recalc_face_normals(bm_wire, faces=bm_wire.faces)
    wire_obj = C.mesh_object("prop_shelf_led_wire", bm_wire, coll)
    C.assign(wire_obj, mat_wire)
    _finish(wire_obj, asset="led_string", bake_group="shelf", lod=True, smooth=45.0)

    # 2. 60 tiny warm-red LED beads joined into `led_string` (emissive=True)
    bead_samples = _sample_polyline(wire_pts, 60, margin_start=0.015, margin_end=0.015)
    bm_beads = bmesh.new()
    for pos, tan in bead_samples:
        # Slight teardrop/capsule elongation along wire tangent
        up = Vector((0, 1, 0)) if abs(tan.y) < 0.9 else Vector((1, 0, 0))
        x_ax = tan.cross(up).normalized()
        y_ax = tan.cross(x_ax).normalized()
        rot_m = Matrix((
            (x_ax.x, y_ax.x, tan.x, 0.0),
            (x_ax.y, y_ax.y, tan.y, 0.0),
            (x_ax.z, y_ax.z, tan.z, 0.0),
            (0.0, 0.0, 0.0, 1.0),
        ))
        m = Matrix.Translation(pos) @ rot_m @ Matrix.Diagonal((1.0, 1.0, 1.25, 1.0))
        bmesh.ops.create_uvsphere(bm_beads, u_segments=8, v_segments=5, radius=0.0040, matrix=m)

    bmesh.ops.recalc_face_normals(bm_beads, faces=bm_beads.faces)
    beads_obj = C.mesh_object("led_string", bm_beads, coll)
    C.assign(beads_obj, mat_led)
    _finish(beads_obj, asset="led_string", bake_group="shelf", lod=False, emissive=True, smooth=60.0)


# ---------------------------------------------------------------- entry point

def build(ctx):
    coll = C.collection("shelf")
    _build_books(coll)
    _build_acrylic_sign(coll)
    _build_figurine_fox(coll)
    _build_figurine_robot(coll)
    _build_pothos(coll)
    _build_orb_lamp(coll)
    _build_storage_boxes(coll)
    _build_led_string(coll)
