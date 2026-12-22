"""Bake the light of one part of the monument.   blender -b --python bake.py -- <group> <size> <samples> <threads>
Three layers are kept apart so the page can mix any hour of the day:
  sky   a white sky with every bounce        sun   only what the sun throws back off the walls (direct sun is live)
  lamp  the hidden strips and the tower glass
Writes out/bake/<group>.npz: triangle corners (position, normal, colour index, lightmap uv) and the three layers."""
import json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import kit
from kit import say
from mathutils import Vector

T = time.time()
group, size, spp, threads = sys.argv[sys.argv.index('--') + 1:][:4]
size, spp = int(size), int(spp)
OUT = os.path.join(kit.OUT, 'bake')
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(kit.OUT, 'monument.blend'))
facts = json.load(open(os.path.join(kit.OUT, 'facts.json')))
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.render.threads_mode, sc.render.threads = 'FIXED', int(threads)
cy = sc.cycles
cy.samples, cy.use_adaptive_sampling, cy.use_denoising = spp, False, False
cy.max_bounces, cy.diffuse_bounces, cy.sample_clamp_indirect = 6, 5, 4
cy.caustics_reflective = cy.caustics_refractive = False
sc.render.bake.margin = 0
SUN = Vector((-.56, -.62, .55)).normalized()


def emit(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e, o = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
    e.inputs[0].default_value, e.inputs[1].default_value = (*kit.linear(color), 1), 0
    e['on'] = strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return e


def plane(pts, mat):
    me = bpy.data.meshes.new('p')
    me.from_pydata(pts, [], [range(len(pts))])
    me.materials.append(mat)
    o = bpy.data.objects.new('p', me)
    sc.collection.objects.link(o)
    return o


def flat(name, color):
    kit.PALETTE[name] = color
    return kit.material(name)


# ---- what the bake sees besides the building: the sea, the pool, the lit panes
S = 600
plane([(-S, -S, -.02), (S, -S, -.02), (S, S, -.02), (-S, S, -.02)], flat('sea', '#2A2430'))
plane([(-9, 56, 0), (10.7, 56, 0), (10.7, 83, 0), (-9, 83, 0)], flat('water', '#49B7B2'))
glow = []
for w in facts['windows']:
    x0, x1, z0, z1, y = w['x'] - w['w'] / 2, w['x'] + w['w'] / 2, w['z'] - w['h'] / 2, w['z'] + w['h'] / 2, w['y'] - .02
    e = emit('pane.' + w['id'], w['color'], 7 if w['id'] != 'room' else 5)
    glow.append(e)
    plane([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], bpy.data.materials['pane.' + w['id']])
lamp = bpy.data.materials['lamp']                                     # every strip in the model turns into a light
nt = lamp.node_tree
e = nt.nodes.new('ShaderNodeEmission')
e.inputs[0].default_value, e.inputs[1].default_value = (*kit.linear('#FFC48A'), 1), 0
e['on'] = 26
nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
glow.append(e)

world = bpy.data.worlds.new('w')
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (1, 1, 1, 1)
ld = bpy.data.lights.new('sun', 'SUN')
ld.angle, ld.energy = math.radians(1), math.pi
sun = bpy.data.objects.new('sun', ld)
sun.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler()
sc.collection.objects.link(sun)


def layer(name):
    bg.inputs[1].default_value = 1 if name == 'sky' else 0
    sun.hide_render = name != 'sun'
    for g in glow:
        g.inputs[1].default_value = g['on'] if name == 'lamp' else 0
    return {'INDIRECT'} if name == 'sun' else {'DIRECT', 'INDIRECT'}


def fill(a, cov, n=24):
    """Grow the islands into the gaps so filtering never reaches black."""
    a, cov = a.copy(), cov.copy()
    for _ in range(n):
        s, c = np.zeros_like(a), np.zeros(cov.shape, np.float32)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k = np.roll(cov, d, ax)
            s += np.roll(a, d, ax) * k[..., None]
            c += k
        new = ~cov & (c > 0)
        if not new.any():
            break
        a[new] = s[new] / c[new][:, None]
        cov |= new
    return a


def denoise(rgb):
    h, w = rgb.shape[:2]
    im = bpy.data.images.new('dn', w, h, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.dstack([rgb, np.ones((h, w), np.float32)]).astype(np.float32).ravel())
    s = bpy.data.scenes.new('dn')
    s.render.engine, s.render.resolution_x, s.render.resolution_y = 'BLENDER_WORKBENCH', w, h
    s.view_settings.view_transform, s.use_nodes = 'Raw', True
    nt = s.node_tree
    nt.nodes.clear()
    a, b, c = (nt.nodes.new('CompositorNode' + k) for k in ('Image', 'Denoise', 'Composite'))
    a.image, b.prefilter = im, 'ACCURATE'
    nt.links.new(a.outputs[0], b.inputs[0])
    nt.links.new(b.outputs[0], c.inputs[0])
    s.render.image_settings.file_format, s.render.image_settings.color_depth = 'OPEN_EXR', '32'
    p = os.path.join(OUT, f'dn-{os.getpid()}.exr')
    s.render.filepath = p
    cam = bpy.data.objects.new('dn', bpy.data.cameras.new('dn'))
    s.collection.objects.link(cam)
    s.camera = cam
    bpy.ops.render.render(scene=s.name, write_still=True)
    r = bpy.data.images.load(p)
    r.colorspace_settings.name = 'Non-Color'
    o = np.empty(w * h * 4, np.float32)
    r.pixels.foreach_get(o)
    for k in (im, r):
        bpy.data.images.remove(k)
    bpy.data.scenes.remove(s)
    os.remove(p)
    return o.reshape(h, w, 4)[..., :3]


def corners(o, extra):
    """Triangle corners in loop order: position, normal, colour index, plus per-loop data."""
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    tri, mat = np.empty(n * 3, np.int32), np.empty(n, np.int32)
    me.loop_triangles.foreach_get('loops', tri)
    me.loop_triangles.foreach_get('material_index', mat)
    co, vi, no = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.loops), np.int32), np.empty(len(me.loops) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    me.loops.foreach_get('vertex_index', vi)
    me.corner_normals.foreach_get('vector', no)
    return dict(pos=co.reshape(-1, 3)[vi[tri]], nor=no.reshape(-1, 3)[tri], mat=np.repeat(mat, 3), **{k: v[tri] for k, v in extra.items()})


save = {}
lit, soft = (next(o for o in sc.objects if o.get('group') == group and o.get('kind') == k) for k in ('lit', 'soft'))

# ---- lightmap
bpy.ops.object.select_all(action='DESELECT')
lit.select_set(True)
bpy.context.view_layer.objects.active = lit
lit.data.uv_layers.new(name='Light')
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=2.5 / size, shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(lit.data.loops) * 2, np.float32)
lit.data.uv_layers['Light'].data.foreach_get('uv', uv)
save.update({'lit_' + k: v for k, v in corners(lit, dict(uv=uv.reshape(-1, 2))).items()})
say(group, 'uv', f'{time.time() - T:.0f}s')
img = bpy.data.images.new('bake', size, size, float_buffer=True, alpha=True)
img.colorspace_settings.name = 'Non-Color'
for s in lit.material_slots:
    n = s.material.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = img
    s.material.node_tree.nodes.active = n
