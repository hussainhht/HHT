"""Bake one group's lighting.  bake.py -- web.blend group size samples threads
One pass holds all three layers: ambient lights are pure red, LED pure green, lamp pure blue, and every albedo is grey, so the
channels never mix. Output is irradiance/pi without surface colour (out/bake/<group>.npy) and the lightmap UVs (<group>-uv.npz).
Dense organic groups (VERTEX) store the light on their vertices instead (<group>-vc.npz): no seams, no texture, and it survives decimation."""
import sys, os, time, traceback, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log); T = time.time()
VERTEX = ('chair', 'decor')
def heal(objs, D):
    """Thin prints and stitches sit inside the surface below them, and buried vertices bake black. Borrow the light of the nearest exposed vertices facing the same way."""
    from mathutils import kdtree
    P, N, K = [], [], []
    for o in objs:
        me = o.data; n = len(me.vertices); p, q = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32); me.vertices.foreach_get('co', p); me.vertices.foreach_get('normal', q); thin = np.array([('cutout' in m and m['cutout'] == 'blend') or m.name in ('chair_thread', 'chair_piping') for m in me.materials]); lp = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lp); mi, lt = np.empty(len(me.polygons), np.int32), np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); me.polygons.foreach_get('loop_total', lt); k = np.zeros(n, bool); k[lp[thin[np.repeat(mi, lt)]]] = True; P.append(p.reshape(-1, 3)); N.append(q.reshape(-1, 3)); K.append(k)
    P, N, K, L = np.concatenate(P), np.concatenate(N), np.concatenate(K), np.concatenate([D[o.name] for o in objs]).astype(np.float32); buried = L.max(1) < .004; bad, good = np.flatnonzero(K | buried), np.flatnonzero(~(K | buried)); t = kdtree.KDTree(len(good))
    for i, g in enumerate(good): t.insert(P[g], i)
    t.balance()
    for b in bad:
        g = good[[i for _, i, d in t.find_n(P[b], 28) if d < .06]]
        if not len(g): continue
        g2 = g[(N[g] @ N[b]) > .4]; v = L[g2 if len(g2) > 2 else g]; L[b] = np.sort(v, 0)[len(v) // 2:].mean(0)
    i = 0
    for o in objs:          # single samples that hit a diode show up as pink sparks: hold every vertex near its neighbours
        n = len(o.data.vertices); e = np.empty(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', e); a, b = e.reshape(-1, 2).T; l = L[i:i + n]
        for _ in range(3):
            s, c = np.zeros_like(l), np.full((n, 1), 1e-6, np.float32); np.add.at(s, a, l[b]); np.add.at(s, b, l[a]); np.add.at(c, a, 1); np.add.at(c, b, 1); l = np.minimum(l, 1.25 * s / c + .004)
        L[i:i + n] = l; i += n
    i = 0
    for o in objs:          # then settle the sampling noise along each surface, without crossing hard folds
        n = len(o.data.vertices); e = np.empty(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', e); a, b = e.reshape(-1, 2).T; l, q = L[i:i + n], N[i:i + n]; w = np.maximum((q[a] * q[b]).sum(1), 0)[:, None] ** 9
        for _ in range(3):
            s, c = l.copy(), np.ones((n, 1), np.float32); np.add.at(s, a, l[b] * w); np.add.at(s, b, l[a] * w); np.add.at(c, a, w); np.add.at(c, b, w); l = s / c
        k = o.data.attributes.get('groove')
        if k: g = np.empty(n, np.float32); k.data.foreach_get('value', g); l = l * (1 - g.clip(0, 1))[:, None]
        D[o.name] = l.astype(np.float16); i += n
    return len(bad)
def denoise(rgb):
    h, w = rgb.shape[:2]; im = bpy.data.images.new('dn', w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([rgb, np.ones((h, w), np.float32)]).astype(np.float32).ravel()); s = bpy.data.scenes.new('dn'); s.render.engine = 'BLENDER_WORKBENCH'; s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'Raw'; s.use_nodes = True; nt = s.node_tree; nt.nodes.clear(); a, b, c = (nt.nodes.new('CompositorNode' + k) for k in ('Image', 'Denoise', 'Composite')); a.image = im; b.prefilter = 'ACCURATE'; nt.links.new(a.outputs[0], b.inputs[0]); nt.links.new(b.outputs[0], c.inputs[0])
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; p = os.path.join(OUT, f'dn-{os.getpid()}.exr'); s.render.filepath = p; cam = bpy.data.objects.new('dn', bpy.data.cameras.new('dn')); s.collection.objects.link(cam); s.camera = cam; bpy.ops.render.render(scene=s.name, write_still=True); r = bpy.data.images.load(p); r.colorspace_settings.name = 'Non-Color'; o = np.empty(w * h * 4, np.float32); r.pixels.foreach_get(o); [bpy.data.images.remove(k) for k in (im, r)]; bpy.data.scenes.remove(s); os.remove(p); return o.reshape(h, w, 4)[..., :3]
def main():
    global OUT
    f, group, size, spp, th = sys.argv[sys.argv.index('--') + 1:][:5]; size, spp = int(size), int(spp); bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); import lights, kit; OUT = os.path.join(kit.OUT, 'bake'); os.makedirs(OUT, exist_ok=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(th)
    skip = lambda o: bool(o.get('emissive')); objs = [o for o in sc.objects if o.type == 'MESH' and o['bake_group'] == group and not skip(o)]
    for o in sc.objects:
        if o.type == 'MESH' and skip(o): o.hide_render = True
        if o.name in ('lamp.shade', 'ledstrip'): o.visible_shadow = o.name != 'lamp.shade'
    for m in bpy.data.materials:
        if not m.use_nodes or 'Principled BSDF' not in m.node_tree.nodes: continue
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; bc = b.inputs['Base Color']; g = nt.nodes.new('ShaderNodeRGBToBW'); b.inputs['Metallic'].default_value = 0; b.inputs['Emission Strength'].default_value = 0
        if bc.links: nt.links.new(bc.links[0].from_socket, g.inputs[0])
        else: g.inputs[0].default_value = bc.default_value
        nt.links.new(g.outputs[0], bc)
        for l in list(b.inputs['Normal'].links): nt.links.remove(l)
    P = dict(ambient=1., led=1., lamp=1., tint=False)
    for l in lights.rig(sc.collection, P): l.data.color = dict(ambient=(1, 0, 0), led=(0, 1, 0), lamp=(0, 0, 1))[l['layer']]
    if group == 'decor': pass
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[1].default_value = 0
    cy = sc.cycles; cy.samples = spp; cy.use_denoising = False; cy.max_bounces = 6; cy.diffuse_bounces = 5; cy.sample_clamp_indirect = 6; cy.use_adaptive_sampling = False; cy.caustics_reflective = cy.caustics_refractive = False; bk = sc.render.bake; bk.margin = 0
    if group in VERTEX:
        cy.samples = min(spp * 3, 200); cy.sample_clamp_indirect = 1.5; bk.target = 'VERTEX_COLORS'; bpy.ops.object.select_all(action='DESELECT'); D = {}
        for o in objs: k = o.data.color_attributes.new(name='Light', type='FLOAT_COLOR', domain='POINT'); o.data.color_attributes.active_color = k; o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
        for o in objs: k = o.data.color_attributes['Light'].data; v = np.empty(len(k) * 4, np.float32); k.foreach_get('color', v); D[o.name] = v.reshape(-1, 4)[:, :3].astype(np.float16)
        say(group, 'healed', heal(objs, D), 'vertices'); np.savez(os.path.join(OUT, group + '-vc.npz'), **D, **{'#' + o.name: kit.fingerprint(o) for o in objs}); v = np.concatenate(list(D.values())).astype(np.float32); say(group, len(objs), 'objects', len(v), 'vertices', 'max', v.max(0).round(2).tolist(), 'p99', np.percentile(v, 99, 0).round(3).tolist(), f'total {time.time() - T:.0f}s'); return
    # ---- lightmap UVs: metric scale, with a little more density for what gets looked at closely
    KEY = {'ps5': 1.6, 'desk.top': 1.3, 'laptop': 1.3, 'calligraphy': 1.6, 'wall_desk': 1.7, 'floor': 1.35, 'ace_canvas': 1.5, 'creeper': 1.5, 'luffy': 1.6, 'kakashi': 1.6, 'fig_pink': 1.5, 'skeleton': 1.4, 'chair.frame': .7, 'cables.desk': .4, 'cables.console': .5, 'ceiling': .6, 'wardrobe': .55, 'curtain': .5, 'desk.frame': .6, 'desk.legs': .7, 'side_table': .7}; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: u = o.data.uv_layers.new(name='BakeUV'); o.data.uv_layers.active = u; o.data.uv_layers[0].active_render = True; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0, area_weight=.2, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:
        k = KEY.get(o.name)
        if k: d = o.data.uv_layers['BakeUV'].data; a = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', a); d.foreach_set('uv', a * k)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=2.2 / size, shape_method='AABB' if group in ('desk', 'shelf') else 'CONVEX'); bpy.ops.object.mode_set(mode='OBJECT'); say(group, 'uv', f'{time.time() - T:.0f}s')
    np.savez(os.path.join(OUT, group + '-uv.npz'), **{o.name: (lambda d: (lambda a: (d.foreach_get('uv', a), a)[1])(np.empty(len(d) * 2, np.float32)))(o.data.uv_layers['BakeUV'].data) for o in objs}, **{'#' + o.name: kit.fingerprint(o) for o in objs})
    img = bpy.data.images.new('bake', size, size, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
    for m in {s.material for o in objs for s in o.material_slots}: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True, target='IMAGE_TEXTURES'); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(size, size, 4); say(group, 'bake', f'{time.time() - T:.0f}s')
    R = a[..., :3]; cov = a[..., 3] > 0; out = np.stack([denoise(np.repeat(R[..., i:i + 1], 3, 2))[..., 0] for i in range(3)], -1); out[~cov] = 0; np.save(os.path.join(OUT, group + '.npy'), np.dstack([out, cov]).astype(np.float16)); say(group, len(objs), 'objects', 'coverage', round(float(cov.mean()), 3), 'max', out.max((0, 1)).round(2).tolist(), 'p99', np.percentile(out[cov], 99, 0).round(3).tolist(), f'total {time.time() - T:.0f}s')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
