"""Render the shots of the About page, one light at a time, as linear pictures the website mixes in the browser.

render.py -- master.blend outdir [shot,shot|all] [layers|all] [samples] [WxH]
  day     soft daylight from the unseen side of the room
  sun     the sun through a window of four panes
  led     the light bars and tapes in neutral white (the website colours them) and the glow of the monitor
  glow    the laptop, the tablet, the console light: what stays on when everything else is off
  lamp    the bedside lamp, wide shot only
Every picture is saved as linear half floats (.npy). geometry.json and <shot>-{depth,grid,cross}.npy describe the same view. Delete a file to make it again."""
import sys, os, time, json, math, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'real-room')]
import bpy, numpy as np
from mathutils import Vector
import lights, shots
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log)
GRID = (1280, 800)      # for what stands in front of the monitor in the stills
MESH = 512              # N in pack.py
if sys.platform == 'win32': import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)     # leave the computer usable
def socket(material, name): return bpy.data.materials[material].node_tree.nodes['Principled BSDF'].inputs[name]
def emission(material, strength, color=None):
    socket(material, 'Emission Strength').default_value = strength
    if color: socket(material, 'Emission Color').default_value = (*color, 1)
def prepare():
    for o in list(bpy.data.objects):
        if o.name.startswith('ace_canvas'): bpy.data.objects.remove(o)     # the print belongs to others: left out of this page
    im = bpy.data.images.load(os.path.join(HERE, 'out', 't', 'screen_laptop.png'))
    for n in ('monitor', 'laptop', 'tablet'):       # a screen that is off is black glass
        t = bpy.data.materials['screen_' + n].node_tree; b = t.nodes['Principled BSDF']; tex = next(x for x in t.nodes if x.type == 'TEX_IMAGE')
        for l in [l for l in t.links if l.to_socket == b.inputs['Base Color']]: t.links.remove(l)
        b.inputs['Base Color'].default_value = (.006, .006, .007, 1)
        if n == 'laptop': tex.image = im
        if n == 'monitor':
            for l in [l for l in t.links if l.to_socket == b.inputs['Emission Color']]: t.links.remove(l)
            b.inputs['Emission Color'].default_value = (1, 1, 1, 1)
def sun(coll, name):
    """Sunlight through a window of four panes, as four narrow beams."""
    a, b = map(Vector, shots.SUN[name]); d = (b - a).normalized(); q = d.to_track_quat('-Z', 'Y'); X, Y = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    for i in (-1, 1):
        for j in (-1, 1): lights.emit(coll, f'sun{i}{j}', 'AREA', a + X * i * .215 + Y * j * .30, 5.2, (1., .83, .62), 'day', d, .37, .54, 1.6)
def light(layer, name):
    L = bpy.data.collections['Lights']
    for o in list(L.objects): bpy.data.objects.remove(o)
    on = lambda k: 1. if layer == k else 0.
    lights.rig(L, dict(ambient=on('day') * 1.3, led=on('led'), lamp=0., tint=False) if layer == 'led' else dict(ambient=on('day') * 1.3, led=0., lamp=on('lamp')))
    if layer == 'sun': sun(L, name)
    lights.build_look(dict(ambient=0, led=on('led'), lamp=on('lamp')))
    for m in ('led_bar', 'led_dot'): emission(m, socket(m, 'Emission Strength').default_value, (1, 1, 1))
    emission('screen_monitor', .16 * on('led')); emission('screen_laptop', .9 * on('glow')); emission('screen_tablet', .8 * on('glow')); emission('ps5_light', 2.2 * on('glow')); emission('led_green', 5. * on('glow'))
def pixels(path):
    im = bpy.data.images.load(path); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[::-1, :, :3]
