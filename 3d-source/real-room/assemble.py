"""Build the whole room.  assemble.py -- [--master out.blend [--assets folder]] [--web out.blend]
master: full-density editable scene, one collection per asset, lights and cameras included
web:    the same scene decimated to the LOD0 budget, input for bake.py and export.py"""
import sys, os, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, importlib
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log)
MODS = 'arch desk chair ps5 gear screens shelf side'.split()
BUDGET = {'chair.body': 66000, 'chair.frame': 14000, 'chair.base': 12000, 'ps5': 17000, 'headphones': 11000, 'headset_stand': 11000, 'dualsense': 12500, 'camo_pad': 12500, 'table_cloth': 22000, 'curtain': 13000, 'lamp.shade': 6500, 'mouse': 5000, 'microphone': 5500, 'trophy': 12000, 'fig_pink': 5200, 'luffy': 6000, 'kakashi': 4600, 'camera': 6000, 'side_table': 3500, 'cables.console': 6500, 'cables.desk': 2400, 'prayer_items': 3200, 'monitor': 9000, 'lamp': 4000, 'notebooks': 3400, 'ledstrip.led': 3000, 'ledstrip': 2200, 'desk.frame': 5000, 'desk.legs': 3000, 'daniya_bag': 1400, 'skirting': 2500, 'wardrobe': 5000}
def cameras():
    from kit import Vector, math
    from views import CAMS
    c = bpy.data.collections.new('Cameras'); bpy.context.scene.collection.children.link(c)
    for n, (p, t, f) in CAMS.items():
        p = (max(p[0], .04), min(p[1], 3.56), p[2])      # two views stand a few millimetres behind a wall; the website hides wall backs, Blender does not
        d = bpy.data.cameras.new('cam_' + n); d.sensor_fit = 'VERTICAL'; d.angle = math.radians(f); d.clip_start = .02; o = bpy.data.objects.new('cam_' + n, d); c.objects.link(o); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = c.objects['cam_hero']
SHELLS = ('ps5_white',)      # open shells whose outside is still well defined
def outward(o):
    """Turn inside-out parts the right way round. Renders hide them, but they bake black."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); seen = set(); bad = []
    for f0 in bm.faces:
        if f0 in seen: continue
        stack, part, vol, closed = [f0], [], 0., True; seen.add(f0); c0 = f0.verts[0].co.copy()
        while stack:
            f = stack.pop(); part.append(f); v = [x.co - c0 for x in f.verts]; vol += sum(v[0].dot(v[i].cross(v[i + 1])) for i in range(1, len(v) - 1))
            for e in f.edges:
                closed &= len(e.link_faces) > 1
                for g in e.link_faces:
                    if g not in seen: seen.add(g); stack.append(g)
        if vol < 0 and (closed or o.data.materials[f0.material_index].name in SHELLS): bad += part
    if bad: bmesh.ops.reverse_faces(bm, faces=bad, flip_multires=False); bm.to_mesh(o.data); o.data.update()
    bm.free(); return len(bad)
def main():
    a = sys.argv[sys.argv.index('--') + 1:]; opt = dict(zip(a[::2], a[1::2])); t0 = time.time(); import kit
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'
    for m in MODS:
        importlib.import_module(m).build(); lost = [(o.name, [k.name for k in o.data.materials], kit.tris(o)) for o in sc.objects if o.type == 'MESH' and 'asset' not in o]
        if lost: raise RuntimeError(f'{m}: meshes never passed to finish(): {lost}')
    import kit, lights; objs = [o for o in sc.objects if o.type == 'MESH']; say('built', len(objs), 'objects', sum(map(kit.tris, objs)), f'tris {time.time() - t0:.0f}s')
    say('inside-out faces corrected', sum(map(outward, objs)))
    if '--web' in opt:
        for o in objs:
            n = kit.tris(o); b = BUDGET.get(o.name)
            if b and n > b: kit.decimate(o, b / n)
        say('LOD0', sum(map(kit.tris, objs)), 'tris'); [say(f'  {o.name:20s} {kit.tris(o):6d} {len(o.data.materials)} mats') for o in sorted(objs, key=lambda o: -kit.tris(o))[:26]]; bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt['--web']), compress=False)
    if '--master' in opt:
        wd = bpy.data.worlds.new('Room'); sc.world = wd; wd.use_nodes = True; G = {}
        for o in objs:
            g, k = o['bake_group'], o['asset']; p = G.get(g)
            if not p: p = G[g] = bpy.data.collections.new(g.capitalize()); sc.collection.children.link(p)
            c = G.get((g, k))
            if not c: c = G[(g, k)] = bpy.data.collections.new(k); p.children.link(c); c.asset_mark()
            c.objects.link(o); sc.collection.objects.unlink(o)
        L = bpy.data.collections.new('Lights'); sc.collection.children.link(L); lights.rig(L, lights.MODES['purple']); lights.build_look(); cameras(); sc.render.engine = 'CYCLES'; sc.cycles.samples = 128; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; sc.view_settings.view_transform = 'Filmic'
        for c in list(sc.collection.children):
            if not c.objects and not c.children: bpy.data.collections.remove(c)
        for im in bpy.data.images: im.filepath = bpy.path.abspath(im.filepath)
        bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt['--master']), compress=True)
        # one editable file per hero asset
        if '--assets' in opt:
            import hero_assets; hero_assets.write(os.path.abspath(opt['--assets']), {k: c for k, c in G.items() if isinstance(k, tuple)}, say)
    say(f'done {time.time() - t0:.0f}s')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
