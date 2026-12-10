"""Furniture and window textiles for the Crimson Room (metres, Z-up)."""

from math import cos, exp, pi, radians, sin, sqrt, tau

import bmesh
import bpy
from mathutils import Matrix, Vector

import common as C


def _surface(name, coll, mat, points, faces, uv=None):
    bm = bmesh.new()
    verts = [bm.verts.new(co) for co in points]
    layer = bm.loops.layers.uv.new("UVMap") if uv is not None else None
    if layer is not None:
        bm.verts.index_update()
    for indices in faces:
        face = bm.faces.new([verts[index] for index in indices])
        if layer is not None:
            for loop in face.loops:
                loop[layer].uv = uv[loop.vert.index]
    obj = C.mesh_object(name, bm, coll)
    C.assign(obj, mat)
    return obj


def _grid(name, coll, mat, coord, cols, rows, uv_scale=(1, 1)):
    uv = [(i / cols, j / rows) for j in range(rows + 1) for i in range(cols + 1)]
    stride = cols + 1
    faces = []
    for j in range(rows):
        for i in range(cols):
            a = j * stride + i
            faces.append((a, a + 1, a + stride + 1, a + stride))
    return _surface(name, coll, mat, [coord(u, v) for u, v in uv], faces,
                    [(u * uv_scale[0], v * uv_scale[1]) for u, v in uv])


def _loft(name, coll, mat, rings, *, caps=True, loop=False):
    """Connect equal-size perimeter rings without duplicating shared vertices."""
    length = len(rings[0])
    faces = []
    for j in range(len(rings) if loop else len(rings) - 1):
        a, b = j * length, (j + 1) % len(rings) * length
        for i in range(length):
            k = (i + 1) % length
            faces.append((a + i, a + k, b + k, b + i))
    if caps and not loop:
        faces += [tuple(reversed(range(length))),
                  tuple(range((len(rings) - 1) * length, len(rings) * length))]
    return _surface(name, coll, mat, [co for ring in rings for co in ring], faces)


def _closed_tube(name, coll, mat, path, axis, radius, depth, sides=10):
    """Oval section swept around a planar or gently bent perimeter."""
    rings = []
    axis = Vector(axis)
    for i, center in enumerate(path):
        tangent = (path[(i + 1) % len(path)] - path[i - 1]).normalized()
        across = axis.cross(tangent).normalized()
        normal = tangent.cross(across).normalized()
        rings.append([center + radius * cos(tau * k / sides) * across
                      + depth * sin(tau * k / sides) * normal for k in range(sides)])
    return _loft(name, coll, mat, rings, caps=False, loop=True)


def _superellipse(theta, power):
    x, y = cos(theta), sin(theta)
    return ((1 if x >= 0 else -1) * abs(x) ** power,
            (1 if y >= 0 else -1) * abs(y) ** power)


def _outline(count, power):
    return [_superellipse(tau * i / count, power) for i in range(count)]


def _rounded_rect(width, depth, radius, steps=6):
    points = []
    for sx, sy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        cx, cy = sx * (width / 2 - radius), sy * (depth / 2 - radius)
        for k in range(steps + 1):
            angle = radians(start + 90 * k / steps)
            points.append((cx + radius * cos(angle), cy + radius * sin(angle)))
    return points


def _nodes(mat):
    tree = mat.node_tree
    return tree.nodes, tree.links.new, tree.nodes.get("Principled BSDF")


