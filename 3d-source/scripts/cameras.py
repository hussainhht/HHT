"""Hero cameras (art-direction.md#hero-cameras). Owner: leader."""
import math
import bpy
from mathutils import Vector

import common as C

CAMS = {
    "cam_hero": ((3.25, 0.4, 1.5), (1.35, 2.9, 0.95), 20),
    "cam_desk": ((2.6, 1.75, 1.25), (2.85, 3.2, 0.95), 35),
    "cam_monitor": ((3.0, 2.45, 1.18), (3.0, 3.25, 1.18), 35),
    "cam_shelf": ((1.6, 1.9, 1.2), (1.4, 3.3, 1.0), 30),
    "cam_overview": ((3.3, 0.25, 2.45), (1.4, 2.6, 0.6), 18),
}


def build(ctx):
    coll = C.collection("cameras")
    for name, (loc, target, lens) in CAMS.items():
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        cd.clip_start = 0.02
        cd.clip_end = 30
        ob = bpy.data.objects.new(name, cd)
        coll.objects.link(ob)
        ob.location = Vector(loc)
        ob["target"] = list(target)
        C.look_at(ob, target)
    bpy.context.scene.camera = bpy.data.objects["cam_hero"]
