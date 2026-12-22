"""Write one level of detail.  export.py -- web.blend lod
Applies the baked lightmap UVs, decimates for LOD1/LOD2, swaps in flat glTF materials whose extras name the web textures,
and saves public/models/room/room-lod{n}.glb plus out/lod{n}.json for manifest.mjs."""
import sys, os, json, traceback, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, kit
from kit import tris, decimate, hexlin, V, Vector
log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'w', buffering=1); say = lambda *a: print(*a, file=log)
RATIO = {0: 1, 1: .5, 2: .2}; KEEP = {1: 1400, 2: 420}
def flat(m):
    n = 'x_' + m.name; x = bpy.data.materials.get(n)
    if x: return x
    x = bpy.data.materials.new(n); x.use_nodes = True; b, s = x.node_tree.nodes['Principled BSDF'], m.node_tree.nodes['Principled BSDF'].inputs; b.inputs['Base Color'].default_value = hexlin(m['tint']) if 'tint' in m else (1, 1, 1, 1) if 'map' in m else s['Base Color'].default_value
    b.inputs['Roughness'].default_value = s['Roughness'].default_value; b.inputs['Metallic'].default_value = s['Metallic'].default_value; b.inputs['Alpha'].default_value = 1
    if m.get('emissive') or m.get('screen'): b.inputs['Emission Color'].default_value = hexlin(m['emit']) if 'emit' in m else (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = 1
    for k in ('map', 'nrm', 'ns', 'cutout', 'glass', 'screen', 'es'):
        if k in m: x[k] = m[k]
    x.use_backface_culling = m.name not in ('crochet', 'scarf_plush', 'lamp_shade', 'elastic_black'); return x
def main():
    f, lod = sys.argv[sys.argv.index('--') + 1:][:2]; lod = int(lod); bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); O = [o for o in bpy.context.scene.objects if o.type == 'MESH']; uv = {}
    for g in {o['bake_group'] for o in O}:
        p = os.path.join(kit.OUT, 'bake', g + '-uv.npz')
        if os.path.exists(p): uv.update(np.load(p).items())
    VC, SC = {}, {}
    for g in {o['bake_group'] for o in O}:      # vertex light: square root of light / scale, as in the lightmaps
        p = os.path.join(kit.OUT, 'bake', g + '-vc.npz')
        if os.path.exists(p):
            z = {k: np.maximum(v.astype(np.float32), 0) for k, v in np.load(p).items() if k[0] != '#' or uv.update({k: v})}; a = np.concatenate(list(z.values())); k = np.minimum(np.maximum(np.percentile(a, 99.8, 0), 1e-4), (1e9, 8., 6.)); SC[g] = dict(zip(('day', 'led', 'lamp'), k.round(5).tolist())); VC.update({n: np.sqrt(np.clip(v / k, 0, 1)) for n, v in z.items()})
    miss = []; stale = [o.name for o in O if '#' + o.name in uv and uv['#' + o.name][0] != kit.fingerprint(o)[0]]
    if stale: raise RuntimeError(f'light was baked on another build of {stale}; run bake_all.sh again')
    for o in O:
        if o.name in VC:
            if len(VC[o.name]) != len(o.data.vertices): raise RuntimeError(f'{o.name}: light was baked on another mesh; run the bake again')
            k = o.data.color_attributes.new(name='Light', type='FLOAT_COLOR', domain='POINT'); k.data.foreach_set('color', np.c_[VC[o.name], np.ones(len(VC[o.name]))].astype(np.float32).ravel()); o.data.color_attributes.active_color = k; o.data.color_attributes.render_color_index = 0; o['baked'] = True; continue
        d = o.data.uv_layers.new(name='BakeUV').data
        if o.name in uv and len(uv[o.name]) == len(d) * 2: d.foreach_set('uv', uv[o.name]); o['baked'] = True
        elif not o.get('emissive'): miss.append(o.name)
        o.data.uv_layers.active_index = 0
    if miss: say('NO LIGHTMAP UV:', miss)
    for o in O:
        n = tris(o)
        if lod and o.get('lod') and n > KEEP[lod]: decimate(o, max(RATIO[lod], KEEP[lod] * .6 / n))
        for s in o.material_slots: s.material = flat(s.material)
        for k in ('interact', 'rig'):       # keep extras small and explicit
            if k in o and not o[k]: del o[k]
        o.select_set(True)
    out = os.path.join(kit.HERE, '..', '..', 'public', 'models', 'room', f'room-lod{lod}.glb'); bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True, export_extras=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_color_quantization=10, export_image_format='NONE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=9, export_draco_texcoord_quantization=13)
    J = dict(file=f'room-lod{lod}.glb', bytes=os.path.getsize(out), triangles=sum(map(tris, O)), objects=len(O)); I = {}
    for o in O:
        if o.get('interact'): I.setdefault(o['interact'], []).append(o.name)
    if lod == 0:
        J['interactions'] = I; J['vertex'] = SC; B = {}
        for o in O: c = np.array([o.matrix_world @ Vector(k) for k in o.bound_box]); a = B.setdefault(o['asset'], [c.min(0), c.max(0)]); B[o['asset']] = [np.minimum(a[0], c.min(0)), np.maximum(a[1], c.max(0))]
        J['assets'] = {k: [v[0].round(3).tolist(), v[1].round(3).tolist()] for k, v in B.items()}; J['textures'] = sorted({m[k] for m in bpy.data.materials for k in ('map', 'nrm') if m.name.startswith('x_') and k in m and 'screen' not in m})
    json.dump(J, open(os.path.join(kit.OUT, f'lod{lod}.json'), 'w'), indent=1); say(J['file'], J['bytes'], J['triangles'], 'tris', J['objects'], 'objects')
try: main()
except Exception: say(traceback.format_exc()); sys.exit(1)
