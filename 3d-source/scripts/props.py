"""Small objects for the Crimson Room. Geometry is in metres, Blender Z-up."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

import common as C


TAU = math.tau
Z = C.DESK_Z


class Surface:
    """Connected sheets and swept profiles, with optional face materials and blade UVs."""

    def __init__(self):
        self.vertices = []
        self.faces = []
        self.indices = []
        self.uv = []

    def vertex(self, point, uv=(0, 0)):
        self.vertices.append(tuple(point))
        self.uv.append(uv)
        return len(self.vertices) - 1

    def face(self, indices, material=0):
        self.faces.append(tuple(indices))
        self.indices.append(material)

    def bridge(self, lower, upper, material=0):
        for i in range(len(lower)):
            j = (i + 1) % len(lower)
            self.face((lower[i], lower[j], upper[j], upper[i]), material)

    def object(self, name, coll, materials, blade_uv=False):
        bm = bmesh.new()
        vertices = [bm.verts.new(v) for v in self.vertices]
        layer = bm.loops.layers.uv.new("Blade") if blade_uv else None
        bm.verts.index_update()
        for ids, material in zip(self.faces, self.indices):
            face = bm.faces.new(tuple(vertices[i] for i in ids))
            face.material_index = material
            if layer:
                for loop in face.loops:
                    loop[layer].uv = self.uv[loop.vert.index]
        obj = C.mesh_object(name, bm, coll)
        C.assign_slots(obj, materials)
        return obj


def finalize(parts, name, asset, group="desk", interact=None, emissive=False, smooth=38):
    # Freshly created primitives can still have an unevaluated matrix_world.
    bpy.context.view_layer.update()
    obj = C.join(parts, name) if len(parts) > 1 else parts[0]
    obj.name = name
    bpy.context.view_layer.update()
    return C.finish(obj, asset=asset, bake_group=group, lod=True, interact=interact,
                    emissive=emissive, smooth=smooth)


def material(name, color, **options):
    return C.principled("prop_" + name, color, **options)


def grain(mat, scale, strength, distance):
    nt = mat.node_tree
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 2.5
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes.get("Principled BSDF").inputs["Normal"])


def turned(name, coll, center, profile, mat, sides=48, flutes=0):
    """Revolve an ordered exterior → lip → interior profile; radius zero makes a pole."""
    surface = Surface()
    x, y, z = center
    previous = []
    for row in profile:
        r, h = row[:2]
        amplitude = row[2] if len(row) == 3 else 0
        ring = []
        for i in range(sides if r else 1):
            angle = TAU * i / sides
            rr = r + amplitude * math.cos(flutes * angle)
            ring.append(surface.vertex((x + rr * math.cos(angle), y + rr * math.sin(angle), z + h)))
        if previous:
            if len(previous) == 1:
                for i in range(sides):
                    surface.face((previous[0], ring[(i + 1) % sides], ring[i]))
            elif len(ring) == 1:
                for i in range(sides):
                    surface.face((previous[i], previous[(i + 1) % sides], ring[0]))
            else:
                surface.bridge(previous, ring)
        previous = ring
    return surface.object(name, coll, [mat])


def sweep(surface, points, radii, sides=12, mat_index=0, cap=True):
    """Circular cross sections normal to a path, also usable with a corrugated radius."""
    pts = [Vector(p) for p in points]
    ring = []
    axis = (pts[-1] - pts[0]).normalized()
    reference = Vector((0, 1, 0)) if abs(axis.y) < .9 else Vector((1, 0, 0))
    for i, (p, radius) in enumerate(zip(pts, radii)):
        tangent = (pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]).normalized()
        a = reference.cross(tangent).normalized()
        b = tangent.cross(a)
        new = [surface.vertex(p + radius * (a * math.cos(TAU*k/sides) + b * math.sin(TAU*k/sides)))
               for k in range(sides)]
        if ring:
            surface.bridge(ring, new, mat_index)
        elif cap:
            surface.face(reversed(new), mat_index)
        ring = new
    if cap:
        surface.face(ring, mat_index)


def scatter_beads(surface, center, axes, basis=None, sides=8, rings=5):
    """Small flattened ellipsoids in a supplied tangent frame."""
    center = Vector(center)
    a, b, c = basis or (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
    bottom = surface.vertex(center - c * axes[2])
    last = []
    for j in range(1, rings):
        phi = math.pi * j / rings - math.pi/2
        row = []
        for i in range(sides):
            theta = TAU*i/sides
            row.append(surface.vertex(center + math.cos(phi) * (
                a * axes[0] * math.cos(theta) + b * axes[1] * math.sin(theta))
                + c * axes[2] * math.sin(phi)))
        if last:
            surface.bridge(last, row)
        else:
            for i in range(sides):
                surface.face((bottom, row[(i+1) % sides], row[i]))
        last = row
    top = surface.vertex(center + c * axes[2])
    for i in range(sides):
        surface.face((last[i], last[(i+1) % sides], top))


def glass(coll):
    rng = random.Random(375)
    center = Vector((2.30, 2.82, Z + .008))  # tech.COASTER_TOP
    clear = material("clear_soda_lime", "#fbffff", rough=.044, transmission=1, ior=1.5)
    grain(clear, 155, .075, .00006)
    # The wall has a rolled lip and the weighted floor rises independently of wall thickness.
    wall = turned("prop_glass_wall", coll, center, [
        (0, .0011), (.023, .0011), (.0255, 0), (.029, 0), (.0304, .0009),
        (.0312, .0038), (.0317, .012), (.0379, .1478), (.038, .1493),
        (.03785, .14995)], clear, 96)
    solid = wall.modifiers.new("Drawn wall", "SOLIDIFY")
    solid.thickness = .0110
    solid.offset = -1
    solid.use_even_offset = True
    # Pressed glass thickens towards the foot. One closed volume avoids
    # a second glass/air interface between the heel and the rest of the vessel.
    weights = wall.vertex_groups.new(name="Heel thickness")
    for v in wall.data.vertices:
        height = v.co.z-center.z
        weights.add([v.index], max(0.0, min(1.0, (.012-height)/.010)), "REPLACE")
    solid.vertex_group = weights.name
    solid.thickness_vertex_group = .00155/.0110
    C.add_bevel(wall, .00037, 3)
    finalize([wall], "prop_glass_wall", "glass")

    cola = material("cola", "#ebad70", rough=.057, transmission=.985, ior=1.333)
    nt = cola.node_tree
    absorb = nt.nodes.new("ShaderNodeVolumeAbsorption")
    absorb.inputs["Color"].default_value = C.hex_rgb("#82411e")
    absorb.inputs["Density"].default_value = 37
    nt.links.new(absorb.outputs[0], nt.nodes.get("Material Output").inputs["Volume"])
    liquid = turned("prop_glass_cola", coll, center, [
        (0, .01225), (.0287, .0122), (.0300, .013), (.03559, .1328),
        (.03545, .1332), (.0351, .1328), (.0343, .1316), (.0316, .1312),
        (.023, .1311), (0, .1311)], cola, 96)
    finalize([liquid], "prop_glass_cola", "glass")

    frost = material("fractured_ice", "#e8f5f6", rough=.15, transmission=.77, ior=1.31)
    grain(frost, 14, .22, .00027)
    air = material("trapped_air", "#e1f0ef", rough=.20, transmission=.68, ior=1.04)
    bubbles = Surface()
    cubes = []
    for i, (x, y, h, s) in enumerate([
            (-.015, .009, .130, .0238), (.0118, .013, .134, .0235),
            (-.007, -.015, .133, .0245), (.0165, -.010, .120, .020),
            (-.004, -.003, .097, .026)]):
        loc = center + Vector((x, y, h))
        cube = C.box(f"prop_ice_{i}", (s, s*.89, s*1.05), loc, coll, mat=frost,
                     rot=tuple(rng.uniform(-.5, .5) for _ in range(3)))
        for v in cube.data.vertices:
            v.co += Vector([rng.uniform(-.0016, .0016) for _ in range(3)])
        C.add_bevel(cube, .0037, 4)
        cubes.append(cube)
        for _ in range(11):
            pos = loc + Vector([rng.uniform(-.006, .006) for _ in range(3)])
            r = rng.uniform(.00035, .0010)
            scatter_beads(bubbles, pos, (r*.73, r*.8, r*1.4), sides=6, rings=4)
    finalize(cubes, "prop_glass_ice", "glass")
    finalize([bubbles.object("prop_ice_air", coll, [air])], "prop_glass_ice_air", "glass")

    fizz = Surface()
    for _ in range(19):
        angle = rng.uniform(0, TAU)
        axis_radius = rng.uniform(.021, .029)
        base_z = rng.uniform(.018, .100)
        for k in range(rng.randint(4, 11)):
            h = base_z + k*.0034
            if h > .13:
                break
            r = rng.uniform(.00024, .00080)
            theta = angle + rng.uniform(-.055, .055)
            pos = center + Vector((axis_radius*math.cos(theta), axis_radius*math.sin(theta), h))
            scatter_beads(fizz, pos, (r, r, r), sides=6, rings=3)
    finalize([fizz.object("prop_carbonation", coll, [air])], "prop_glass_carbonation", "glass")

    dew = Surface()
    water = material("cold_condensation", "#f2fbff", rough=.068, transmission=1, ior=1.333)
    for _ in range(135):
        theta = rng.uniform(0, TAU)
        h = rng.triangular(.011, .140, .089)
        rad = .0317 + (h-.012)*.0457
        outward = Vector((math.cos(theta), math.sin(theta), 0))
        across = Vector((-outward.y, outward.x, 0))
        r = rng.uniform(.00035, .00118)
        loc = center + outward*(rad-.00012) + Vector((0, 0, h))
        scatter_beads(dew, loc, (r*.70, r*rng.uniform(.88, 1.65), r*.55),
                      (across, Vector((0, 0, 1)), outward), sides=7, rings=4)
    finalize([dew.object("prop_dew", coll, [water])], "prop_glass_condensation", "glass")

    plastic = material("straw_ivory", "#f7f4e9", rough=.32, subsurface=.04)
    straw = Surface()
    start = Vector((.017, -.006, .014))
    bend = Vector((-.025, -.003, .166))
    # A short flexible elbow with ten compression folds leads into the open sipping end.
    points = [start, bend]
    radii = [.00235, .00235]
    for i in range(1, 41):
        t = i/40
        points.append(bend + Vector((-.012*t*t-.005*t, .001*t, .019*t-.006*t*t)))
        radii.append(.00235 + .00042 * math.sin(math.pi*i/4)**2)
    end = points[-1] + Vector((-.041, .002, .016))
    points.append(end)
    radii.append(.00235)
    sweep(straw, [center + p for p in points], radii, sides=20, cap=False)
    obj = straw.object("prop_straw", coll, [plastic])
    mod = obj.modifiers.new("Paper thin tube", "SOLIDIFY")
    mod.thickness = .00032
    finalize([obj], "prop_glass_straw", "glass")


def pen_geometry(surface, base, direction, length, radius, body, accent):
    axis = Vector(direction).normalized()
    origin = Vector(base)
    for lo, hi, r1, r2, slot in [
        (0, .055, .10, .64, 1), (.055, .135, .64, 1, 1), (.135, .75, 1, 1, body),
        (.75, .77, 1.04, 1.04, 1), (.77, .94, 1, .96, body), (.94, 1, .73, .73, accent)]:
        sweep(surface, [origin + axis*length*lo, origin + axis*length*hi],
              [radius*r1, radius*r2], sides=16, mat_index=slot)
    side = axis.cross(Vector((1, 0, 0))).normalized()
    if side.z < 0:
        side.negate()
    clip = [origin + axis*length*h + side*radius*w for h, w in
            [(.92, .88), (.91, 1.16), (.87, 1.4), (.74, 1.36), (.72, 1.13)]]
    sweep(surface, clip, [radius*.16]*len(clip), sides=8, mat_index=1)


def notebook(coll, inks):
    center = Vector((3.05, 2.86, Z+.003))
    yaw = math.radians(-10)
    def at(x, y, z):
        return center + Vector((x*math.cos(yaw)-y*math.sin(yaw),
                                x*math.sin(yaw)+y*math.cos(yaw), z))

    leather = material("book_cloth", "#242022", rough=.56, sheen=.22)
    grain(leather, 215, .23, .00018)
    paper = material("book_edges", "#ddcdb0", rough=.84)
    signatures = material("signature_seams", "#a79a80", rough=.82)
    red = material("blind_stamp_crimson", "#b53b40", rough=.34, metal=.32)
    elastic = material("woven_elastic", "#393032", rough=.86, sheen=.3)
    parts = []
    def block(label, size, pos, mat, bevel):
        parts.append(C.box("prop_book_"+label, size, at(*pos), coll, mat=mat,
                           bevel=bevel, segments=3, rot=(0, 0, yaw)))
    block("back", (.148, .210, .003), (0, 0, .0015), leather, .0013)
    block("pages", (.1435, .205, .012), (.0005, 0, .009), paper, .0012)
    for i in range(4):
        block("gather_"+str(i), (.1436, .20515, .00020), (.0005, 0, .005+i*.00255),
              signatures, .00008)
    block("front", (.148, .210, .0035), (0, 0, .01675), leather, .00165)
    block("spine", (.006, .210, .018), (-.0716, 0, .0092), leather, .0026)
    block("elastic", (.0068, .2103, .00096), (.054, 0, .01868), elastic, .00035)
    for side in (-1, 1):
        block("band_end"+str(side), (.0068, .0009, .0182), (.054, side*.1051, .00925), elastic, .0003)
    mark = C.monogram("prop_notebook_stamp", .035, at(-.006, .008, .01882), coll, depth=.00042,
                      facade_mat=red, lintel_mat=red, rot=(0, 0, yaw))
    # monogram() joins onto the first pillar. Restore the mark's design-space origin.
    mark.location += at(-19*.035/52, -5*.035/52, 0) - center
    parts += [mark, C.text_mesh("prop_notebook_imprint", "THE CRIMSON ARCHITECT",
                                at(-.004, -.023, .01855), coll, size=.0067, extrude=.00010,
                                mat=red, rot=(0, 0, yaw))]
    cover = finalize(parts, "prop_notebook", "notebook", interact="notebook")
    pen = Surface()
    pen_geometry(pen, at(-.049, -.063, .0230), (1, .17, 0), .122, .0039, 0, 3)
    pen_obj = finalize([pen.object("prop_book_pen", coll, inks)], "prop_notebook_pen", "notebook",
                       interact="notebook")
    # The left edge crosses the mat. Tip the book until its far corner rests on the laminate.
    pivot = Matrix.Translation((3.0, 2.86, Z+.003))
    rest = pivot @ Matrix.Rotation(math.atan(.003/.1409), 4, "Y") @ pivot.inverted()
    for obj in (cover, pen_obj):
        obj.data.transform(rest)


def resume(coll):
    stock = material("resume_stock", "#e5dfd0", rough=.83)
    gray = material("resume_graphite", "#787676", rough=.88)
    black = material("resume_headings", "#49484c", rough=.85)
    red = material("resume_ink", "#9d3540", rough=.82)
    grain(stock, 175, .13, .00012)
    x, y, yaw = 2.05, 2.85, math.radians(3)
    def xyz(u, v, lift=0):
        wx = x + u*math.cos(yaw)-v*math.sin(yaw)
        wy = y + u*math.sin(yaw)+v*math.cos(yaw)
        # Sheet rides onto the desk mat at its right edge and lifts at two corners.
        on_mat = max(0, min(1, (wx-2.094)/.009)) * max(0, min(1, (wy-2.792)/.010))
        curl = .006 * max(0, (-u/.105 + v/.1485 - 1.08)/.92)**2
        curl += .003 * max(0, (u/.105-v/.1485-1.2)/.8)**2
        return (wx, wy, Z+.00031+.003*on_mat+curl+lift)
    sheet = Surface()
    rows = []
    for j in range(25):
        rows.append([sheet.vertex(xyz(.210*(i/26-.5), .297*(j/24-.5))) for i in range(27)])
    for a, b in zip(rows, rows[1:]):
        for i in range(26):
            sheet.face((a[i], a[i+1], b[i+1], b[i]))
    obj = sheet.object("prop_resume_stock", coll, [stock])
    mod = obj.modifiers.new("Paper edge", "SOLIDIFY")
    mod.thickness = .00016
    # Subdivide ink bars to follow the drape over the edge of the mat.
    printwork = Surface()
    def rule(u, v, width, height, slot):
        xs = [u+width*i/16 for i in range(17)]
        lo = [printwork.vertex(xyz(q, v, .00027)) for q in xs]
        hi = [printwork.vertex(xyz(q, v+height, .00027)) for q in xs]
        for i in range(16):
            printwork.face((lo[i], lo[i+1], hi[i+1], hi[i]), slot)
    rng = random.Random(38)
    rule(-.052, .114, .095, .0048, 1)
    rule(-.052, .106, .056, .0018, 0)
    rule(-.085, .092, .170, .0009, 2)
    for u, width in [(-.084, .100), (.029, .054)]:
        for y0, count in [(.076, 9), (-.007, 7), (-.073, 7)]:
            rule(u, y0, width*.53, .0029, 1)
            for n in range(count):
                rule(u, y0-.009-n*.0057, width*rng.uniform(.62, .99), .0013, 0)
    # The printed mark shares the exact deformed sheet surface.
    for a, b, w, h in [C.MONO_LINTEL, *C.MONO_FACADE]:
        rule(-.087 + a*.00039, .124-(b+h)*.00039, w*.00039, h*.00039, 2)
    ink = printwork.object("prop_resume_print", coll, [gray, black, red])
    finalize([obj, ink], "prop_resume", "resume", interact="resume", smooth=None)


def pen_cup(coll, inks):
    cx, cy = 3.45, 3.25
    steel = material("mesh_lacquer", "#34363b", rough=.32, metal=.73)
    parts = [turned("prop_mesh_base", coll, (cx, cy, Z), [
        (0, 0), (.031, 0), (.034, .001), (.0347, .004), (.0346, .009),
        (.0335, .0096), (.032, .008), (0, .006)], steel)]
    parts.append(turned("prop_mesh_rim", coll, (cx, cy, Z), [
        (.0376, .088), (.039, .0886), (.0393, .0914), (.0388, .0925),
        (.0373, .0926), (.0367, .0915), (.0369, .089), (.0376, .088)], steel, 64))
    wire = Surface()
    for direction in (-1, 1):
        for k in range(28):
            points = []
            for j in range(13):
                t = j/12
                a = TAU*k/28 + direction*t*1.82
                r = .0337 + .0043*t + direction*.00021
                points.append((cx+r*math.cos(a), cy+r*math.sin(a), Z+.007+.083*t))
            sweep(wire, points, [.00054]*len(points), sides=5)
    parts.append(wire.object("prop_mesh_weave", coll, [steel]))
    finalize(parts, "prop_pen_cup", "pen_cup")
    bundle = Surface()
    for i, (dx, dy, length, r) in enumerate([
            (-.18, .15, .153, .004), (.08, .19, .139, .0053), (.20, -.10, .143, .0037),
            (-.12, -.21, .130, .0058), (.025, -.025, .160, .0038)]):
        pen_geometry(bundle, (cx+dx*.055, cy+dy*.055, Z+.007), (dx, dy, 1),
                     length, r, [0, 2, 0, 5, 2][i], [3, 4, 1, 0, 5][i])
    finalize([bundle.object("prop_pens", coll, inks)], "prop_pen_cup_pens", "pen_cup")

def leaf_material(name, palette):
    mat = material(name, palette[1], rough=.37, coat=.20, coat_rough=.24,
                   subsurface=.065, sheen=.12)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Subsurface Scale"].default_value = .0009
    # Blade UVs run from -1 to +1 across the midrib, 0 to 1 from petiole to tip.
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "Blade"
    separate = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs[0], separate.inputs[0])

    def math_node(op, a, b=None):
        node = nt.nodes.new("ShaderNodeMath")
        node.operation = op
        for i, arg in enumerate([a, b]):
            if isinstance(arg, bpy.types.NodeSocket):
                nt.links.new(arg, node.inputs[i])
            elif arg is not None:
                node.inputs[i].default_value = arg
        return node.outputs[0]

    across = math_node("ABSOLUTE", separate.outputs["X"])
    diagonal = math_node("SUBTRACT", separate.outputs["Y"], math_node("MULTIPLY", across, .115))
    coords = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(math_node("MULTIPLY", separate.outputs["X"], 1.6), coords.inputs["X"])
    nt.links.new(math_node("MULTIPLY", diagonal, 7.2), coords.inputs["Y"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3
    noise.inputs["Detail"].default_value = 3.4
    noise.inputs["Distortion"].default_value = .38
    nt.links.new(coords.outputs[0], noise.inputs[0])
    value = math_node("SUBTRACT", noise.outputs["Fac"], math_node("MULTIPLY", across, .105))
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    stops = ramp.color_ramp.elements
    stops[0].position = .20
    stops[0].color = C.hex_rgb(palette[0])
    stops[1].position = .75
    stops[1].color = C.hex_rgb(palette[3])
    for threshold, color in [(.43, palette[1]), (.55, palette[2])]:
        stops.new(threshold).color = C.hex_rgb(color)
    nt.links.new(value, ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .14
    bump.inputs["Distance"].default_value = .00020
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


def blade(surface, base, angle, length, width, rise, arch, twist, slot, fleshy=False):
    # Each duplicate of the grid uses the same blade topology and its own local frame.
    along = Vector((math.cos(angle), math.sin(angle), 0))
    cross = Vector((-along.y, along.x, 0))
    up = Vector((0, 0, 1))
    rows = []
    bottom = []
    count = 8 if fleshy else 12
    across = [-1, -.70, -.33, -.047, 0, .047, .33, .70, 1]
    if fleshy:
        across = [-1, -.50, 0, .50, 1]
    for j in range(count+1):
        t = j/count
        fullness = max(.003, math.sin(math.pi*t)**.81 * (.81+.32*t))
        center = base + along*length*t + cross*(length*.065*math.sin(t*math.pi)*twist)
        center += up * (t*rise + arch*math.sin(t*math.pi))
        row, under = [], []
        for u in across:
            w = width*fullness*u
            cup = width*fullness*(.22*abs(u)**1.65 + .075*(1-min(1, abs(u)*16)))
            roll = w * (.16 + twist*(t-.2)) + width*.045*abs(u)**3*math.sin(t*11 + u*2)*fullness
            p = center + cross*w + up*(cup+roll)
            row.append(surface.vertex(p, (u, t)))
            if fleshy:
                thickness = width*fullness*(.025+.72*(1-u*u))
                under.append(surface.vertex(p-up*thickness, (u, t)))
        rows.append(row)
        bottom.append(under)
    for j in range(count):
        for k in range(len(across)-1):
            ids = (rows[j][k], rows[j+1][k], rows[j+1][k+1], rows[j][k+1])
            # The narrow raised centre strip catches the window light along the midrib.
            surface.face(ids, 2 if not fleshy and k in (3, 4) and j < 11 else slot)
            if fleshy:
                surface.face((bottom[j][k+1], bottom[j+1][k+1],
                              bottom[j+1][k], bottom[j][k]), slot)
        if fleshy:
            surface.face((rows[j][0], bottom[j][0], bottom[j+1][0], rows[j+1][0]), slot)
            surface.face((rows[j+1][-1], bottom[j+1][-1], bottom[j][-1], rows[j][-1]), slot)
    if fleshy:
        for row, under, reverse in [(rows[0], bottom[0], False), (rows[-1], bottom[-1], True)]:
            for i in range(len(row)-1):
                face = (row[i], row[i+1], under[i+1], under[i])
                surface.face(reversed(face) if reverse else face, slot)


def planter(coll, name, center, radius, height, ceramic, soil, grit, group, ribbing):
    rng = random.Random(691)
    r, h = radius, height
    profile = [(0, .001), (.66*r, .001), (.68*r, 0), (.74*r, 0), (.76*r, h*.035),
               (.77*r, h*.08), (.79*r, h*.09, ribbing*.4), (.96*r, h*.87, ribbing),
               (.982*r, h*.94, ribbing*.4), (r, h*.96), (r, h*.985), (.982*r, h),
               (.945*r, h), (.923*r, h*.985), (.916*r, h*.945), (.87*r, h*.79),
               (.74*r, h*.22), (0, h*.22)]
    pot = turned("prop_ceramic", coll, center, profile, ceramic, 96, 24)
    ground = turned("prop_soil", coll, center, [(0, h*.855), (.87*r, h*.855),
                    (.897*r, h*.885), (.75*r, h*.895), (0, h*.905)], soil, 48)
    grit_mesh = Surface()
    for _ in range(44):
        a = rng.uniform(0, TAU)
        rad = math.sqrt(rng.random())*.87*r
        pos = center+Vector((rad*math.cos(a), rad*math.sin(a), h*(.905-.019*rad/r)))
        size = rng.uniform(.012, .037)*r
        scatter_beads(grit_mesh, pos, (size, size*.74, size*.57), sides=5, rings=3)
    finalize([pot, ground, grit_mesh.object("prop_grit", coll, [grit])],
             "prop_"+name+"_planter", "plant", group)


def plants(coll):
    ceramic = material("bone_porcelain", "#e4e1d2", rough=.27, coat=.32, coat_rough=.21)
    stone = material("wheat_stoneware", "#a88a72", rough=.59, sheen=.1)
    terracotta = material("oxide_terracotta", "#b47757", rough=.71)
    soil = material("potting_mix", "#32281d", rough=.94)
    grit = material("mineral_grit", "#ad9b75", rough=.88)
    grain(soil, 75, .36, .0018)
    grain(stone, 95, .21, .00048)
    stem_mat = material("green_petiole", "#728151", rough=.49)
    veins = material("leaf_midrib", "#829653", rough=.45, subsurface=.04)
    stems_wood = material("fig_branch", "#685844", rough=.77)
    emerald = leaf_material("silver_evergreen", ["#245336", "#43754b", "#80a26f", "#aec395"])
    forest = leaf_material("deep_evergreen", ["#214a30", "#396a41", "#658858", "#94ae7f"])
    fig = leaf_material("fig_green", ["#223e2c", "#315a3a", "#456b43", "#608351"])
    fig_young = leaf_material("fig_young", ["#37452b", "#576f43", "#74824c", "#9b9757"])
    sage = material("echeveria_farina", "#83aaa0", rough=.64, subsurface=.085)
    mauve = material("echeveria_blush", "#a9adaa", rough=.60, subsurface=.08)

    center = Vector((3.50, 3.12, Z))
    planter(coll, "desk", center, .045, .090, ceramic, soil, grit, "desk", .00072)
    foliage, stems = Surface(), Surface()
    rng = random.Random(809)
    base = center + Vector((0, 0, .078))
    for i in range(16):
        angle = i * 2.39996 + rng.uniform(-.19, .19)
        direction = Vector((math.cos(angle), math.sin(angle), 0))
        tier = i//6
        h = rng.uniform(.054, .086) + .035*tier
        reach = rng.uniform(.018, .043) * (1-.19*tier)
        # Plants near the wall grow asymmetrically toward the open desk.
        wall_factor = .65 if direction.x > .3 else 1
        cyl_base = base+direction*.010
        joint = base+direction*reach*wall_factor+Vector((0, 0, h))
        sweep(stems, [cyl_base, cyl_base+direction*.003+Vector((0, 0, h*.44)), joint],
              [.0018, .00155, .00112], sides=8)
        blade(foliage, joint, angle, rng.uniform(.071, .100)*wall_factor*(1-.12*tier),
              rng.uniform(.017, .026), -.034+.031*tier+rng.uniform(-.006, .015),
              rng.uniform(.014, .030), rng.uniform(-.60, .60), i%2)
    finalize([stems.object("prop_petiole", coll, [stem_mat]),
              foliage.object("prop_blades", coll, [emerald, forest, veins], True)],
             "prop_desk_evergreen", "plant")

    # Beyond the head of the bed; the possible nightstand ends at y=2.50.
    center = Vector((.45, 2.83, 0))
    planter(coll, "floor", center, .116, .208, stone, soil, grit, "furniture", .0015)
    foliage, stems = Surface(), Surface()
    for n, (bx, by, height, heading) in enumerate([
            (-.036, .012, .64, 2.4), (.022, .020, .52, .83), (.018, -.033, .40, -1.18)]):
        root = center + Vector((bx, by, .182))
        def branch(t):
            return root + Vector((.048*math.cos(heading)*t**1.5+.012*math.sin(5*t)*t,
                                  .055*math.sin(heading)*t**1.4, height*t))
        sweep(stems, [branch(j/12) for j in range(13)],
              [.007*(1-j/14)+.0004 for j in range(13)], sides=10)
        for k in range(9):
            t = .30+.084*k
            angle = heading + k*2.39996 + rng.uniform(-.18, .18)
            start = branch(t)
            spread = Vector((math.cos(angle), math.sin(angle), 0))
            joint = start + .037*spread + Vector((0, 0, .031))
            sweep(stems, [start, joint], [.0029, .0019], sides=7, mat_index=1)
            length = rng.uniform(.105, .157)*(1-.30*(k/8)**4)
            blade(foliage, joint, angle, length, length*rng.uniform(.245, .296),
                  rng.uniform(-.054, .006)+.043*(k/8)**3, .029, rng.uniform(-.78, .78),
                  1 if k == 8 else 0)
    finalize([stems.object("prop_fig_stems", coll, [stems_wood, stem_mat]),
              foliage.object("prop_fig_leaves", coll, [fig, fig_young, veins], True)],
             "prop_floor_fig", "plant", "furniture")

    center = Vector((.13, 1.70, .95))
    planter(coll, "sill", center, .045, .061, terracotta, soil, grit, "furniture", .00035)
    rosette = Surface()
    for i in range(27):
        t = i/26
        angle = i*2.39996
        root = center+Vector((.004*math.cos(angle), .004*math.sin(angle), .058+.026*t))
        blade(rosette, root, angle, .047*(1-.82*t), .013*(1-.64*t),
              .010+.023*t, .005, .08, int(i%7 == 0), fleshy=True)
    finalize([rosette.object("prop_rosette", coll, [sage, mauve])], "prop_sill_succulent", "plant",
             "furniture")


def packets(coll):
    silver = material("foil_inner", "#c2c0b9", metal=.89, rough=.31)
    melon = material("wrapper_paprika", "#ce6337", metal=.51, rough=.34)
    wine = material("wrapper_aubergine", "#72394e", metal=.51, rough=.34)
    copper = material("wrapper_copper", "#e0a76c", metal=.64, rough=.33)
    for n, (x, y, yaw, base_mat) in enumerate([
            (2.145, 2.965, -.46, melon), (2.159, 2.904, .27, wine)]):
        rng = random.Random(486+n)
        mesh = Surface()
        # Fold a continuous foil pillow between crimped end seals; the ends retain their serration.
        rows = []
        for i in range(23):
            u = i/22
            seal = i <= 2 or i >= 20
            fullness = max(0, math.sin(math.pi*min(1, max(0, (u-.09)/.82))))**.6
            ring = []
            for j in range(20):
                a = TAU*j/20
                f = math.cos(a)
                dy = (.024 if n == 0 else .019)*f*(1+.08*math.sin(9*u+f*2))
                dx = (u-.5)*(.093 if n == 0 else .072)
                dx += .004*math.sin(4*f+7*u) + (0 if i not in (0,22) else .0008*(j%2))
                dz = .002 + (.0016+.008*fullness)*(1+math.sin(a))
                dz += fullness*(.002*math.sin(5*a+14*u) + .0014*math.sin(24*u-3*a)
                                + rng.uniform(-.0018, .0018))
                if seal:
                    dz = .0028+.0017*f + .0007*(j%2) + .0003*math.sin(a)
                ring.append(mesh.vertex((x+dx*math.cos(yaw)-dy*math.sin(yaw),
                                         y+dx*math.sin(yaw)+dy*math.cos(yaw),
                                         Z+.003+max(.0001, dz))))
            if rows:
                for j in range(20):
                    k = (j+1)%20
                    idx = 1 if seal or j in (14,15) else 2 if 6 <= i-j*.35 <= 7.1 else 0
                    mesh.face((rows[-1][j], rows[-1][k], ring[k], ring[j]), idx)
            rows.append(ring)
        mesh.face(reversed(rows[0]), 1)
        mesh.face(rows[-1], 1)
        finalize([mesh.object("prop_packet", coll, [base_mat, silver, copper])],
                 ["prop_snack_paprika", "prop_snack_aubergine"][n], "snack", smooth=None)


def lamp(coll):
    center = (.14, 1.05, .95)
    brass = material("lamp_burnished_brass", "#896f4d", metal=.79, rough=.34)
    dark = material("lamp_ebonite", "#2f2927", rough=.38)
    parts = [turned("prop_lamp_foot", coll, center, [
        (0, 0), (.044, 0), (.048, .002), (.048, .007), (.047, .009),
        (.044, .010), (.042, .011), (.042, .025), (.040, .027), (0, .027)], dark)]
    parts.append(turned("prop_lamp_socket", coll, center, [
        (.043, .018), (.0438, .019), (.0438, .024), (.043, .025),
        (.040, .026), (.033, .029), (.032, .032)], brass))
    finalize(parts, "prop_sill_lamp_base", "sill_lamp", "furniture")
    opal = material("warm_opaline", "#ffdda7", rough=.44, coat=.16, transmission=.22,
                    subsurface=.095, emission="#ffd5a1", emission_strength=1.65)
    grain(opal, 110, .12, .00013)
    shade = turned("prop_sill_lamp_shade", coll, center, [
        (.030, .027), (.036, .028), (.041, .032), (.045, .040), (.046, .048, .0003),
        (.046, .127, .00065), (.045, .135, .00045), (.042, .140), (.036, .144),
        (.026, .146), (0, .1468)], opal, 128, 32)
    mod = shade.modifiers.new("Blown opal wall", "SOLIDIFY")
    mod.thickness = .0016
    # Let the existing practical light illuminate the sill through its shade.
    shade.visible_shadow = False
    finalize([shade], "prop_sill_lamp_shade", "sill_lamp", "furniture", emissive=True)


def build(ctx):
    coll = C.collection("props")
    inks = [material("pen_resin", "#292b30", rough=.31, coat=.25),
            material("pen_nickel", "#c4bfb0", rough=.24, metal=.86),
            material("pen_navy", "#293847", rough=.33),
            material("pen_oxblood", "#874445", rough=.32),
            material("pen_sand", "#d0baa0", rough=.40),
            material("pen_pewter", "#666567", rough=.37, metal=.44)]
    glass(coll)
    notebook(coll, inks)
    resume(coll)
    pen_cup(coll, inks)
    plants(coll)
    packets(coll)
    lamp(coll)
    # Temporary production review cameras.
    for kind, loc, target, lens in [
        ("glass", (2.127, 2.395, 1.08), (2.285, 2.82, .882), 48),
        ("notebook", (3.01, 2.648, 1.10), (3.05, 2.86, .792), 44),
        ("plant", (3.24, 2.64, 1.165), (3.48, 3.12, .914), 50)]:
        if getattr(ctx.get("args"), "camera", None) != "cam_dbg_props_"+kind:
            continue
        cd = bpy.data.cameras.new("cam_dbg_props_"+kind)
        cd.lens = lens
        cd.clip_start = .008
        camera = bpy.data.objects.new(cd.name, cd)
        coll.objects.link(camera)
        camera.location = loc
        C.look_at(camera, target)



