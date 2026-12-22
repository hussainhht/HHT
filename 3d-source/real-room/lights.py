"""Every light in the room, grouped in the three layers the website mixes at run time.

ambient  neutral daylight from the unseen side of the room (bounce, ceiling fixture)
led      light bars behind the monitor, tape on the bookshelf, tape under the desk
lamp     the pleated bedside lamp
"""
from kit import *
LED = (.28, .008, 1.0); WARM = (1.0, .70, .42); DAY = (.93, .96, 1.0)
def emit(coll, name, kind, loc, power, color, layer, aim=None, size=.1, size_y=None, spread=None, **kw):
    l = bpy.data.lights.new(name, kind); l.energy = power; l.color = color; o = bpy.data.objects.new(name, l); coll.objects.link(o); o.location = loc; o['layer'] = layer
    if kind == 'AREA': l.shape = 'RECTANGLE' if size_y else 'SQUARE'; l.size = size; l.size_y = size_y or size; l.spread = math.radians(spread or 180)
    elif kind in ('POINT', 'SPOT'): l.shadow_soft_size = size
    if aim is not None: o.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
    for k, v in kw.items(): setattr(l, k, v)
    return o
def rig(coll, scale=dict(ambient=1., led=1., lamp=1.)):
    a, e, w = scale['ambient'], scale['led'], scale['lamp']; lc = LED if scale.get('tint', True) else (1, 1, 1); wc, dc = (WARM, DAY) if scale.get('tint', True) else ((1, 1, 1), (1, 1, 1)); L = []
    add = lambda *q, **k: L.append(emit(coll, *q, **k))
    if a: add('ceiling', 'AREA', (1.75, 1.55, H - .02), 26 * a, dc, 'ambient', (0, 0, -1), .55); add('window_fill', 'AREA', (W - .25, 1.15, 1.55), 39 * a, dc, 'ambient', (-1, .34, -.14), 1.1, 1.4)
    if e:
        from screens import MON
        for i, (x, rz) in enumerate(((MON['x'] - .235, 6), (MON['x'] + .300, -6))): add(f'bar{i}', 'AREA', (x - math.sin(math.radians(rz)) * .016, 3.462 + .0165, DZ + .119), 9.0 * e, lc, 'led', (-math.sin(math.radians(rz)), 1, 0), .026, .188)
        # under-desk tape along the rear beam, and the bookshelf tape as short tubes just proud of its front edges
        add('under', 'AREA', (DX + DW / 2, DY + DD - .055, DZ - DT - .040), 8.5 * e, lc, 'led', (0, .55, -1), 1.20, .02)
        for y, z0, z1, n, p in ((2.780, .86, 1.60, 6, .50), (2.780, 1.60, 1.99, 3, .50), (3.580, .80, 1.68, 7, .50)):
            for k in range(n): z = lerp(z0, z1, (k + .5) / n); add(f'tape{y}{z:.2f}', 'POINT', (.330, y + (.012 if y < 3 else -.014), z), p * e, lc, 'led', size=.02)
        for k, (y, z, x, p) in enumerate(((2.90, 2.05, .315, .32), (3.05, 2.03, .325, .32), (3.20, 1.93, .335, .32), (3.28, 1.80, .320, .32), (3.38, 1.70, .285, .32), (3.50, 1.68, .290, .32))): add(f'swag{k}', 'POINT', (x, y, z), p * e, lc, 'led', size=.02)
        add('rgb_spill', 'AREA', (.16, 3.592, 1.30), 0.01 * e, lc, 'led', (1, 0, 0), .02, 1.0)
    if w:
        from side import LX, LY, TZ; add('bulb', 'POINT', (LX + .06, LY, TZ + .350), 7.5 * w, wc, 'lamp', size=.022); add('shade_glow', 'POINT', (LX + .065, LY, TZ + .50), 1.4 * w, wc, 'lamp', size=.06)
    return L
MODES = dict(purple=dict(ambient=.055, led=1., lamp=0.), day=dict(ambient=1.15, led=.0, lamp=0.), study=dict(ambient=.22, led=.0, lamp=1.), night=dict(ambient=.012, led=.42, lamp=0.))
def build(preview=False, mode='purple'):
    s = MODES[os.environ.get('ROOM_MODE', mode)]; rig(bpy.context.scene.collection, s); build_look(s)
def build_look(s=MODES['purple']):
    for m in bpy.data.materials:
        if m.name in ('led_bar', 'led_dot'): b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (.75, .22, 1., 1); b.inputs['Emission Strength'].default_value = (7 if m.name == 'led_bar' else 16) * s['led']
        if m.name == 'lamp_bulb': m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 14 * s['lamp']
    for o in bpy.data.objects:       # light helpers sit where the glowing parts are; those must not shadow them
        if o.name.endswith('.led') or o.name in ('lamp.shade', 'lamp.bulb', 'ledstrip'): o.visible_shadow = False
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0; bpy.context.scene.view_settings.exposure = float(os.environ.get('ROOM_EV', '0'))
HERO = ((1.34, 1.02, 1.44), (1.10, 3.10, .94), 44)
VIEWS = {'hero': HERO}
