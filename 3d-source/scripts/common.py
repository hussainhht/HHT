"""Shared helpers for every Crimson Room Blender module (Blender 4.2 LTS, bpy).

Conventions: metres, Z-up, real-world scale. Every mesh goes through `finish()` which applies
transforms, sets smooth shading and writes the custom properties that the exporter turns into
glTF `extras` (asset, bake_group, lod, interact, emissive). See docs/3d-room/art-direction.md.
"""
from __future__ import annotations

import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOM_W, ROOM_D, ROOM_H = 3.6, 3.4, 2.7
DESK_Z = 0.775  # desktop surface height (top of 0.025 board at 0.75)
WALL_T = 0.1

# ---------------------------------------------------------------- collections

def collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(coll)
    return coll


def link(obj: bpy.types.Object, coll: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj

# ---------------------------------------------------------------- tagging

def tag(obj, *, asset: str | None = None, bake_group: str | None = None, lod: bool | None = None,
        interact: str | None = None, emissive: bool | None = None):
    if asset is not None:
        obj["asset"] = asset
    if bake_group is not None:
        obj["bake_group"] = bake_group
    if lod is not None:
        obj["lod"] = bool(lod)
    if interact is not None:
        obj["interact"] = interact
    if emissive is not None:
        obj["emissive"] = bool(emissive)
    return obj

# ---------------------------------------------------------------- mesh creation

def mesh_object(name: str, bm: bmesh.types.BMesh, coll: bpy.types.Collection) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    coll.objects.link(obj)
    return obj


def box(name: str, size, loc, coll, *, mat=None, bevel: float = 0.0, segments: int = 2,
        rot=(0, 0, 0), origin: str = "center") -> bpy.types.Object:
    """Axis-aligned box. size=(x,y,z) metres. origin='center' or 'bottom' (loc is base centre)."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((sx, sy, sz)), verts=bm.verts)
    if origin == "bottom":
        bmesh.ops.translate(bm, vec=Vector((0, 0, sz / 2)), verts=bm.verts)
    obj = mesh_object(name, bm, coll)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    if mat:
        assign(obj, mat)
    if bevel > 0:
        add_bevel(obj, bevel, segments)
    return obj


def cylinder(name: str, radius: float, depth: float, loc, coll, *, mat=None, verts: int = 32,
             rot=(0, 0, 0), origin: str = "center", cap: bool = True, bevel: float = 0.0,
             radius_top: float | None = None) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=verts,
                          radius1=radius, radius2=radius if radius_top is None else radius_top,
                          depth=depth)
    if origin == "bottom":
        bmesh.ops.translate(bm, vec=Vector((0, 0, depth / 2)), verts=bm.verts)
    obj = mesh_object(name, bm, coll)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    if mat:
        assign(obj, mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    return obj


def sphere(name: str, radius: float, loc, coll, *, mat=None, segments: int = 16, rings: int = 8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    obj = mesh_object(name, bm, coll)
    obj.location = Vector(loc)
    if mat:
        assign(obj, mat)
    return obj


def plane(name: str, size, loc, coll, *, mat=None, rot=(0, 0, 0)) -> bpy.types.Object:
    """XY plane of size (x, y), UVs 0..1."""
    sx, sy = size
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")  # create_grid only fills UVs when a layer exists
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5, calc_uvs=True)
    bmesh.ops.scale(bm, vec=Vector((sx, sy, 1)), verts=bm.verts)
    obj = mesh_object(name, bm, coll)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    if mat:
        assign(obj, mat)
    return obj


def curve_tube(name: str, points, radius: float, coll, *, mat=None, resolution: int = 12,
               bevel_res: int = 4, to_mesh: bool = True) -> bpy.types.Object:
    """Smooth tube along points (bezier, auto handles). Converted to mesh by default."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.resolution_u = resolution
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = Vector(p)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, cu)
    coll.objects.link(obj)
    if mat:
        assign(obj, mat)
    if to_mesh:
        obj = convert_to_mesh(obj)
    return obj