for name in ('sky', 'sun', 'lamp'):
    f = layer(name)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=f, margin=0, use_clear=True, target='IMAGE_TEXTURES')
    a = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)
    cov = a[..., 3] > 0
    d = fill(denoise(fill(a[..., :3], cov)), cov)
    save['map_' + name] = d.astype(np.float16)
    say(group, name, 'coverage', round(float(cov.mean()), 3), 'p99', np.percentile(d[cov], 99, 0).round(3).tolist(), f'{time.time() - T:.0f}s')

# ---- vertex light for lettering and props
bpy.ops.object.select_all(action='DESELECT')
soft.select_set(True)
bpy.context.view_layer.objects.active = soft
k = soft.data.color_attributes.new(name='L', type='FLOAT_COLOR', domain='CORNER')
soft.data.color_attributes.active_color = k
cy.samples = max(48, spp)
extra = {}
for name in ('sky', 'sun', 'lamp'):
    f = layer(name)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=f, target='VERTEX_COLORS')
    v = np.empty(len(soft.data.loops) * 4, np.float32)
    soft.data.color_attributes['L'].data.foreach_get('color', v)
    extra[name] = v.reshape(-1, 4)[:, :3].astype(np.float32)
save.update({'soft_' + k: v for k, v in corners(soft, extra).items()})
np.savez_compressed(os.path.join(OUT, group + '.npz'), **save)
say(group, 'done', f'{time.time() - T:.0f}s')
