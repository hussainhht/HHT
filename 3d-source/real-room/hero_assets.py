"""One editable .blend per hero object, cut from the master. Each opens on the object with a camera and studio light, ready to render.
Objects keep their place in the room, so one that was edited can be appended back into the master as it is."""
import os, bpy
from kit import Vector
SIDE = ('laptop', 'monitor', 'tablet')
PARTS = {**{n: (n, n + '_screen') for n in SIDE}, 'ps5': ('ps5', 'reboot_sticker'), 'desk': ('desk', 'desk_mat'),
         'bookshelf': 'Shelf', 'side_table': ('side_table', 'table_cloth', 'lamp', 'jar', 'hole_punch', 'prayer_items')}
SINGLE = 'chair headphones headset_stand dualsense camo_pad microphone mouse lamp skeleton creeper luffy kakashi fig_pink trophy camera ace_canvas remote lightbar'.split()
FROM = {'bookshelf': (1, -.32, .12), 'skeleton': (1, -.3, .2), 'creeper': (1, -.3, .2), 'luffy': (1, -.3, .2), 'kakashi': (1, -.3, .2), 'fig_pink': (1, -.3, .2), 'trophy': (1, -.3, .2), 'camera': (1, -.3, .3), 'chair': (1, -.9, .35), 'ps5': (-1, -.7, .3), 'remote': (.2, -.8, 1), 'ace_canvas': (.1, -1, 0)}
def write(folder, groups, say=print):
    os.makedirs(folder, exist_ok=True); world = bpy.data.worlds.new('Studio'); world.use_nodes = True; bg = world.node_tree.nodes['Background'].inputs; bg[0].default_value = (.75, .78, .85, 1); bg[1].default_value = .5
    for name, parts in {**PARTS, **{n: (n,) for n in SINGLE}}.items():
        cols = [c for (g, k), c in groups.items() if (g.capitalize() == parts if isinstance(parts, str) else k in parts)]
        if not cols: raise RuntimeError(f'{name}: nothing to export')
        sc = bpy.data.scenes.new(name); sc.world = world; [sc.collection.children.link(c) for c in cols]; pts = [o.matrix_world @ Vector(b) for c in cols for o in c.objects for b in o.bound_box]
        lo, hi = (Vector(f(p[i] for p in pts) for i in range(3)) for f in (min, max)); mid = (lo + hi) / 2; r = (hi - lo).length / 2; to = Vector(FROM.get(name, (.55, -1, .45))).normalized()
        cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); cam.data.lens = 50; cam.data.clip_start = .01; cam.location = mid + to * r * 3.1; cam.rotation_euler = (-to).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(cam); sc.camera = cam
        for i, (d, e) in enumerate(((to + Vector((-.7, -.2, 1.1)), 60), (to + Vector((.9, .2, .5)), 25))):
            l = bpy.data.objects.new(f'Light {i + 1}', bpy.data.lights.new(f'Light {i + 1}', 'AREA')); l.data.size = r * 1.6; l.data.energy = e * r * r; l.location = mid + d.normalized() * r * 3; l.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l)
        sc.unit_settings.system = 'METRIC'; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 1080; sc.view_settings.view_transform = 'Filmic'
        bpy.data.libraries.write(os.path.join(folder, name + '.blend'), {sc}, fake_user=True, compress=True); say('asset', name, len(cols), 'parts'); bpy.data.scenes.remove(sc)
