"""Room architecture: floor, walls with window opening, ceiling + LED cove, skirting, window,
exterior night city, door. Owner: leader. Spec: docs/3d-room/art-direction.md#room-shell."""
import math
import bpy
from mathutils import Vector

import common as C

W, D, H, T = C.ROOM_W, C.ROOM_D, C.ROOM_H, C.WALL_T
WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1 = 0.95, 2.15, 0.95, 2.15


def floor_material():
    mat = bpy.data.materials.get("room_floor_wood")
    if mat:
        return mat
    mat = bpy.data.materials.new("room_floor_wood")
    mat.use_nodes = True
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    coord = n.new("ShaderNodeTexCoord")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.0, 1.0, 1.0)
    l.new(coord.outputs["Object"], mapping.inputs["Vector"])
    # planks: brick texture, planks 0.18 wide along Y (brick rows along X after rotation)
    sep = n.new("ShaderNodeSeparateXYZ")
    comb = n.new("ShaderNodeCombineXYZ")
    l.new(mapping.outputs["Vector"], sep.inputs[0])
    l.new(sep.outputs["Y"], comb.inputs["X"])
    l.new(sep.outputs["X"], comb.inputs["Y"])
    brick = n.new("ShaderNodeTexBrick")
    brick.offset = 0.37
    brick.offset_frequency = 1
    brick.squash = 1.0
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Brick Width"].default_value = 1.2
    brick.inputs["Row Height"].default_value = 0.18
    brick.inputs["Mortar Size"].default_value = 0.0015
    brick.inputs["Mortar Smooth"].default_value = 0.3
    brick.inputs["Color1"].default_value = C.hex_rgb("#5a3a26")
    brick.inputs["Color2"].default_value = C.hex_rgb("#4a2e1e")
    brick.inputs["Mortar"].default_value = C.hex_rgb("#1a110b")
    l.new(comb.outputs[0], brick.inputs["Vector"])
    # grain: stretched noise along plank length
    grain_map = n.new("ShaderNodeMapping")
    grain_map.inputs["Scale"].default_value = (2.0, 60.0, 2.0)
    l.new(comb.outputs[0], grain_map.inputs["Vector"])
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Distortion"].default_value = 0.6
    l.new(grain_map.outputs[0], noise.inputs["Vector"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.55
    l.new(brick.outputs["Color"], mix.inputs[6])
    l.new(noise.outputs["Color"], mix.inputs[7])
    l.new(mix.outputs[2], bsdf.inputs["Base Color"])
    # roughness variation
    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.32
    rr.inputs["To Max"].default_value = 0.55
    l.new(noise.outputs["Fac"], rr.inputs["Value"])
    l.new(rr.outputs[0], bsdf.inputs["Roughness"])
    # gap bump
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.25
    bump.inputs["Distance"].default_value = 0.002
    l.new(brick.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Coat Weight"].default_value = 0.25
    bsdf.inputs["Coat Roughness"].default_value = 0.18
    mat.diffuse_color = C.hex_rgb("#4f3322")
    return mat


def wall_material():
    mat = bpy.data.materials.get("room_wall_paint")
    if mat:
        return mat
    mat = C.principled("room_wall_paint", "#d9d6d0", rough=0.85, spec=0.35)
    nt = mat.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n.get("Principled BSDF")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 220.0
    noise.inputs["Detail"].default_value = 4.0
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    bump.inputs["Distance"].default_value = 0.002
    l.new(noise.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


def city_material():
    """Procedural night city: building silhouettes (wave bands) + sparse warm windows + sky."""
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
    # skyline height per column: voronoi cells in x → building heights
    vor = n.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.voronoi_dimensions = "1D"
    vor.inputs["Scale"].default_value = 14.0
    vor.inputs["Randomness"].default_value = 1.0
    l.new(sep.outputs["X"], vor.inputs["W"])
    skyline = n.new("ShaderNodeMapRange")
    skyline.inputs["To Min"].default_value = 0.25
    skyline.inputs["To Max"].default_value = 0.85
    l.new(vor.outputs["Color"], skyline.inputs["Value"])  # colour → float (first channel)
    is_bldg = n.new("ShaderNodeMath")
    is_bldg.operation = "LESS_THAN"
    l.new(sep.outputs["Y"], is_bldg.inputs[0])
    l.new(skyline.outputs[0], is_bldg.inputs[1])
    # windows grid: Brick 0.012x0.022 with 0.004 mortar; Bias=0 gives uniform [0,1] per window
    brick = n.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Brick Width"].default_value = 0.012
    brick.inputs["Row Height"].default_value = 0.022
    brick.inputs["Mortar Size"].default_value = 0.004
    brick.offset = 0.0
    brick.inputs["Color1"].default_value = (1, 1, 1, 1)
    brick.inputs["Color2"].default_value = (0, 0, 0, 1)
    brick.inputs["Mortar"].default_value = (0, 0, 0, 1)
    brick.inputs["Bias"].default_value = 0.0
    l.new(uv.outputs["UV"], brick.inputs["Vector"])
    # threshold uniform [0,1] cell values so ~18% of windows light up cleanly
    win_thresh = n.new("ShaderNodeMath")
    win_thresh.operation = "GREATER_THAN"
    win_thresh.inputs[1].default_value = 0.82
    bw = n.new("ShaderNodeRGBToBW")
    l.new(brick.outputs["Color"], bw.inputs[0])
    l.new(bw.outputs[0], win_thresh.inputs[0])
    lit = n.new("ShaderNodeMath")
    lit.operation = "MULTIPLY"
    l.new(win_thresh.outputs[0], lit.inputs[0])
    l.new(is_bldg.outputs[0], lit.inputs[1])
    # colours
    sky = n.new("ShaderNodeValToRGB")
    sky.color_ramp.elements[0].color = C.hex_rgb("#04060d")
    sky.color_ramp.elements[1].color = C.hex_rgb("#0e1528")
    l.new(sep.outputs["Y"], sky.inputs[0])
    mix_b = n.new("ShaderNodeMix")
    mix_b.data_type = "RGBA"
    l.new(is_bldg.outputs[0], mix_b.inputs["Factor"])
    l.new(sky.outputs["Color"], mix_b.inputs[6])
    mix_b.inputs[7].default_value = C.hex_rgb("#020305")
    mix_w = n.new("ShaderNodeMix")
    mix_w.data_type = "RGBA"
    l.new(lit.outputs[0], mix_w.inputs["Factor"])
    l.new(mix_b.outputs[2], mix_w.inputs[6])
    mix_w.inputs[7].default_value = C.hex_rgb("#e89b52")
    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.25
    l.new(mix_w.outputs[2], em.inputs["Color"])
    l.new(em.outputs[0], out.inputs[0])
    mat.diffuse_color = C.hex_rgb("#0b0d16")
    mat["emissive"] = True
    return mat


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
    f = C.box("room_floor", (W, D, 0.04), (W / 2, D / 2, -0.02), coll, mat=floor)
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
