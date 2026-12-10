"""Night lighting: crimson LED cove + desk back-wash, warm practical, cool moonlight, screen glow.
Owner: leader. Every light lives in collection `lights` and carries `light_group` (led|warm|moon|screen)
so the bake step can render separate contributions for the web runtime's lighting remote."""
import math
import bpy
from mathutils import Vector

import common as C

CRIMSON = "#ff1a2e"
W, D, H = C.ROOM_W, C.ROOM_D, C.ROOM_H


def area(name, coll, loc, rot, size, color, power, group, shape="RECTANGLE", spread=180):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = shape
    if shape in ("RECTANGLE", "ELLIPSE"):
        ld.size, ld.size_y = size
    else:
        ld.size = size[0]
    ld.color = C.hex_rgb(color)[:3]
    ld.energy = power
    ld.spread = math.radians(spread)
    ob = bpy.data.objects.new(name, ld)
    coll.objects.link(ob)
    ob.location = Vector(loc)
    ob.rotation_euler = rot
    ob["light_group"] = group
    return ob


def point(name, coll, loc, color, power, group, radius=0.03):
    ld = bpy.data.lights.new(name, "POINT")
    ld.color = C.hex_rgb(color)[:3]
    ld.energy = power
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    coll.objects.link(ob)
    ob.location = Vector(loc)
    ob["light_group"] = group
    return ob


def build(ctx):
    coll = C.collection("lights")
    # 18.0 clipped every strip to white-pink once tone-mapped; 6.0 keeps a hot core but
    # still reads as saturated crimson in the atlas and in the runtime.
    led_mat = C.emission_mat("light_led_crimson", CRIMSON, 6.0)

    # world: almost black, faint cool tint
    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = C.hex_rgb("#0a0c14")
    bg.inputs["Strength"].default_value = 0.15

    cz = H - 0.045
    up = (0, 0, 0)  # area lights emit along local -Z; rotate pi on X to face up
    face_up = (math.pi, 0, 0)
    # ceiling cove (four runs) – the main crimson wash on the ceiling and upper walls
    area("light_cove_back", coll, (W / 2, D - 0.05, cz), face_up, (W - 0.2, 0.03), CRIMSON, 45, "led")
    area("light_cove_front", coll, (W / 2, 0.05, cz), face_up, (W - 0.2, 0.03), CRIMSON, 18, "led")
    area("light_cove_left", coll, (0.05, D / 2, cz), face_up, (0.03, D - 0.2), CRIMSON, 30, "led")
    area("light_cove_right", coll, (W - 0.05, D / 2, cz), face_up, (0.03, D - 0.2), CRIMSON, 22, "led")
    # visible LED strip meshes inside the cove
    for nm, size, loc in (
        ("b", (W - 0.2, 0.012, 0.004), (W / 2, D - 0.045, cz - 0.004)),
        ("f", (W - 0.2, 0.012, 0.004), (W / 2, 0.045, cz - 0.004)),
        ("l", (0.012, D - 0.2, 0.004), (0.045, D / 2, cz - 0.004)),
        ("r", (0.012, D - 0.2, 0.004), (W - 0.045, D / 2, cz - 0.004)),
    ):
        o = C.box(f"light_cove_strip_{nm}", size, loc, coll, mat=led_mat)
        C.finish(o, asset="led_cove", bake_group="shell", lod=False, emissive=True, smooth=None)

    # desk back-wash: strip behind the desk, washing the back wall upward (the hero red wall).
    # A thin line source keeps a smooth 1/r gradient with no rectangular plateau; the wattage is
    # deliberately low so the near-field peak stays under the tone-mapper's white-pink desaturation.
    wash = area("light_desk_wash", coll, (2.72, D - 0.11, C.DESK_Z + 0.02),
                (math.radians(166), 0, 0), (1.5, 0.07), CRIMSON, 17, "led", spread=140)
    wash.visible_camera = False
    strip = C.box("light_desk_strip", (1.5, 0.008, 0.008), (2.72, D - 0.012, C.DESK_Z - 0.01), coll, mat=led_mat)
    C.finish(strip, asset="led_desk", bake_group="desk", lod=False, emissive=True, smooth=None)
    # under-desk glow onto floor
    area("light_under_desk", coll, (2.72, 3.1, 0.72), (0, 0, 0), (1.4, 0.03), CRIMSON, 18, "led")

    # bookshelf edge glow (complements the LED fairy string from shelf.py)
    area("light_shelf_edge", coll, (1.82, 3.12, 1.0), (0, math.radians(-90), 0), (0.02, 1.8), CRIMSON, 12, "led")

    # cool moonlight through the window + faint city bounce
    moon = area("light_moon", coll, (-0.35, 1.55, 1.7), (0, math.radians(-70), 0), (1.1, 1.1), "#9fb4ff", 36, "moon")
    # the city plane must stay visible through the glass: hide the light emitter itself
    moon.visible_camera = False
    moon.visible_glossy = False
    moon.visible_transmission = False
    # warm practical: small lamp on the window sill
    point("light_sill_lamp", coll, (0.14, 1.05, 1.05), "#ffb36b", 6, "warm", radius=0.04)
    # neutral faint fill from camera side so blacks/whites keep separation (not crimson)
    area("light_fill", coll, (1.6, 0.3, 2.2), (math.radians(60), 0, 0), (1.2, 0.8), "#c8ccd6", 3.5, "warm")
    # soft neutral bounce: keeps floor planks and cloth readable under the red wash without
    # lifting the back-wall gradient into pink (kept narrow and weak on purpose)
    area("light_room_bounce", coll, (W / 2, D / 2 - 0.15, H - 0.04), (0, 0, 0), (2.0, 1.8), "#c9ccd6", 2.0, "warm", spread=110)
    # monitor + laptop screen glow (cool white UI)
    area("light_monitor_glow", coll, (3.0, 3.20, 1.18), (math.radians(-90), 0, 0), (0.6, 0.35), "#dfe6ff", 6, "screen", spread=120)
    area("light_laptop_glow", coll, (2.36, 3.02, 0.90), (math.radians(-70), 0, math.radians(-8)), (0.28, 0.18), "#dfe6ff", 1.5, "screen", spread=120)