def _grain(mat, scale, distance, *, strength=0.22, colors=None, roughness=None):
    nodes, link, bsdf = _nodes(mat)
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 2.2
    link(coord.outputs["Object"], noise.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    link(noise.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    if colors:
        ramp = _ramp(nodes, [(0.22, colors[0]), (0.78, colors[1])])
        link(noise.outputs["Fac"], ramp.inputs["Fac"])
        link(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    if roughness:
        variation = nodes.new("ShaderNodeMapRange")
        variation.inputs["To Min"].default_value, variation.inputs["To Max"].default_value = roughness
        link(noise.outputs["Fac"], variation.inputs["Value"])
        link(variation.outputs["Result"], bsdf.inputs["Roughness"])
    return noise.outputs["Fac"], bump


def _ramp(nodes, stops):
    node = nodes.new("ShaderNodeValToRGB")
    ramp = node.color_ramp
    ramp.interpolation = "LINEAR"
    for i, (position, color) in enumerate(stops):
        element = ramp.elements[i] if i < 2 else ramp.elements.new(position)
        element.position = position
        element.color = C.hex_rgb(color)
    return node


def _plaid():
    """Charcoal wool tartan: ~10 cm ground checks with 2 cm wine/cream bands and a subtle
    diagonal twill tooth. Kept low-contrast so the duvet reads as cloth, not picnic check."""
    mat = C.principled("furn_duvet_twill", "#332e37", rough=0.84, spec=0.26, sheen=0.42)
    _, bump = _grain(mat, 690, 0.00042, strength=0.10)
    nodes, link, bsdf = _nodes(mat)
    coord = nodes.new("ShaderNodeTexCoord")

    main_stops = [
        (0.00, "#1f1b23"), (0.18, "#1f1b23"), (0.20, "#4a3b48"), (0.36, "#4a3b48"),
        (0.38, "#18151c"), (0.46, "#18151c"), (0.465, "#a04a5a"), (0.49, "#3a3040"),
        (0.62, "#3a3040"), (0.63, "#d8c6c6"), (0.655, "#44343f"), (0.80, "#44343f"),
        (0.815, "#7a3f4e"), (0.90, "#332c38"), (1.00, "#1f1b23"),
    ]

    def wave(axis, scale, stops):
        node = nodes.new("ShaderNodeTexWave")
        node.bands_direction = axis
        node.wave_profile = "SAW"
        node.inputs["Scale"].default_value = scale
        link(coord.outputs["UV"], node.inputs["Vector"])
        ramp = _ramp(nodes, stops)
        link(node.outputs["Fac"], ramp.inputs["Fac"])
        return ramp.outputs["Color"]

    x_main = wave("X", 7.0, main_stops)
    y_main = wave("Y", 7.0, main_stops)
    weave = nodes.new("ShaderNodeMixRGB")
    weave.blend_type = "MIX"
    weave.inputs[0].default_value = 0.5
    link(x_main, weave.inputs[1])
    link(y_main, weave.inputs[2])
    link(weave.outputs[0], bsdf.inputs["Base Color"])

    twill = nodes.new("ShaderNodeTexWave")
    twill.bands_direction = "DIAGONAL"
    twill.inputs["Scale"].default_value = 260.0
    link(coord.outputs["UV"], twill.inputs["Vector"])
    tooth = nodes.new("ShaderNodeBump")
    tooth.inputs["Strength"].default_value = 0.05
    tooth.inputs["Distance"].default_value = 0.00012
    link(twill.outputs["Fac"], tooth.inputs["Height"])
    link(tooth.outputs[0], bump.inputs["Normal"])
    return mat


def _desk(coll):
    laminate = C.principled("furn_desk_laminate", "#232226", rough=0.52, spec=0.35)
    _grain(laminate, 780, 0.00020, colors=("#191a1e", "#2f2e33"), roughness=(0.45, 0.66))
    band = C.principled("furn_desk_edge_band", "#303034", rough=0.48, spec=0.36)
    _grain(band, 190, 0.00024, colors=("#242427", "#38383b"))
    steel = C.principled("furn_powder_coat", "#222226", rough=0.43, metal=0.32)
    _grain(steel, 810, 0.0003, roughness=(0.40, 0.54))
    rubber = C.principled("furn_foot_rubber", "#151518", rough=0.8)
    fastener = C.principled("furn_blackened_hardware", "#3b3b42", rough=0.4, metal=0.6)

    # The shared DESK_Z is also the placement datum for tech, props and lighting.
    x, y = 2.725, 3.04
    outline = _rounded_rect(1.65, 0.68, 0.013)
    profiles = [(0.003, -0.025), (0.0009, -0.0237), (0.0, -0.0216),
                (0.0, -0.0034), (0.0009, -0.0013), (0.003, 0.0)]
    rings = [[(x + px * (1 - d / 0.825), y + py * (1 - d / 0.34), C.DESK_Z + h)
              for px, py in outline] for d, h in profiles]
    top = _loft("furn_desk_top", coll, laminate, rings)
    top.data.materials.append(band)
    for face in top.data.polygons:
        if len(face.vertices) == 4:
            face.material_index = 1
    C.finish(top, asset="desk", bake_group="furniture", lod=False, smooth=42)

    parts = []
    for leg_x in (1.965, 3.485):
        for leg_y in (2.765, 3.315):
            parts.append(C.box("furn_leg", (0.05, 0.05, 0.734), (leg_x, leg_y, 0.383),
                               coll, mat=steel, bevel=0.003, segments=3))
            parts.append(C.cylinder("furn_foot_thread", 0.008, 0.017, (leg_x, leg_y, 0.013),
                                    coll, mat=fastener, verts=12))
            parts.append(C.cylinder("furn_foot", 0.0215, 0.009, (leg_x, leg_y, 0.0045), coll,
                                    mat=rubber, verts=20, bevel=0.0015))
    for rail_y in (2.765, 3.315):
        parts.append(C.box("furn_long_apron", (1.472, 0.038, 0.057), (x, rail_y, 0.720),
                           coll, mat=steel, bevel=0.0025))
    for rail_x in (1.965, 3.485):
        parts.append(C.box("furn_side_apron", (0.038, 0.502, 0.055), (rail_x, y, 0.720),
                           coll, mat=steel, bevel=0.0025))
    parts.append(C.box("furn_back_crossbar", (1.473, 0.035, 0.038), (x, 3.315, 0.208), coll,
                       mat=steel, bevel=0.0025))
    C.finish(C.join(parts, "furn_desk_frame"), asset="desk", bake_group="furniture", lod=False)


def _shelf(coll):
    laminate = C.principled("furn_shelf_satin", "#e6e1dc", rough=0.42, spec=0.35)
    back = C.principled("furn_shelf_back", "#dfd9d3", rough=0.57, spec=0.29)
    toe = C.principled("furn_shelf_toe", "#cfcac4", rough=0.56)
    parts = []
    for x in (1.009, 1.791):
        parts.append(C.box("furn_shelf_side", (0.018, 0.30, 1.95), (x, 3.23, 0.975),
                           coll, mat=laminate, bevel=0.0014, segments=3))
    for z in (0.10, 0.45, 0.80, 1.15, 1.50, 1.95):
        parts.append(C.box("furn_shelf_board", (0.764, 0.292, 0.018), (1.4, 3.226, z - 0.009),
                           coll, mat=laminate, bevel=0.00135, segments=3))
    parts.append(C.box("furn_shelf_back", (0.764, 0.008, 1.932), (1.4, 3.376, 0.966),
                       coll, mat=back, bevel=0.00065))
    parts.append(C.box("furn_shelf_plinth", (0.764, 0.043, 0.084), (1.4, 3.122, 0.042),
                       coll, mat=toe, bevel=0.0014))
    carcass = C.join(parts, "furn_bookshelf_carcass")
    C.finish(carcass, asset="bookshelf", bake_group="shelf", lod=False, interact="bookshelf")

    felt = C.principled("furn_bin_felt", "#424147", rough=0.89, spec=0.23, sheen=0.53)
    _grain(felt, 410, 0.0009, colors=("#35343a", "#55535a"))
    rim = C.principled("furn_bin_binding", "#343236", rough=0.83, spec=0.28, sheen=0.38)
    _grain(rim, 625, 0.00045)
    for index, x in enumerate((1.21, 1.59), 1):
        y = 3.232

        def perimeter(w, d, z):
            return [Vector((x + a, y + b, z)) for a, b in _rounded_rect(w, d, 0.010)]

        rings = [perimeter(w, d, z) for w, d, z in
                 ((0.335, 0.232, 0.103), (0.344, 0.241, 0.109), (0.354, 0.249, 0.350),
                  (0.353, 0.248, 0.354), (0.343, 0.238, 0.354), (0.335, 0.229, 0.114))]
        body = _loft("furn_felt_body", coll, felt, rings)
        body.data.materials.append(rim)
        for poly in body.data.polygons[2 * len(rings[0]):4 * len(rings[0])]:
            poly.material_index = 1
        pull_rings = []
        for dx, protrusion in ((-0.055, 0), (-0.045, 0.009), (-0.024, 0.017),
                               (0, 0.019), (0.024, 0.017), (0.045, 0.009), (0.055, 0)):
            pull_rings.append([(x + dx, 3.108 - protrusion + width, 0.313 + height)
                               for width, height in ((-0.002, -0.011), (0.002, -0.011),
                                                     (0.002, 0.011), (-0.002, 0.011))])
        pull = _loft("furn_bin_pull", coll, rim, pull_rings)
        C.add_bevel(pull, 0.0014, 2)
        pocket = C.join([body, pull], f"furn_bookshelf_bin_{index}")
        C.finish(pocket, asset="bookshelf", bake_group="shelf", lod=False)


def _seat_coord(u, v):
    x = 0.251 * u * (0.96 + 0.04 * v)
    y = 0.026 + 0.247 * v - 0.020 * max(0, v) * u * u
    return x, y


def _seat_pad(coll, textile, shell, piping):
    outline = _outline(72, 0.54)
    rings = []
    for scale, z in ((0.83, 0.422), (0.98, 0.431), (1, 0.448), (0.99, 0.463),
                     (0.95, 0.478), (0.80, 0.485), (0.54, 0.487), (0.27, 0.489)):
        ring = []
        for u, v in outline:
            x, y = _seat_coord(u * scale, v * scale)
            contour = scale ** 2 * (0.014 * u * u - 0.010 * max(0, v) + 0.003 * v * u)
            ring.append(Vector((x, y, z + contour)))
        rings.append(ring)
    pad = _loft("furn_seat_pad", coll, textile, rings)
    seam = _closed_tube("furn_seat_seam", coll, piping, rings[2], (0, 0, 1), 0.0016, 0.0014,
                        sides=6)
    underside = _loft("furn_seat_shell", coll, shell,
                      [[(*_seat_coord(u * scale, v * scale), z + 0.011 * u * u)
                        for u, v in outline]
                       for scale, z in ((0.76, 0.397), (0.9, 0.406), (0.96, 0.423), (0.94, 0.434))])
    return [pad, seam, underside]


def _back_coord(u, v):
    s = (v + 1) / 2
    radius = 0.225 + 0.040 * sin(pi * s) + 0.009 * s
    x = u * radius * sqrt(1 - 0.29 * v ** 8)
    y = -0.198 - 0.100 * s + 0.067 * exp(-((s - 0.34) / 0.25) ** 2) + 0.046 * u * u
    z = 0.787 + 0.298 * v * sqrt(1 - 0.30 * u ** 8) + 0.015 * u * u
    return Vector((x, y, z))


def _head_coord(u, v):
    x = 0.146 * u * sqrt(1 - 0.36 * v ** 8)
    y = -0.255 - 0.012 * v + 0.035 * u * u
    z = 1.174 + 0.061 * v * sqrt(1 - 0.30 * u ** 8) - 0.010 * u * u
    return Vector((x, y, z))


def _open_weave(name, coll, mat, coord, cols, rows):
    """One connected knit with open cells, shared intersections and two-sided shading."""
    grid = [(2 * i / cols - 1, 2 * j / rows - 1)
            for j in range(rows + 1) for i in range(cols + 1)]
    uv = list(grid)
    faces = []
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            corners = (a, a + 1, a + cols + 2, a + cols + 1)
            u, v = grid[a]
            start = len(uv)
            # Offset alternate apertures slightly to suggest staggered warp crossings.
            bias = 0.028 * (-1 if (i + j) % 2 else 1)
            for x, y in ((0.25, 0.24), (0.75, 0.24), (0.75, 0.76), (0.25, 0.76)):
                uv.append((u + 2 * (x + bias) / cols, v + 2 * (y - bias) / rows))
            for k in range(4):
                other = (k + 1) % 4
                faces.append((corners[k], start + k, start + other, corners[other]))
    return _surface(name, coll, mat, [coord(u, v) for u, v in uv], faces,
                    [((u + 1) / 2, (v + 1) / 2) for u, v in uv])


def _chair_membrane(name, coll, coord, cols, rows, frame, welt, mesh, radius):
    parts = [_open_weave(f"furn_{name}_knit", coll, mesh, coord, cols, rows)]
    steps = 28
    edge = [(2 * k / steps - 1, -1) for k in range(steps)]
    edge += [(1, 2 * k / steps - 1) for k in range(steps)]
    edge += [(1 - 2 * k / steps, 1) for k in range(steps)]
    edge += [(-1, 1 - 2 * k / steps) for k in range(steps)]
    path = [coord(u, v) for u, v in edge]
    parts.append(_closed_tube(f"furn_{name}_frame", coll, frame, path, (0, -1, 0),
                              radius, radius * 1.1))
    lip = [coord(0.97 * u, 0.975 * v) + Vector((0, 0.002, 0)) for u, v in edge]
    parts.append(_closed_tube(f"furn_{name}_welt", coll, welt, lip, (0, -1, 0),
                              radius * 0.33, radius * 0.51, sides=8))
    return parts


def _chair_base(coll, frame, metal, tread, shell):
    parts = [
        C.cylinder("furn_chair_hub", 0.049, 0.061, (0, 0, 0.128), coll,
                   mat=frame, verts=24, bevel=0.006),
        C.cylinder("furn_chair_gas_shroud", 0.025, 0.184, (0, 0, 0.227), coll,
                   mat=shell, verts=24, bevel=0.002, radius_top=0.023),
        C.cylinder("furn_chair_gas_rod", 0.014, 0.105, (0, 0, 0.349), coll,
                   mat=metal, verts=20, bevel=0.0008),
        C.cylinder("furn_chair_cylinder_collar", 0.024, 0.009, (0, 0, 0.320), coll,
                   mat=frame, verts=24, bevel=0.002),
    ]
    for i in range(5):
        a = tau * i / 5 + pi / 2
        direction = Vector((cos(a), sin(a), 0))
        across = Vector((-sin(a), cos(a), 0))
        rings = []
        for r, w, top, bottom in ((0.013, 0.025, 0.153, 0.111), (0.056, 0.028, 0.151, 0.105),
                                  (0.157, 0.023, 0.129, 0.085), (0.265, 0.019, 0.099, 0.069),
                                  (0.297, 0.016, 0.089, 0.066)):
            section = ((-w, top - 0.005), (-w, bottom + 0.004), (-w + 0.004, bottom),
                       (w - 0.004, bottom), (w, bottom + 0.004), (w, top - 0.005),
                       (w - 0.005, top), (-w + 0.005, top))
            rings.append([direction * r + across * dx + Vector((0, 0, z)) for dx, z in section])
        spoke = _loft("furn_chair_spoke", coll, frame, rings)
        C.add_bevel(spoke, 0.0017, 2)
        parts.append(spoke)
        parts.append(C.cylinder("furn_castor_stem", 0.013, 0.024,
                                direction * 0.282 + Vector((0, 0, 0.066)), coll,
                                mat=metal, verts=16, bevel=0.001))
        center = direction * 0.291 + Vector((0, 0, 0.029))
        axle = across.to_track_quat("Z", "Y").to_euler()
        parts.append(C.cylinder("furn_castor_axle", 0.0135, 0.044, center, coll,
                                mat=frame, verts=16, rot=axle, bevel=0.002))
        for side in (-1, 1):
            parts.append(C.cylinder("furn_castor_tread", 0.029, 0.016, center + side * 0.020 * across,
                                    coll, mat=tread, verts=24, rot=axle, bevel=0.003))
            parts.append(C.cylinder("furn_castor_hubcap", 0.0165, 0.0018, center + side * 0.028 * across,
                                    coll, mat=shell, verts=20, rot=axle, bevel=0.0007))
    return parts


def _chair_arms(coll, frame, metal, shell, arm_pad):
    parts = []
    for side in (-1, 1):
        sx = side * 0.273
        parts.append(C.curve_tube("furn_arm_mount", [(side * 0.159, -0.052, 0.413),
                                                    (side * 0.239, -0.060, 0.425),
                                                    (sx, -0.053, 0.482),
                                                    (sx, -0.046, 0.564)], 0.017, coll,
                                  mat=frame, resolution=5, bevel_res=2))
        parts.append(C.box("furn_arm_slide", (0.029, 0.038, 0.091), (sx, -0.046, 0.594), coll,
                           mat=metal, bevel=0.004, segments=3))
        parts.append(C.box("furn_arm_height_housing", (0.039, 0.046, 0.064), (sx, -0.046, 0.556),
                           coll, mat=shell, bevel=0.006, segments=3))
        parts.append(C.box("furn_arm_height_release", (0.008, 0.023, 0.013),
                           (sx + side * 0.019, -0.041, 0.566), coll,
                           mat=frame, bevel=0.0024))
        points = _rounded_rect(0.079, 0.257, 0.030, 8)
        rings = [[(sx + a * scale + side * 0.038 * b, 0.021 + b * scale, z - 0.034 * b)
                  for a, b in points]
                 for scale, z in ((0.81, 0.623), (0.98, 0.630), (1, 0.640),
                                  (0.96, 0.651), (0.78, 0.653))]
        parts.append(_loft("furn_arm_pad", coll, arm_pad, rings))
    return parts


def _chair(coll):
    frame = C.principled("furn_chair_graphite", "#29292e", rough=0.39, metal=0.16)
    _grain(frame, 700, 0.00024)
    shell = C.principled("furn_chair_molded_nylon", "#1a1a1e", rough=0.55, spec=0.35)
    metal = C.principled("furn_chair_dark_nickel", "#61636a", rough=0.31, metal=0.72)
    textile = C.principled("furn_chair_seat_textile", "#35343a", rough=0.78, spec=0.24, sheen=0.26)
    _grain(textile, 610, 0.00065, colors=("#29282d", "#44434a"))
    # open weave is two-sided: a high sheen made the inside faces flare white against the
    # cove, so the knit is darker and flatter than the seat textile.
    knit = C.principled("furn_chair_open_knit", "#3b3940", rough=0.74, spec=0.22, sheen=0.20)
    _grain(knit, 715, 0.00042, colors=("#302e35", "#43414a"))
    seam = C.principled("furn_chair_seam", "#38363d", rough=0.64, sheen=0.4)
    tread = C.principled("furn_chair_castor_tread", "#121216", rough=0.73, spec=0.31)
    arm_pad = C.principled("furn_chair_arm_pad", "#2b2a30", rough=0.57, spec=0.29)
    _grain(arm_pad, 320, 0.00032)

    base = _chair_base(coll, frame, metal, tread, shell)
    seat = _seat_pad(coll, textile, shell, seam)
    seat.append(C.box("furn_chair_tilt_block", (0.171, 0.203, 0.046), (0, -0.028, 0.390),
                      coll, mat=frame, bevel=0.01, segments=3))
    seat.append(C.cylinder("furn_chair_tilt_tension", 0.033, 0.028, (0, 0.063, 0.365), coll,
                           mat=shell, verts=20, bevel=0.004))
    seat.append(C.curve_tube("furn_chair_tilt_lever",
                             [(0.061, 0.037, 0.391), (0.148, 0.045, 0.388), (0.224, 0.071, 0.378)],
                             0.005, coll, mat=metal, resolution=6, bevel_res=2))
    seat.append(C.box("furn_chair_tilt_grip", (0.050, 0.025, 0.014), (0.221, 0.071, 0.378), coll,
                      mat=shell, bevel=0.006, rot=(0, 0, 0.24)))
    back = _chair_membrane("backrest", coll, _back_coord, 62, 68, frame, seam, knit, 0.014)
    back.append(C.curve_tube("furn_chair_tilt_spine", [(0, -0.098, 0.39), (0, -0.213, 0.403),
                                                      (0, -0.238, 0.473), (0, -0.231, 0.612),
                                                      (0, -0.245, 0.713)],
                             0.027, coll, mat=frame, resolution=8, bevel_res=3))
    for side in (-1, 1):
        back.append(C.curve_tube("furn_chair_lumbar_yoke",
                                 [(0, -0.226, 0.565), (side * 0.102, -0.244, 0.575),
                                  (side * 0.178, -0.227, 0.622), (side * 0.236, -0.162, 0.683)],
                                 0.019, coll, mat=frame, resolution=7, bevel_res=3))
        back.append(C.cylinder("furn_chair_lumbar_pivot", 0.0185, 0.013,
                               (side * 0.231, -0.169, 0.682), coll, mat=metal, verts=22,
                               rot=(0, pi / 2, 0), bevel=0.002))
    support = _outline(52, 0.63)
    pad_rings = [[(0.170 * scale * u, y + 0.042 * u * u, 0.651 + 0.053 * scale * v)
                  for u, v in reversed(support)]
                 for scale, y in ((0.74, -0.248), (0.97, -0.236), (1.0, -0.217), (0.84, -0.204))]
    back.append(_loft("furn_chair_lumbar_pad", coll, shell, pad_rings))

    head = _chair_membrane("headrest", coll, _head_coord, 37, 20, frame, seam, knit, 0.013)
    head.append(C.curve_tube("furn_chair_head_slide",
                             [(0, -0.299, 1.033), (0, -0.325, 1.080), (0, -0.320, 1.146)],
                             0.015, coll, mat=frame, resolution=7, bevel_res=3))
    head.append(C.cylinder("furn_chair_head_pivot", 0.021, 0.104, (0, -0.299, 1.161), coll,
                           mat=frame, verts=22, rot=(0, pi / 2, 0), bevel=0.004))
    for side in (-1, 1):
        head.append(C.curve_tube("furn_chair_head_yoke",
                                 [(side * 0.035, -0.302, 1.161), (side * 0.072, -0.288, 1.158),
                                  (side * 0.116, -0.253, 1.149)],
                                 0.010, coll, mat=shell, resolution=6, bevel_res=2))

    turn = Matrix.Translation((2.45, 2.15, 0)) @ Matrix.Rotation(radians(-20), 4, "Z")
    groups = [("base", base), ("seat", seat), ("backrest", back), ("headrest", head),
              ("armrests", _chair_arms(coll, frame, metal, shell, arm_pad))]
    for suffix, parts in groups:
        obj = C.join(parts, f"furn_chair_{suffix}")
        bpy.context.view_layer.update()
        obj.matrix_world = turn @ obj.matrix_world
        C.finish(obj, asset="chair", bake_group="furniture", lod=True, smooth=39)


def _quilt_coord(s, t):
    # Parameter space includes the two hanging sides and the foot of the bed.
    u, v = -0.17 + 1.38 * s, -0.155 + 1.155 * t
    x, y = 0.027 + 0.895 * u, 0.089 + 1.46 * v
    side = 0 if 0 <= u <= 1 else (-u / 0.17 if u < 0 else (u - 1) / 0.21)
    foot = max(0, -v / 0.155)
    side_angle, foot_angle = pi * side / 2, pi * foot / 2
    side_drop = (0.118 if u < 0 else 0.239) * (1 - cos(side_angle))
    foot_drop = 0.197 * (1 - cos(foot_angle))
    if u < 0:
        x = 0.027 - 0.024 * sin(side_angle)
    elif u > 1:
        x = 0.922 + 0.092 * sin(side_angle)
        x += side ** 1.5 * (0.012 * sin(9 * y + 0.7) + 0.008 * sin(23 * y - 1.2))
    if v < 0:
        y = 0.089 - 0.075 * sin(foot_angle) + 0.008 * foot * sin(19 * x + 2)

    # Broad, asymmetric folds taper into smaller wrinkles at the edges.
    sweep = y + 0.26 * x + 0.07 * sin(8 * x + 2 * y)
    ridge = 0.034 * sin(26 * sweep) * exp(-((y - 1.31) / 0.27) ** 2)
    ridge += 0.036 * exp(-((sweep - 1.39) / 0.069) ** 2) * (0.74 + 0.26 * sin(4.0 * x))
    curl = 0.034 * sin(20 * y - 11 * x + 1.9 * sin(4 * x + 1.9 * y))
    curl *= 0.32 + 0.68 * exp(-((y - 0.66) / 0.48) ** 2)
    crease = 0.009 * sin(44 * y + 23 * x + 2 * sin(8 * x - 2 * y))
    crease *= 0.60 + 0.4 * sin(9 * y - 6 * x)
    rumple = 0.007 * sin(13 * y + 12 * x) * sin(11 * y - 19 * x)
    lift = (ridge + curl + crease + rumple) * (1 - 0.56 * max(side, foot))
    hem = 0.018 * side ** 1.5 * sin(22 * y - 1) + 0.012 * foot ** 1.5 * sin(28 * x + 0.7)
    drop = sqrt(side_drop ** 2 + foot_drop ** 2)
    clearance = 0.030 + lift
    top = 0.557 + (clearance + sqrt(clearance ** 2 + 0.005 ** 2)) / 2
    z = top + hem - drop
    return Vector((x, y, z))


def _bed_pillow(name, coll, material, welt, x, y, angle):
    outline = _outline(88, 0.44)
    rings = []
    for scale, height in ((0.33, -0.039), (0.68, -0.036), (0.89, -0.027),
                          (0.98, -0.012), (1, 0), (0.96, 0.014), (0.84, 0.032),
                          (0.66, 0.047), (0.44, 0.052), (0.22, 0.053)):
        ring = []
        for u, v in outline:
            dx, dy = 0.201 * u * scale, 0.168 * v * scale
            corner = abs(u * v) ** 2
            pinch = scale ** 2 * (0.014 * corner - 0.014 * sin(9 * dx + 4 * dy) * v * v)
            wrinkles = 0.0028 * sin(34 * dx - 21 * dy) * sin(55 * dy) * scale ** 2
            z = 0.601 + height + pinch + wrinkles + 0.10 * dy
            ring.append(Vector((x + cos(angle) * dx - sin(angle) * dy,
                                y + sin(angle) * dx + cos(angle) * dy, z)))
        rings.append(ring)
    fill = _loft("furn_pillow_fill", coll, material, rings)
    cord = _closed_tube("furn_pillow_piping", coll, welt, rings[4], (0, 0, 1),
                        0.0018, 0.0015, sides=6)
    obj = C.join([fill, cord], name)
    C.finish(obj, asset="bed", bake_group="furniture", lod=True, smooth=46)


def _bed(coll):
    base = C.principled("furn_bed_blackened_oak", "#2a2428", rough=0.46, spec=0.34)
    noise, _ = _grain(base, 8, 0.0015, colors=("#211b1e", "#3e3334"), roughness=(0.44, 0.56))
    nodes, link, _ = _nodes(base)
    mapping = nodes.new("ShaderNodeVectorMath")
    mapping.operation = "MULTIPLY"
    mapping.inputs[1].default_value = (7.0, 0.75, 31.0)
    coord = nodes.new("ShaderNodeTexCoord")
    link(coord.outputs["Object"], mapping.inputs[0])
    link(mapping.outputs["Vector"], noise.node.inputs["Vector"])
    feet = C.principled("furn_bed_feet", "#18171b", rough=0.66)
    headboard = C.principled("furn_headboard_fabric", "#343039", rough=0.82, spec=0.28, sheen=0.44)
    _grain(headboard, 510, 0.00075, colors=("#2a272e", "#423b44"))
    mattress = C.principled("furn_mattress_tick", "#77717a", rough=0.77, spec=0.28, sheen=0.32)
    _grain(mattress, 655, 0.00055, colors=("#68626a", "#8b8389"))
    mattress_side = C.principled("furn_mattress_boxing", "#4f4a54", rough=0.79, sheen=0.38)
    _grain(mattress_side, 525, 0.00055)
    piping = C.principled("furn_bed_welt", "#443842", rough=0.68, sheen=0.42)
    pillow_a = C.principled("furn_pillow_charcoal", "#43404b", rough=0.78, spec=0.30, sheen=0.39)
    pillow_b = C.principled("furn_pillow_wine", "#4e343c", rough=0.81, spec=0.29, sheen=0.42)
    _grain(pillow_a, 625, 0.00055, colors=("#393640", "#4d4954"))
    _grain(pillow_b, 625, 0.00055, colors=("#422c35", "#5a3e45"))

    frame = [C.box("furn_bed_platform", (0.95, 2.00, 0.188), (0.475, 1.05, 0.226), coll,
                   mat=base, bevel=0.018, segments=4)]
    for x in (0.101, 0.849):
        for y in (0.166, 1.943):
            frame.append(C.box("furn_bed_recessed_foot", (0.102, 0.103, 0.148), (x, y, 0.074),
                               coll, mat=feet, bevel=0.011, segments=3))
    frame.append(C.box("furn_bed_headboard", (0.934, 0.093, 0.477), (0.475, 2.001, 0.5145),
                       coll, mat=headboard, bevel=0.029, segments=5))
    C.finish(C.join(frame, "furn_bed_frame"), asset="bed", bake_group="furniture", lod=True)

    outline = _rounded_rect(0.904, 1.895, 0.071, 12)
    rings = [[Vector((0.475 + a * sx, 1.018 + b * sy, z)) for a, b in outline]
             for sx, sy, z in ((0.948, 0.967, 0.319), (0.988, 0.989, 0.328),
                               (1, 1, 0.350), (1, 1, 0.510), (0.985, 0.991, 0.535),
                               (0.934, 0.966, 0.550))]
    cushion = _loft("furn_bed_mattress_tick", coll, mattress, rings)
    cushion.data.materials.append(mattress_side)
    for poly in cushion.data.polygons[:3 * len(outline)]:
        poly.material_index = 1
    cords = [_closed_tube("furn_mattress_welt", coll, piping, rings[i], (0, 0, 1),
                          0.0025, 0.0024, sides=8) for i in (2, 3)]
    C.finish(C.join([cushion, *cords], "furn_bed_mattress"),
             asset="bed", bake_group="furniture", lod=True)

    quilt = _grid("furn_bed_duvet", coll, _plaid(), _quilt_coord, 84, 102, uv_scale=(1.28, 1.69))
    seam = C.principled("furn_duvet_binding", "#4e3b45", rough=0.78, spec=0.30, sheen=0.28)
    quilt.data.materials.append(seam)
    thickness = quilt.modifiers.new("Duvet loft and bound edges", "SOLIDIFY")
    thickness.thickness = 0.0105
    thickness.offset = 0.12
    thickness.use_rim_only = True
    thickness.material_offset_rim = 1
    C.finish(quilt, asset="bed", bake_group="furniture", lod=True, smooth=55)

    _bed_pillow("furn_bed_pillow_left", coll, pillow_b, piping, 0.262, 1.762, radians(6))
    _bed_pillow("furn_bed_pillow_right", coll, pillow_a, piping, 0.68, 1.749, radians(-8))


def _drape_point(s, t, start, width, drawn_back):
    gathering = sin(pi * t) ** 1.25
    phase = tau * (s * (4.4 if drawn_back else 4.7) + 0.11 * sin(5 * s + 3 * t))
    pleats = cos(phase) + 0.24 * cos(2 * phase + 0.5) + 0.11 * sin(3 * phase + 0.6)
    x = 0.154 + (0.029 + 0.013 * t) * pleats + 0.008 * gathering * sin(9 * s - 7 * t)
    gather = (-0.064 if drawn_back else 0.036) * gathering
    y = start + width * s + gather * s + 0.007 * gathering * sin(phase + 1.0)
    z = 2.316 - 1.344 * t + 0.012 * t ** 6 * cos(phase + 0.3)
    return Vector((x, y, z))


def _curtains(coll):
    velvet = C.principled("furn_curtain_velvet", "#461f2c", rough=0.79, spec=0.31, sheen=0.66)
    _grain(velvet, 510, 0.00052, colors=("#341723", "#502433"), roughness=(0.71, 0.87))
    edge = C.principled("furn_curtain_binding", "#3e1b27", rough=0.79, spec=0.27, sheen=0.53)
    brass = C.principled("furn_curtain_black_iron", "#333036", rough=0.42, metal=0.64)
    _grain(brass, 750, 0.00024)
    rod_x, rod_z = 0.158, 2.35
    hardware = [C.cylinder("furn_curtain_rod_shaft", 0.0125, 1.548, (rod_x, 1.55, rod_z), coll,
                           mat=brass, verts=28, rot=(pi / 2, 0, 0), bevel=0.001)]
    for y in (0.776, 2.324):
        hardware.append(C.cylinder("furn_curtain_finial", 0.018, 0.051, (rod_x, y, rod_z), coll,
                                   mat=brass, verts=24, rot=(pi / 2, 0, 0), bevel=0.004))
        mount_y = y + (0.035 if y < 1.55 else -0.035)
        hardware.append(C.cylinder("furn_curtain_mount_plate", 0.029, 0.009,
                                    (0.005, mount_y, rod_z), coll, mat=brass, verts=24,
                                    rot=(0, pi / 2, 0), bevel=0.002))
        hardware.append(C.cylinder("furn_curtain_mount_arm", 0.008, 0.151,
                                    (0.079, mount_y, rod_z), coll, mat=brass, verts=16,
                                    rot=(0, pi / 2, 0), bevel=0.001))
    for name, start, width, drawn_back in (("left", 0.812, 0.187, True),
                                           ("right", 1.947, 0.350, False)):
        def coord(s, t):
            return _drape_point(s, t, start, width, drawn_back)

        panel = _grid(f"furn_curtain_{name}", coll, velvet, coord, 76, 44)
        panel.data.materials.append(edge)
        for face in panel.data.polygons:
            row, col = divmod(face.index, 76)
            if row in (0, 43) or col in (0, 75):
                face.material_index = 1
        thickness = panel.modifiers.new("Velvet thickness", "SOLIDIFY")
        thickness.thickness = 0.0035
        thickness.offset = 0
        thickness.material_offset_rim = 1
        C.finish(panel, asset="curtains", bake_group="shell", lod=True, smooth=55)
        for i in range(6):
            at = coord((i + 0.22) / 5.45, 0)
            ring_y = at.y
            ring_path = [Vector((rod_x + 0.019 * cos(tau * k / 24), ring_y,
                                 rod_z + 0.019 * sin(tau * k / 24))) for k in range(24)]
            hardware.append(_closed_tube("furn_curtain_ring", coll, brass, ring_path,
                                         (0, 1, 0), 0.00215, 0.00215, sides=8))
            hardware.append(C.curve_tube("furn_curtain_hook",
                                         [(rod_x, ring_y, rod_z - 0.020),
                                          ((at.x + rod_x) / 2, ring_y, 2.325),
                                          (at.x, ring_y, 2.313)], 0.002, coll, mat=brass,
                                         resolution=4, bevel_res=2))
    C.finish(C.join(hardware, "furn_curtain_rod"), asset="curtains", bake_group="shell", lod=True)


def build(ctx):
    coll = C.collection("furniture")
    _desk(coll)
    _chair(coll)
    _shelf(coll)
    _bed(coll)
    _curtains(coll)

    # Temporary inspection cameras, only created for their named render.
    inspection = {
        "cam_dbg_furn_chair": ((1.36, 0.86, 1.23), (2.43, 2.10, 0.64), 27),
        "cam_dbg_furn_chair_front": ((3.44, 2.65, 1.48), (2.44, 2.12, 0.66), 21),
        "cam_dbg_furn_bed": ((2.06, 0.61, 1.57), (0.50, 0.99, 0.57), 27),
    }
    name = ctx["args"].camera
    if name in inspection:
        loc, target, lens = inspection[name]
        camera = bpy.data.cameras.new(name)
        camera.lens = lens
        obj = bpy.data.objects.new(name, camera)
        C.collection("cameras").objects.link(obj)
        obj.location = loc
        C.look_at(obj, target)
        if name == "cam_dbg_furn_chair_front":
            lamp = bpy.data.lights.new("light_dbg_furn_chair", "AREA")
            lamp.energy = 9
            lamp.size = 0.8
            fill = bpy.data.objects.new(lamp.name, lamp)
            C.collection("cameras").objects.link(fill)
            fill.location = (3.22, 2.49, 1.17)
            C.look_at(fill, (2.45, 2.15, 0.31))
