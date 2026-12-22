"""Cycles stills from the editable master.  render_master.py -- master.blend outdir camera[,camera] [samples] [WxH] [purple|day|study]"""
import sys, os, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log)
def main():
    a = sys.argv[sys.argv.index('--') + 1:] + ['', '', '']; f, out, cams = a[:3]; spp = int(a[3] or 64); w, h = map(int, (a[4] or '1600x900').split('x')); mode = a[5] or 'purple'
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); import lights; sc = bpy.context.scene; os.makedirs(out, exist_ok=True)
    if mode != 'purple':
        L = bpy.data.collections['Lights']
        for o in list(L.objects): bpy.data.objects.remove(o)
        lights.rig(L, lights.MODES[mode]); lights.build_look(lights.MODES[mode])
    sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.use_persistent_data = True; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.exposure = .35
    for c in cams.split(','): t = time.time(); sc.camera = bpy.data.objects['cam_' + c]; sc.render.filepath = os.path.abspath(os.path.join(out, c + ('' if mode == 'purple' else '-' + mode) + '.png')); bpy.ops.render.render(write_still=True); say(c, f'{time.time() - t:.0f}s')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
