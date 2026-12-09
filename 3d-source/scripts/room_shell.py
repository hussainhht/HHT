"""Room architecture: floor, walls with window opening, ceiling + LED cove, skirting, window,
exterior night city, door. Owner: leader. Spec: docs/3d-room/art-direction.md#room-shell."""
import math
import bpy
from mathutils import Vector

import common as C

W, D, H, T = C.ROOM_W, C.ROOM_D, C.ROOM_H, C.WALL_T
WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1 = 0.95, 2.15, 0.95, 2.15


FLOOR_PLANK_W = 0.18
FLOOR_PLANK_L = 1.20


def floor_material():
    """Dark oiled oak: one tone per physical plank (quantised object X/Y), stretched grain,
    roughness variation. The plank seams are real geometry (see plank_floor)."""
    mat = bpy.data.materials.get("room_floor_wood")
    if mat:
        return mat
    mat = bpy.data.materials.new("room_floor_wood")
    mat.use_nodes = True
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    coord = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(coord.outputs["Object"], sep.inputs[0])

    # quantise world X/Y to plank indices so the per-board tone lines up with the seams
    def floor_div(axis, size):
        div = n.new("ShaderNodeMath")
        div.operation = "DIVIDE"
        div.inputs[1].default_value = size
        l.new(sep.outputs[axis], div.inputs[0])
        fl = n.new("ShaderNodeMath")
        fl.operation = "FLOOR"
        l.new(div.outputs[0], fl.inputs[0])
        return fl.outputs[0]

    comb = n.new("ShaderNodeCombineXYZ")
    l.new(floor_div("X", FLOOR_PLANK_W), comb.inputs["X"])
    l.new(floor_div("Y", FLOOR_PLANK_L), comb.inputs["Y"])
    plank_noise = n.new("ShaderNodeTexWhiteNoise")
    plank_noise.noise_dimensions = "3D"
    l.new(comb.outputs[0], plank_noise.inputs["Vector"])
    tone = n.new("ShaderNodeValToRGB")
    tone.color_ramp.interpolation = "CONSTANT"
    stops = [("#6a4a33", 0.0), ("#5a3c2a", 0.25), ("#74533b", 0.50), ("#513627", 0.75)]
    for i, (col, pos) in enumerate(stops):
        el = tone.color_ramp.elements[i] if i < 2 else tone.color_ramp.elements.new(pos)
        el.position = pos
        el.color = C.hex_rgb(col)
    l.new(plank_noise.outputs["Value"], tone.inputs["Fac"])

    # grain runs along the plank length (Y): stretched fine noise + long figure
    grain_map = n.new("ShaderNodeMapping")
    grain_map.inputs["Scale"].default_value = (16.0, 1.4, 16.0)
    l.new(coord.outputs["Object"], grain_map.inputs["Vector"])
    grain = n.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 1.6
    grain.inputs["Detail"].default_value = 9.0
    grain.inputs["Roughness"].default_value = 0.62
    grain.inputs["Distortion"].default_value = 0.45
    l.new(grain_map.outputs[0], grain.inputs["Vector"])
    grain_ramp = n.new("ShaderNodeValToRGB")
    grain_ramp.color_ramp.elements[0].color = C.hex_rgb("#8a6a4d")
    grain_ramp.color_ramp.elements[1].color = C.hex_rgb("#f2ddc2")
    l.new(grain.outputs["Fac"], grain_ramp.inputs["Fac"])

    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.42
    l.new(tone.outputs["Color"], mix.inputs[6])
    l.new(grain_ramp.outputs["Color"], mix.inputs[7])

    # fine pore streaks at a much higher frequency
    pore_map = n.new("ShaderNodeMapping")
    pore_map.inputs["Scale"].default_value = (110.0, 2.5, 110.0)
    l.new(coord.outputs["Object"], pore_map.inputs["Vector"])
    pores = n.new("ShaderNodeTexNoise")
    pores.inputs["Scale"].default_value = 3.0
    pores.inputs["Detail"].default_value = 4.0
    l.new(pore_map.outputs[0], pores.inputs["Vector"])
    pore_mix = n.new("ShaderNodeMix")
    pore_mix.data_type = "RGBA"
    pore_mix.blend_type = "MULTIPLY"
    pore_mix.inputs["Factor"].default_value = 0.20
    l.new(mix.outputs[2], pore_mix.inputs[6])
    l.new(pores.outputs["Color"], pore_mix.inputs[7])
    l.new(pore_mix.outputs[2], bsdf.inputs["Base Color"])

    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.38
    rr.inputs["To Max"].default_value = 0.60
    l.new(grain.outputs["Fac"], rr.inputs["Value"])
    l.new(rr.outputs[0], bsdf.inputs["Roughness"])

    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.0007
    l.new(grain.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Coat Weight"].default_value = 0.14
    bsdf.inputs["Coat Roughness"].default_value = 0.24
    mat.diffuse_color = C.hex_rgb("#5d402c")
    return mat


def wall_material():
    """Matte eggshell paint with a faint large-scale mottle and orange-peel tooth.
    Close-up walls must not read as a flat digital fill under the crimson wash."""
    mat = bpy.data.materials.get("room_wall_paint")
    if mat:
        return mat
    mat = C.principled("room_wall_paint", "#d9d6d0", rough=0.86, spec=0.32)
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    coord = n.new("ShaderNodeTexCoord")

    # very low-contrast broad mottle (roller / patina) — breaks up the 8-bit bake gradient
    mottle = n.new("ShaderNodeTexNoise")
    mottle.inputs["Scale"].default_value = 7.5
    mottle.inputs["Detail"].default_value = 3.0
    mottle.inputs["Roughness"].default_value = 0.55
    l.new(coord.outputs["Object"], mottle.inputs["Vector"])
    tint = n.new("ShaderNodeValToRGB")
    tint.color_ramp.elements[0].position = 0.28
    tint.color_ramp.elements[0].color = C.hex_rgb("#d4d0c9")
    tint.color_ramp.elements[1].position = 0.74
    tint.color_ramp.elements[1].color = C.hex_rgb("#dedbd5")
    l.new(mottle.outputs["Fac"], tint.inputs["Fac"])
    l.new(tint.outputs["Color"], bsdf.inputs["Base Color"])

    # orange-peel tooth + fine paint texture
    peel = n.new("ShaderNodeTexNoise")
    peel.inputs["Scale"].default_value = 165.0
    peel.inputs["Detail"].default_value = 3.0
    l.new(coord.outputs["Object"], peel.inputs["Vector"])
    tooth = n.new("ShaderNodeTexNoise")
    tooth.inputs["Scale"].default_value = 780.0
    tooth.inputs["Detail"].default_value = 2.0
    l.new(coord.outputs["Object"], tooth.inputs["Vector"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.0016
    l.new(peel.outputs["Fac"], bump.inputs["Height"])
    fine = n.new("ShaderNodeBump")
    fine.inputs["Strength"].default_value = 0.035
    fine.inputs["Distance"].default_value = 0.0004
    l.new(tooth.outputs["Fac"], fine.inputs["Height"])
    l.new(bump.outputs[0], fine.inputs["Normal"])
    l.new(fine.outputs[0], bsdf.inputs["Normal"])
    return mat


def city_material():
    """Procedural night city, two depth layers: a hazy far skyline and a darker near skyline
    with denser warm windows. Baked once to a 1024x512 emissive map, so keep it cheap."""
    mat = bpy.data.materials.get("room_exterior_city")
    if mat:
        return mat
    mat = bpy.data.materials.new("room_exterior_city")
    mat.use_nodes = True
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    uv = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(uv.outputs["UV"], sep.inputs[0])

    # deep blue-black sky, slightly lifted at the horizon. No noise here: a coloured noise add
    # read as dirty green/magenta clouds in the bake.
    sky = n.new("ShaderNodeValToRGB")
    sky.color_ramp.elements[0].position = 0.0
    sky.color_ramp.elements[0].color = C.hex_rgb("#04070e")
    sky.color_ramp.elements[1].position = 0.62
    sky.color_ramp.elements[1].color = C.hex_rgb("#0d1728")
    l.new(sep.outputs["Y"], sky.inputs["Fac"])

    def layer(scale, hmin, hmax, win_w, win_h, mortar, thresh,
              body_col, window_col, dim_min, dim_max, seed):
        vor = n.new("ShaderNodeTexVoronoi")
        vor.feature = "F1"
        vor.voronoi_dimensions = "1D"
        vor.inputs["Scale"].default_value = scale
        vor.inputs["Randomness"].default_value = 1.0
        mul = n.new("ShaderNodeMath")
        mul.operation = "MULTIPLY_ADD"
        mul.inputs[1].default_value = 1.0
        mul.inputs[2].default_value = seed
        l.new(sep.outputs["X"], mul.inputs[0])
        l.new(mul.outputs[0], vor.inputs["W"])
        height = n.new("ShaderNodeMapRange")
        height.inputs["To Min"].default_value = hmin
        height.inputs["To Max"].default_value = hmax
        l.new(vor.outputs["Color"], height.inputs["Value"])
        is_bldg = n.new("ShaderNodeMath")
        is_bldg.operation = "LESS_THAN"
        l.new(sep.outputs["Y"], is_bldg.inputs[0])
        l.new(height.outputs[0], is_bldg.inputs[1])

        brick = n.new("ShaderNodeTexBrick")
        brick.inputs["Scale"].default_value = 1.0
        brick.inputs["Brick Width"].default_value = win_w
        brick.inputs["Row Height"].default_value = win_h
        brick.inputs["Mortar Size"].default_value = mortar
        brick.offset = 0.0
        brick.inputs["Color1"].default_value = (1, 1, 1, 1)
        brick.inputs["Color2"].default_value = (0, 0, 0, 1)
        brick.inputs["Mortar"].default_value = (0, 0, 0, 1)
        brick.inputs["Bias"].default_value = 0.0
        l.new(uv.outputs["UV"], brick.inputs["Vector"])
        bw = n.new("ShaderNodeRGBToBW")
        l.new(brick.outputs["Color"], bw.inputs[0])
        lit = n.new("ShaderNodeMath")
        lit.operation = "GREATER_THAN"
        lit.inputs[1].default_value = thresh
        l.new(bw.outputs[0], lit.inputs[0])
        lit2 = n.new("ShaderNodeMath")
        lit2.operation = "MULTIPLY"
        l.new(lit.outputs[0], lit2.inputs[0])
        l.new(is_bldg.outputs[0], lit2.inputs[1])

        # per-window brightness so lit windows are not a uniform grid of equal squares
        wn = n.new("ShaderNodeTexWhiteNoise")
        wn.noise_dimensions = "3D"
        wcomb = n.new("ShaderNodeCombineXYZ")
        l.new(sep.outputs["X"], wcomb.inputs["X"])
        l.new(sep.outputs["Y"], wcomb.inputs["Y"])
        wcomb.inputs["Z"].default_value = seed
        l.new(wcomb.outputs[0], wn.inputs["Vector"])
        dim = n.new("ShaderNodeMapRange")
        dim.inputs["To Min"].default_value = dim_min
        dim.inputs["To Max"].default_value = dim_max
        l.new(wn.outputs["Value"], dim.inputs["Value"])
        win = n.new("ShaderNodeMath")
        win.operation = "MULTIPLY"
        l.new(lit2.outputs[0], win.inputs[0])
        l.new(dim.outputs[0], win.inputs[1])

        body = n.new("ShaderNodeMix")
        body.data_type = "RGBA"
        body.inputs["Factor"].default_value = 0.0
        body.inputs[7].default_value = C.hex_rgb(body_col)
        glow = n.new("ShaderNodeMix")
        glow.data_type = "RGBA"
        glow.inputs["Factor"].default_value = 0.0
        glow.inputs[7].default_value = C.hex_rgb(window_col)
        return is_bldg.outputs[0], win.outputs[0], body_col, window_col

    far_mask, far_win, far_body, far_glow = layer(
        13.0, 0.22, 0.58, 0.0060, 0.0120, 0.0022, 0.83,
        "#1b2a41", "#c08a52", 0.30, 0.85, 3.1)
    near_mask, near_win, near_body, near_glow = layer(
        24.0, 0.30, 0.66, 0.0090, 0.0150, 0.0026, 0.80,
        "#111b2b", "#f2a95e", 0.35, 1.00, 8.7)

    acc = sky.outputs["Color"]

    def composite(acc_out, mask, body_col, glow_col, win):
        m1 = n.new("ShaderNodeMix")
        m1.data_type = "RGBA"
        l.new(mask, m1.inputs["Factor"])
        l.new(acc_out, m1.inputs[6])
        m1.inputs[7].default_value = C.hex_rgb(body_col)
        m2 = n.new("ShaderNodeMix")
        m2.data_type = "RGBA"
        l.new(win, m2.inputs["Factor"])
        l.new(m1.outputs[2], m2.inputs[6])
        m2.inputs[7].default_value = C.hex_rgb(glow_col)
        return m2.outputs[2]

    col = composite(acc, far_mask, far_body, far_glow, far_win)
    col = composite(col, near_mask, near_body, near_glow, near_win)

    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.35
    l.new(col, em.inputs["Color"])
    l.new(em.outputs[0], out.inputs[0])
    mat.diffuse_color = C.hex_rgb("#0b0d16")
    mat["emissive"] = True
    return mat


def plank_floor(coll, mat):
    """One closed floor slab whose top surface has real 1.2 mm grooves at every plank seam.
    Planks are 0.18 m wide (X) and 1.2 m long (Y), matching the material's quantised tone."""
    import bmesh
    from mathutils import Vector

    W, D, depth = C.ROOM_W, C.ROOM_D, 0.04
    gw, gd = 0.0011, 0.0010  # groove half-width / depth

    xs = []
    n = int(round(W / FLOOR_PLANK_W))
    for i in range(n + 1):
        xb = i * FLOOR_PLANK_W
        if i in (0, n):
            xs.append((xb, 0.0))
        else:
            xs.extend([(xb - gw, 0.0), (xb, -gd), (xb + gw, 0.0)])
    ys = [(0.0, 0.0)]
    yb = FLOOR_PLANK_L
    while yb < D - 1e-6:
        ys.extend([(yb - gw, 0.0), (yb, -gd), (yb + gw, 0.0)])
        yb += FLOOR_PLANK_L
    ys.append((D, 0.0))

    bm = bmesh.new()
    grid = {}
    for i, (x, zx) in enumerate(xs):
        for j, (y, zy) in enumerate(ys):
            z = -gd if (zx < 0.0 or zy < 0.0) else 0.0
            grid[(i, j)] = bm.verts.new((x, y, z))
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            bm.faces.new((grid[(i, j)], grid[(i + 1, j)],
                          grid[(i + 1, j + 1)], grid[(i, j + 1)]))
    # underside + four outer walls (closed solid for clean normals and shadowing)
    bottom = [bm.verts.new(p) for p in ((0, 0, -depth), (W, 0, -depth),
                                        (W, D, -depth), (0, D, -depth))]
    bm.faces.new(bottom)
    for j in range(len(ys) - 1):
        bm.faces.new((grid[(0, j)], grid[(0, j + 1)], bottom[3], bottom[0]))
        bm.faces.new((grid[(len(xs) - 1, j)], bottom[2], bottom[1],
                      grid[(len(xs) - 1, j + 1)]))
    for i in range(len(xs) - 1):
        bm.faces.new((grid[(i, 0)], bottom[1], bottom[0], grid[(i + 1, 0)]))
        bm.faces.new((grid[(i, len(ys) - 1)], grid[(i + 1, len(ys) - 1)],
                      bottom[2], bottom[3]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = C.mesh_object("room_floor", bm, coll)
    C.assign(obj, mat)
    return obj


def build(ctx):
    coll = C.collection("room_shell")
    wall = wall_material()
    floor = floor_material()
    white_satin = C.principled("room_trim_satin", "#e6e3de", rough=0.35, spec=0.5)
    frame = C.principled("room_window_frame", "#1d1e22", rough=0.4, metal=0.6)
    glass = C.principled("room_window_glass", "#ffffff", rough=0.02, transmission=1.0, ior=1.5)
    sill = C.principled("room_sill_stone", "#c9c4bc", rough=0.45)
    door_mat = C.principled("room_door", "#e9e6e1", rough=0.5)
    metal = C.principled("room_metal_brushed", "#8d8f94", rough=0.3, metal=1.0)

    # floor & ceiling
    f = plank_floor(coll, floor)
    C.finish(f, asset="room", bake_group="shell", lod=False, smooth=None)
    c = C.box("room_ceiling", (W + 2 * T, D + 2 * T, 0.06), (W / 2, D / 2, H + 0.03), coll, mat=wall)
    C.finish(c, asset="room", bake_group="shell", lod=False, smooth=None)

    # walls (outside the interior box)
    back = C.box("room_wall_back", (W + 2 * T, T, H), (W / 2, D + T / 2, H / 2), coll, mat=wall)
    right = C.box("room_wall_right", (T, D, H), (W + T / 2, D / 2, H / 2), coll, mat=wall)
    front = C.box("room_wall_front", (W + 2 * T, T, H), (W / 2, -T / 2, H / 2), coll, mat=wall)
    # left wall with window opening built from 4 pieces
    lx = -T / 2
    l1 = C.box("room_wall_left_a", (T, WIN_Y0, H), (lx, WIN_Y0 / 2, H / 2), coll, mat=wall)
    l2 = C.box("room_wall_left_b", (T, D - WIN_Y1, H), (lx, (WIN_Y1 + D) / 2, H / 2), coll, mat=wall)
    l3 = C.box("room_wall_left_c", (T, WIN_Y1 - WIN_Y0, WIN_Z0), (lx, (WIN_Y0 + WIN_Y1) / 2, WIN_Z0 / 2), coll, mat=wall)
    l4 = C.box("room_wall_left_d", (T, WIN_Y1 - WIN_Y0, H - WIN_Z1), (lx, (WIN_Y0 + WIN_Y1) / 2, (WIN_Z1 + H) / 2), coll, mat=wall)
    left = C.join([l1, l2, l3, l4], "room_wall_left")
    for o in (back, right, front, left):
        C.finish(o, asset="room", bake_group="shell", lod=False, smooth=None)

    # skirting boards
    sk_h, sk_d = 0.08, 0.012
    sk = [
        C.box("room_skirt_back", (W, sk_d, sk_h), (W / 2, D - sk_d / 2, sk_h / 2), coll, mat=white_satin, bevel=0.002),
        C.box("room_skirt_right", (sk_d, D, sk_h), (W - sk_d / 2, D / 2, sk_h / 2), coll, mat=white_satin, bevel=0.002),
        C.box("room_skirt_front", (W, sk_d, sk_h), (W / 2, sk_d / 2, sk_h / 2), coll, mat=white_satin, bevel=0.002),
        C.box("room_skirt_left", (sk_d, D, sk_h), (sk_d / 2, D / 2, sk_h / 2), coll, mat=white_satin, bevel=0.002),
    ]
    skirt = C.join(sk, "room_skirting")
    C.finish(skirt, asset="room", bake_group="shell", lod=False)

    # ceiling LED cove: an L-profile channel 0.08 wide, 0.05 below ceiling, all around
    cove_parts = []
    cw, cz = 0.08, H - 0.05
    for name, size, loc in (
        ("b", (W, cw, 0.012), (W / 2, D - cw / 2, cz)),
        ("f", (W, cw, 0.012), (W / 2, cw / 2, cz)),
        ("l", (cw, D - 2 * cw, 0.012), (cw / 2, D / 2, cz)),
        ("r", (cw, D - 2 * cw, 0.012), (W - cw / 2, D / 2, cz)),
    ):
        cove_parts.append(C.box(f"room_cove_{name}", size, loc, coll, mat=wall))
    # front lips (hide the strip from below)
    for name, size, loc in (
        ("bl", (W - 2 * cw, 0.01, 0.035), (W / 2, D - cw, cz + 0.0115)),
        ("fl", (W - 2 * cw, 0.01, 0.035), (W / 2, cw, cz + 0.0115)),
        ("ll", (0.01, D - 2 * cw, 0.035), (cw, D / 2, cz + 0.0115)),
        ("rl", (0.01, D - 2 * cw, 0.035), (W - cw, D / 2, cz + 0.0115)),
    ):
        cove_parts.append(C.box(f"room_cove_{name}", size, loc, coll, mat=wall))
    cove = C.join(cove_parts, "room_ceiling_cove")
    C.finish(cove, asset="room", bake_group="shell", lod=False, smooth=None)

    # window: frame, mullion, glass, sill
    fw = 0.05
    wy0, wy1, wz0, wz1 = WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1
    xm = -T / 2
    fr = [
        C.box("room_win_top", (T * 0.7, wy1 - wy0, fw), (xm, (wy0 + wy1) / 2, wz1 - fw / 2), coll, mat=frame),
        C.box("room_win_bot", (T * 0.7, wy1 - wy0, fw), (xm, (wy0 + wy1) / 2, wz0 + fw / 2), coll, mat=frame),
        C.box("room_win_l", (T * 0.7, fw, wz1 - wz0), (xm, wy0 + fw / 2, (wz0 + wz1) / 2), coll, mat=frame),
        C.box("room_win_r", (T * 0.7, fw, wz1 - wz0), (xm, wy1 - fw / 2, (wz0 + wz1) / 2), coll, mat=frame),
        C.box("room_win_mull", (T * 0.7, 0.035, wz1 - wz0), (xm, (wy0 + wy1) / 2, (wz0 + wz1) / 2), coll, mat=frame),
        C.box("room_win_handle", (0.03, 0.015, 0.12), (xm + T * 0.35 + 0.015, (wy0 + wy1) / 2 + 0.04, 1.5), coll, mat=metal, bevel=0.004),
    ]
    wframe = C.join(fr, "room_window_frame")
    C.finish(wframe, asset="window", bake_group="shell", lod=True)
    g = C.box("room_window_glass", (0.006, wy1 - wy0 - 2 * fw, wz1 - wz0 - 2 * fw), (xm, (wy0 + wy1) / 2, (wz0 + wz1) / 2), coll, mat=glass)
    C.finish(g, asset="window", bake_group="shell", lod=False, smooth=None)
    s = C.box("room_window_sill", (0.24, wy1 - wy0 + 0.12, 0.03), (0.12 - 0.02, (wy0 + wy1) / 2, wz0 - 0.015), coll, mat=sill, bevel=0.004)
    C.finish(s, asset="window", bake_group="shell", lod=False)

    # exterior night city: a large plane 6 m outside, facing +x (into the room)
    city = C.plane("room_exterior_city", (14.0, 6.0), (-6.0, 1.55, 1.2), coll, mat=city_material(),
                   rot=(math.pi / 2, 0, math.pi / 2))
    C.finish(city, asset="exterior", bake_group="shell", lod=False, emissive=True, smooth=None)

    # door on the front wall
    door = C.box("room_door", (0.9, 0.04, 2.05), (3.05, 0.02, 1.025), coll, mat=door_mat, bevel=0.004)
    knob = C.cylinder("room_door_knob", 0.025, 0.06, (2.7, 0.07, 1.0), coll, mat=metal, rot=(math.pi / 2, 0, 0))
    casing = [
        C.box("room_door_cas_l", (0.06, 0.015, 2.1), (2.57, 0.008, 1.05), coll, mat=white_satin),
        C.box("room_door_cas_r", (0.06, 0.015, 2.1), (3.53, 0.008, 1.05), coll, mat=white_satin),
        C.box("room_door_cas_t", (1.02, 0.015, 0.06), (3.05, 0.008, 2.1), coll, mat=white_satin),
    ]
    d = C.join([door, knob] + casing, "room_door")
    C.finish(d, asset="door", bake_group="shell", lod=True)