def geometry(name, cam, out):
    """Distances along the view axis, by casting rays from the camera: -depth on a fine grid, -grid at the corners of the
    mesh, and -cross: where between two corners the edge of a thing lies (0 to 1, across and then down)."""
    sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); s = shots.SHOTS[name]; M = cam.matrix_world; R = M.to_3x3(); o = M.translation; T = s['tan']; sx, sy = s['shift']; start = cam.data.clip_start; away = -R.col[2]
    def far(x, y):
        r = R @ Vector(((x - .5 + sx) * 2 * T, ((.5 - y) / shots.ASPECT + sy) * 2 * T, -1.)); hit = sc.ray_cast(dg, o + r * start, r.normalized(), distance=20); return (hit[1] - o).dot(away) if hit[0] else 20.
    def grid(w, h): return np.array([[far(i / w, j / h) for i in range(w + 1)] for j in range(h + 1)], np.float32)
    def cross(Z, dx, dy):
        C = np.full(Z.shape, np.nan, np.float32); h, w = Z.shape; a, b = Z[:h - dy, :w - dx], Z[dy:, dx:]
        for j, i in zip(*np.nonzero(np.maximum(a, b) / np.minimum(a, b) > 1.05)):
            low, high, near, back = 0., 1., float(a[j, i]), float(b[j, i])
            for _ in range(6): m = (low + high) / 2; z = far((i + dx * m) / MESH, (j + dy * m) / MESH); low, high = (m, high) if abs(math.log(z / near)) < abs(math.log(z / back)) else (low, m)
            C[j, i] = (low + high) / 2
        return C
    def keep(kind, make):
        p = os.path.join(out, f'{name}-{kind}.npy')
        if not os.path.exists(p): t = time.time(); np.save(p, make()); say(name, kind, f'{time.time() - t:.0f}s')
        return np.load(p)
    keep('depth', lambda: grid(*GRID)); Z = keep('grid', lambda: grid(MESH, MESH)); keep('cross', lambda: np.stack([cross(Z, 1, 0), cross(Z, 0, 1)]))
    return dict(pos=list(o), right=list(R.col[0]), up=list(R.col[1]), back=list(R.col[2]), tan=T, shift=[sx, sy])
def main():
    a = sys.argv[sys.argv.index('--') + 1:]; f, out = a[:2]; names = list(shots.SHOTS) if a[2] == 'all' else a[2].split(','); layers = ['day', 'sun', 'led', 'glow', 'lamp'] if a[3] == 'all' else a[3].split(','); spp = int(a[4]); w, h = map(int, a[5].split('x')); os.makedirs(out, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); sc = bpy.context.scene; prepare()
    sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02; sc.render.use_persistent_data = True; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.color_depth = '16'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('ABOUT_THREADS', '14'))
    book = os.path.join(out, 'geometry.json'); G = json.load(open(book)) if os.path.exists(book) else {}
    m = bpy.data.objects['monitor_screen']; uv = m.data.uv_layers[0].data; G['monitor'] = {f'{round(uv[l].uv[0])}{round(uv[l].uv[1])}': list(m.matrix_world @ m.data.vertices[m.data.loops[l].vertex_index].co) for p in m.data.polygons for l in p.loop_indices}
    cams = {n: shots.camera(n) for n in names}; bpy.context.view_layer.update()
    if os.environ.get('ABOUT_GEOMETRY', '1') == '1':
        for n in names: G[n] = geometry(n, cams[n], out)
        json.dump(G, open(book, 'w'), indent=1)
    for k in layers:
        sc.cycles.samples = round(spp * dict(day=1, led=1.25, lamp=1, sun=.7, glow=.6)[k])
        for n in names:
            if (k == 'lamp' and n != 'wide') or os.path.exists(os.path.join(out, f'{n}-{k}.npy')): continue      # delete a file to render it again
            t = time.time(); light(k, n); sc.camera = cams[n]; p = os.path.abspath(os.path.join(out, f'{n}-{k}')); sc.render.filepath = p + '.exr'; bpy.ops.render.render(write_still=True); np.save(p + '.npy', pixels(p + '.exr').astype(np.float16)); os.remove(p + '.exr'); say(n, k, f'{time.time() - t:.0f}s')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
