"""Quick low-resolution looks at candidate shots.  look.py -- master.blend outdir [names] [spp] [WxH] [mode]"""
import sys, os, time, traceback, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'real-room')]
import bpy
from mathutils import Vector
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log)
def main():
    a = sys.argv[sys.argv.index('--') + 1:] + [''] * 5; f, out, names = a[:3]; spp = int(a[3] or 12); w, h = map(int, (a[4] or '480x300').split('x')); mode = a[5] or 'purple'
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); import lights, shots; sc = bpy.context.scene; os.makedirs(out, exist_ok=True)
    L = bpy.data.collections['Lights']
    for o in list(L.objects): bpy.data.objects.remove(o)
    lights.rig(L, lights.MODES[mode]); lights.build_look(lights.MODES[mode])
    [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.name.split('.')[0] in ('artwork', 'ace', 'canvas')]; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.use_persistent_data = True; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.exposure = .35; sc.render.threads_mode = 'FIXED'; sc.render.threads = 8
    for n in (shots.SHOTS if names == 'all' else names.split(',')):
        t = time.time(); sc.camera = shots.camera(n, w / h); sc.render.filepath = os.path.abspath(os.path.join(out, f'{n}-{mode}.png')); bpy.ops.render.render(write_still=True); say(n, f'{time.time() - t:.0f}s')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
