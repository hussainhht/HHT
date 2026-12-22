"""Build modules and render their VIEWS.  blender.ps1 preview.py -- mod[,mod] --mode studio|room --w 640 --h 480 --spp 24 --threads 4 [--views a,b] [--save x.blend]"""
import sys, os, time, argparse, importlib, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log)
def main():
    from kit import Vector, tris, math
    p = argparse.ArgumentParser(); p.add_argument('mods'); p.add_argument('--mode', default='studio'); p.add_argument('--w', type=int, default=640); p.add_argument('--h', type=int, default=480); p.add_argument('--spp', type=int, default=20); p.add_argument('--threads', type=int, default=4); p.add_argument('--views'); p.add_argument('--save'); p.add_argument('--out', default='pv'); a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'; views = {}
    for m in a.mods.split(','):
        t = time.time(); mod = importlib.import_module(m); mod.build(); views.update({f'{m}-{k}': v for k, v in getattr(mod, 'VIEWS', {}).items()}); say(m, f'{time.time() - t:.1f}s')
    n = 0
    for o in sc.objects:
        if o.type == 'MESH': k = tris(o); n += k; k > 15000 and say(' ', o.name, k)
    say('tris', n)
    if a.save: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.save), compress=True)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = a.spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.render.threads_mode = 'FIXED'; sc.render.threads = a.threads; sc.render.resolution_x, sc.render.resolution_y = a.w, a.h; sc.view_settings.view_transform = 'AgX' if a.mode == 'studio' else 'Filmic'; sc.render.use_persistent_data = True
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    if a.mode == 'studio':
        wd.node_tree.nodes['Background'].inputs[0].default_value = (.75, .78, .85, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .55; sc.view_settings.exposure = .25
        for i, (loc, e, s) in enumerate((((-.6, .4, 3.2), 60, 1.2), ((3.4, 1., 2.6), 26, 1.))): l = bpy.data.lights.new(f'k{i}', 'AREA'); l.energy = e; l.size = s; o = bpy.data.objects.new(f'k{i}', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((1.1, 2.8, .8)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    else:
        import lights; lights.build(preview=True)
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.sensor_fit = 'VERTICAL'; cd.clip_start = .02; os.makedirs(a.out, exist_ok=True) if False else None; d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', a.out); os.makedirs(d, exist_ok=True)
    for k, (pos, tgt, fov) in views.items():
        if a.views and k.split('-', 1)[1] not in a.views.split(','): continue
        t = time.time(); cam.location = pos; cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cd.angle = math.radians(fov); sc.render.filepath = os.path.join(d, k + '.png'); bpy.ops.render.render(write_still=True); say(k, f'{time.time() - t:.1f}s')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