def text_mesh(name: str, body: str, loc, coll, *, size: float = 0.05, extrude: float = 0.0,
              mat=None, rot=(math.pi / 2, 0, 0), align_x: str = "CENTER", font_path: str | None = None,
              bevel: float = 0.0) -> bpy.types.Object:
    """Text converted to mesh. Default rotation stands it up facing -Y (readable from the room)."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.align_x = align_x
    cu.align_y = "CENTER"
    if font_path:
        try:
            cu.font = bpy.data.fonts.load(font_path, check_existing=True)
        except RuntimeError:
            pass
    obj = bpy.data.objects.new(name, cu)
    coll.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    if mat:
        assign(obj, mat)
    return convert_to_mesh(obj)


def convert_to_mesh(obj: bpy.types.Object) -> bpy.types.Object:
    deps = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(deps)
    me = bpy.data.meshes.new_from_object(ev)
    new = bpy.data.objects.new(obj.name, me)
    for c in obj.users_collection:
        c.objects.link(new)
    new.matrix_world = obj.matrix_world.copy()
    for k in obj.keys():
        new[k] = obj[k]
    old_name = obj.name
    data = obj.data
    bpy.data.objects.remove(obj)
    if data and data.users == 0:
        if isinstance(data, bpy.types.Curve):
            bpy.data.curves.remove(data)
    new.name = old_name
    return new

# ---------------------------------------------------------------- modifiers / finishing

def add_bevel(obj, width: float, segments: int = 2, angle_deg: float = 35.0):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle_deg)
    mod.harden_normals = False
    return mod


def apply_modifiers(obj):
    if obj.type != "MESH" or not obj.modifiers:
        return obj
    deps = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(deps)
    me = bpy.data.meshes.new_from_object(ev)
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return obj


def apply_transform(obj):
    if obj.type != "MESH":
        return obj
    # matrix_world is stale until the depsgraph updates; build it from the object's own channels
    if obj.parent is None:
        mw = Matrix.LocRotScale(obj.location, obj.rotation_euler.to_quaternion(), obj.scale)
    else:
        bpy.context.view_layer.update()
        mw = obj.matrix_world.copy()
    obj.data.transform(mw)
    obj.location = (0, 0, 0)
    obj.rotation_euler = (0, 0, 0)
    obj.scale = (1, 1, 1)
    obj.matrix_world = Matrix.Identity(4)
    return obj


def shade_smooth(obj, auto_angle_deg: float = 30.0):
    if obj.type != "MESH":
        return obj
    me = obj.data
    me.shade_smooth()
    # Blender 4.1+: sharp edges by angle instead of auto smooth
    if hasattr(me, "set_sharp_from_angle"):
        me.set_sharp_from_angle(angle=math.radians(auto_angle_deg))
    return obj


def ensure_uv(obj, method: str = "smart", island_margin: float = 0.02):
    """Give every mesh a UV map (needed for baking/textures). Smart project on a temp selection."""
    if obj.type != "MESH" or obj.data.uv_layers:
        return obj
    obj.data.uv_layers.new(name="UVMap")
    with bpy.context.temp_override(active_object=obj, selected_objects=[obj], object=obj):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        if method == "cube":
            bpy.ops.uv.cube_project(cube_size=1.0)
        else:
            bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=island_margin)
        bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def finish(obj, *, asset: str, bake_group: str, lod: bool = True, interact: str | None = None,
           emissive: bool = False, smooth: float | None = 30.0, apply_mods: bool = True):
    """Apply modifiers + transform, set shading and tags. Returns obj."""
    if apply_mods:
        apply_modifiers(obj)
    apply_transform(obj)
    if smooth is not None:
        shade_smooth(obj, smooth)
    tag(obj, asset=asset, bake_group=bake_group, lod=lod, interact=interact, emissive=emissive)
    return obj


def parent_keep(child, parent):
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


def join(objs, name: str | None = None):
    """Join mesh objects into the first one (keeps its tags)."""
    objs = [o for o in objs if o and o.type == "MESH"]
    if not objs:
        return None
    for o in objs:
        apply_modifiers(o)
    base = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=base, selected_editable_objects=objs,
                                       selected_objects=objs):
            bpy.ops.object.join()
    if name:
        base.name = name
        base.data.name = name
    return base

# ---------------------------------------------------------------- materials

def assign(obj, mat):
    if obj.data is None:
        return obj
    if hasattr(obj.data, "materials"):
        if len(obj.data.materials) == 0:
            obj.data.materials.append(mat)
        else:
            obj.data.materials[0] = mat
    return obj


def assign_slots(obj, mats):
    obj.data.materials.clear()
    for m in mats:
        obj.data.materials.append(m)
    return obj


def hex_rgb(h: str, alpha: float = 1.0):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def principled(name: str, color="#808080", *, rough: float = 0.5, metal: float = 0.0,
               spec: float = 0.5, coat: float = 0.0, coat_rough: float = 0.05,
               transmission: float = 0.0, ior: float = 1.45, alpha: float = 1.0,
               emission: str | None = None, emission_strength: float = 0.0,
               sheen: float = 0.0, subsurface: float = 0.0) -> bpy.types.Material:
    """Create-or-get a Principled BSDF material. Colours are sRGB hex strings."""
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgb(color) if isinstance(color, str) else color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Specular IOR Level"].default_value = spec
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = coat_rough
    bsdf.inputs["Transmission Weight"].default_value = transmission
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Alpha"].default_value = alpha
    bsdf.inputs["Sheen Weight"].default_value = sheen
    bsdf.inputs["Subsurface Weight"].default_value = subsurface
    if emission:
        bsdf.inputs["Emission Color"].default_value = hex_rgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0 or transmission > 0:
        mat.blend_method = "BLEND" if alpha < 1.0 else "HASHED"
    mat.diffuse_color = hex_rgb(color) if isinstance(color, str) else color
    return mat


def emission_mat(name: str, color: str, strength: float = 5.0) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_rgb(color)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs[0])
    mat.diffuse_color = hex_rgb(color)
    mat["emissive"] = True
    return mat


def image_mat(name: str, image_path: str, *, rough: float = 0.5, emission_strength: float = 0.0,
              metal: float = 0.0) -> bpy.types.Material:
    """Principled material driven by an image texture (posters, screens, labels)."""
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(image_path, check_existing=True)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emission_strength > 0:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def stats(objs=None):
    objs = objs or [o for o in bpy.context.scene.objects if o.type == "MESH"]
    deps = bpy.context.evaluated_depsgraph_get()
    tris = 0
    for o in objs:
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        ev.to_mesh_clear()
    return {"objects": len(objs), "triangles": tris}

# ---------------------------------------------------------------- HHT monogram (from src/components/Monogram.astro)
# 64x64 SVG units, y down. lintel = crimson bar; facade = pillars + floor slabs.
MONO_LINTEL = (4, 6, 56, 6)
MONO_FACADE = [(9, 16, 8, 42), (28, 12, 8, 46), (47, 16, 8, 42), (17, 30, 11, 5), (36, 41, 11, 5)]


def monogram(name: str, height: float, loc, coll, *, depth: float = 0.004, facade_mat=None,
             lintel_mat=None, rot=(math.pi / 2, 0, 0)):
    """Build the HHT monogram as extruded boxes in a local XY plane (z = extrusion), centred,
    then rotate (default: stands upright facing -Y). Returns one joined mesh object with two
    material slots (0 facade, 1 lintel)."""
    s = height / 52.0  # visual height of the mark is y 6..58
    parts = []
    def rect(tag, x, y, w, h):
        cx = (x + w / 2 - 32) * s
        cy = -(y + h / 2 - 32) * s
        o = box(f"{name}_{tag}", (w * s, h * s, depth), (cx, cy, depth / 2), coll)
        return o
    lint = rect("lintel", *MONO_LINTEL)
    if lintel_mat:
        assign(lint, lintel_mat)
    for i, r in enumerate(MONO_FACADE):
        o = rect(f"f{i}", *r)
        parts.append(o)
    objs = parts + [lint]
    if facade_mat and lintel_mat:
        for o in parts:
            assign_slots(o, [facade_mat, lintel_mat])
        assign_slots(lint, [facade_mat, lintel_mat])
        for p in lint.data.polygons:
            p.material_index = 1
    elif facade_mat:
        for o in objs:
            assign(o, facade_mat)
    obj = join(objs, name)
    obj.rotation_euler = Euler(rot)
    obj.location = Vector(loc)
    return obj
