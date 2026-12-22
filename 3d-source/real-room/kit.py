"""Modelling kit for the real room (Blender 4.2, bpy + numpy). Metres, Z-up.

World: x runs right along the desk wall, y runs away from the viewer; the desk wall is y = D.
Blender (x, y, z) becomes three.js (x, z, -y).
"""
import bpy, bmesh, json, math, os, palette
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')
W, D, H = 3.30, 3.60, 2.80                     # room
DX, DY, DZ, DW, DD, DT = .46, 2.89, .75, 1.40, .65, .025   # desk: left x, front y, top z, width, depth, thickness
TAU = math.tau
RECT = json.load(open(os.path.join(OUT, 'atlas.json'))) if os.path.exists(os.path.join(OUT, 'atlas.json')) else {}
KEYS = os.path.join(OUT, 'keyboard.json')

def V(*a): return np.array(a, float)
def lerp(a, b, t): return a + (b - a) * t
def smooth(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def hexlin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [*(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c), 1]

# ------------------------------------------------------------------ materials
def M(name, color='#808080', rough=.5, metal=0., map=None, nrm=None, ns=1., alpha=None, emit=None, es=0., glass=False):
    """Principled material. map/nrm name files in out/t; the same names travel to the web as material extras."""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; c = hexlin(color)
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.diffuse_color = c
    def tex(n, data):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(OUT, 't', n + '.png'), check_existing=True)
        if data: t.image.colorspace_settings.name = 'Non-Color'
        return t
    if map:
        t = tex(map, False); m['map'] = map
        if color != '#808080':
            x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = c; nt.links.new(t.outputs[0], x.inputs[6]); nt.links.new(x.outputs[2], b.inputs['Base Color']); m['tint'] = color
        else: nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs[1], b.inputs['Alpha']); m['cutout'] = alpha
    if nrm:
        t = tex(nrm, True); n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = ns; nt.links.new(t.outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], b.inputs['Normal']); m['nrm'] = nrm; m['ns'] = ns
    if emit: b.inputs['Emission Color'].default_value = hexlin(emit); b.inputs['Emission Strength'].default_value = es; m['emissive'] = True; m['emit'] = emit; m['es'] = es
    if glass: b.inputs['Alpha'].default_value = .16; m['glass'] = True
    return m
def paint(o, name, rough=.55, metal=0.):
    """Give o a flat palette colour through the shared swatch texture."""
    if isinstance(o, list): return [paint(k, name, rough, metal) for k in o]
    m = M(f'palette_{int(rough * 100)}{"m" if metal else ""}', '#808080', rough, metal, map='palette'); o.data.materials.clear(); o.data.materials.append(m); l = o.data.uv_layers[0].data; l.foreach_set('uv', np.tile(np.array(palette.cell(name), np.float32), len(l))); o['autouv'] = False; return o
def pbox(size, loc, tile, rot=(0, 0, 0), top=None, front=None):
    """Cube textured with 8x8 pixel tiles; tile = default, front looks along -y."""
    x, y, z = (k / 2 for k in size); F = [((-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)), ((x, y, -z), (-x, y, -z), (-x, y, z), (x, y, z)), ((x, -y, -z), (x, y, -z), (x, y, z), (x, -y, z)), ((-x, y, -z), (-x, -y, -z), (-x, -y, z), (-x, y, z)), ((-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)), ((-x, y, -z), (x, y, -z), (x, -y, -z), (-x, -y, -z))]; v, f, uv = [], [], []
    for i, q in enumerate(F): t = front if i == 0 and front is not None else top if i == 4 and top is not None else tile; c, r = t % 8 / 8, 1 - (t // 8 + 1) / 2; v += q; f.append(tuple(range(i * 4, i * 4 + 4))); uv += [(c, r), (c + 1 / 8, r), (c + 1 / 8, r + .5), (c, r + .5)]
    o = mesh(v, f, M('pixels', '#808080', .6, map='pixels'), uv, None); o.data.shade_flat(); o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); return o
def atlas(rough=.5, cut=False): return M(f'atlas_{int(rough * 100)}{"c" if cut else ""}', '#808080', rough, map='atlas', alpha='blend' if cut else None)

# ------------------------------------------------------------------ mesh builders
def mesh(verts, faces, mat, uv=None, sharp=35, name='m'):
    """uv: per-vertex (n, 2) array, or None."""
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(verts, float).tolist(), [], [tuple(int(i) for i in f) for f in faces]); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    l = me.uv_layers.new(name='UVMap')
    if uv is not None:
        idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    else: o['autouv'] = True
    me.shade_smooth()
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    return o
def _bm(bm, mat, sharp=35):
    me = bpy.data.meshes.new('b'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat); me.uv_layers.new(name='UVMap'); o['autouv'] = True; me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(sharp)); return o
def box(size, loc, mat, r=.002, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(size) * .49), segments=seg, profile=.5, affect='EDGES')
    o = _bm(bm, mat, 50); o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); return o
def plate(w, h, t, rc, loc, mat, r=.001, rot=(0, 0, 0), n=6, seg=2):
    """Rounded-rectangle slab: w x h outline with corner radius rc, extruded t, edges eased by r."""
    P = []
    for cx, cy, a in ((w / 2 - rc, h / 2 - rc, 0), (-w / 2 + rc, h / 2 - rc, 90), (-w / 2 + rc, -h / 2 + rc, 180), (w / 2 - rc, -h / 2 + rc, 270)):
        P += [(cx + rc * math.cos(math.radians(a + 90 * i / n)), cy + rc * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, -t / 2)) for x, y in P]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, t), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    if r: bm.normal_update(); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6], offset=r, segments=seg, profile=.5, affect='EDGES')
    o = _bm(bm, mat, 40); o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); return o
def lathe(prof, mat, seg=40, loc=(0, 0, 0), sharp=35, sy=1., uvs=(1, 1), rot=None):
    """Revolve (radius, z) pairs around Z."""
    p = np.array(prof, float); n = len(p); a = np.linspace(0, TAU, seg + 1); v = np.stack([np.outer(p[:, 0], np.cos(a)), np.outer(p[:, 0], np.sin(a)) * sy, np.outer(p[:, 1], np.ones(seg + 1))], -1).reshape(-1, 3)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = s / max(s[-1], 1e-9); uv = np.stack([np.tile(a / TAU * uvs[0], n), np.repeat(s * uvs[1], seg + 1)], -1); F = []
    for i in range(n - 1):
        for j in range(seg): F.append((i * (seg + 1) + j, i * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j))
    o = mesh(v, F, mat, uv, None); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-7); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(sharp)); o.matrix_world = Matrix.Translation(loc) @ (rot or Matrix()); return o
def cyl(r, h, loc, mat, seg=32, r2=None, rot=None, e=.0008):
    r2 = r if r2 is None else r2; e = min(e, r * .4, r2 * .4, h * .3); return lathe([(0, -h / 2), (r - e, -h / 2), (r, -h / 2 + e), (r2, h / 2 - e), (r2 - e, h / 2), (0, h / 2)], mat, seg, loc, rot=rot)
def spline(P, n):
    """Centripetal-ish Catmull-Rom through P, n samples."""
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); k = len(P) - 1; t = np.linspace(0, k, n); i = np.minimum(t.astype(int), k - 1); f = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)
def frames(p, up=None):
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12; n = np.empty_like(t); u = np.array(up if up is not None else (0, 0, 1.)); 
    if up is None and abs(t[0] @ u) > .9: u = V(1, 0, 0)
    n[0] = u - t[0] * (u @ t[0]); n[0] /= np.linalg.norm(n[0])
    for i in range(1, len(p)): q = (u if up is not None else n[i - 1]); q = q - t[i] * (q @ t[i]); l = np.linalg.norm(q); n[i] = q / l if l > 1e-5 else n[i - 1]
    return t, n, np.cross(t, n)
def grid(P, mat, uv=None, cu=False, cv=False, sharp=None, flip=False):
    """P: (nv, nu, 3) lattice of points; cu/cv close it around u/v."""
    nv, nu, _ = P.shape; i, j = np.meshgrid(np.arange(nv - (not cv)), np.arange(nu - (not cu)), indexing='ij'); i, j = i.ravel(), j.ravel(); i2, j2 = (i + 1) % nv, (j + 1) % nu
    F = np.stack([i * nu + j, i * nu + j2, i2 * nu + j2, i2 * nu + j], -1); return mesh(P.reshape(-1, 3), F[:, ::-1] if flip else F, mat, None if uv is None else np.asarray(uv).reshape(-1, 2), sharp)
def tube(P, r, mat, seg=8, n=None, up=None, sx=1., caps=True):
    """Sweep a circle (or ellipse) along a smoothed path; r may vary along it."""
    p = spline(P, n or max(12, len(P) * 8)); t, a, b = frames(p, up); r = np.broadcast_to(np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, np.size(r)), np.atleast_1d(r)), len(p)); g = np.linspace(0, TAU, seg, endpoint=False)
    ring = p[:, None] + r[:, None, None] * (np.cos(g)[None, :, None] * b[:, None] * sx + np.sin(g)[None, :, None] * a[:, None]); v = ring.reshape(-1, 3); F = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(p) - 1) for j in range(seg)]
    if caps: F += [tuple(range(seg))[::-1], tuple((len(p) - 1) * seg + j for j in range(seg))]
    return mesh(v, F, mat, None, 50)
def ribbon(p, side, w, t, mat, uvl=1., nu=9, crown=0., ripple=None, sharp=60):
    """Flat band: centres p (n,3), width directions side (n,3), width w, thickness t."""
    n = len(p); tg = np.gradient(p, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-12; s = side - tg * (side * tg).sum(1, keepdims=True); s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-12; N = np.cross(tg, s); w = np.broadcast_to(w, n); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    u = np.linspace(-1, 1, nu); R = []; UV = []
    for sg in (1, -1):
        uu = u if sg > 0 else u[::-1]; off = sg * t / 2 * np.sqrt(np.clip(1 - .85 * np.abs(uu) ** 6, 0, 1)); rp = ripple(np.linspace(0, 1, n)[:, None], uu[None]) if ripple else 0
        R.append(p[:, None] + s[:, None] * (uu[None, :, None] * w[:, None, None] / 2) + N[:, None] * (off[None] + crown * (1 - uu ** 2)[None] + rp)[..., None]); UV.append(np.stack([np.broadcast_to((uu + 1) / 2, (n, nu)), np.broadcast_to((L * uvl)[:, None], (n, nu))], -1))
    P = np.concatenate(R, 1); o = grid(P, mat, np.concatenate(UV, 1), cu=True, sharp=sharp); k = 2 * nu; bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bm.faces.new([bm.verts[i] for i in range(k)][::-1]); bm.faces.new([bm.verts[(n - 1) * k + i] for i in range(k)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def decal(name, w, h, mw, rough=.5, cut=True, mat=None, uv=None):
    """Printed rectangle centred on matrix mw (+X right, +Y up, +Z out)."""
    r = uv or RECT[name]; o = mesh([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], mat or atlas(rough, cut), [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]); o.matrix_world = mw; o['decal'] = True; return o
def face(o, name, axis, sign, rough=.5, inset=0.):
    """Map an atlas graphic onto the faces of o that look along +/-axis (local), keeping other faces."""
    r = RECT[name]; me = o.data; me.materials.append(atlas(rough)); k = len(me.materials) - 1; uv = me.uv_layers[0].data; co = np.array([v.co[:] for v in me.vertices]); lo, hi = co.min(0), co.max(0); a = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[axis]
    for p in me.polygons:
        if p.normal[axis] * sign > .7:
            p.material_index = k
            for l in p.loop_indices:
                c = me.vertices[me.loops[l].vertex_index].co; s = (c[a[0]] - lo[a[0]]) / (hi[a[0]] - lo[a[0]]); t = (c[a[1]] - lo[a[1]]) / (hi[a[1]] - lo[a[1]])
                if (axis == 0 and sign < 0) or (axis == 1 and sign > 0) or (axis == 2 and sign < 0): s = 1 - s
                uv[l].uv = (lerp(r[0], r[2], s), lerp(r[1], r[3], t))
    o['keepuv'] = k; return o

# ------------------------------------------------------------------ signed-distance modelling
def ln(p): return np.sqrt((p * p).sum(-1))
def sbox(p, c, h, r=0.): q = np.abs(p - V(*c)) - (V(*h) - r); return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def sell(p, c, r): q = p - V(*c); r = V(*r); k = ln(q / r); return k * (k - 1) / (ln(q / (r * r)) + 1e-9)
def scap(p, a, b, ra, rb=None): a, b = V(*a), V(*b); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return ln(p - a - t[..., None] * d) - lerp(ra, ra if rb is None else rb, t)
def scyl(p, c, r, h, ax=2): q = p - V(*c); o = [i for i in range(3) if i != ax]; a = np.hypot(q[..., o[0]], q[..., o[1]]) - r; b = np.abs(q[..., ax]) - h; return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0))
def stor(p, c, R, r, ax=2): q = p - V(*c); o = [i for i in range(3) if i != ax]; return np.hypot(np.hypot(q[..., o[0]], q[..., o[1]]) - R, q[..., ax]) - r
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def sdf(f, lo, hi, res, mat, tris=None, sharp=None, it=3):
    """Surface-nets polygonisation, vertices pulled back onto the field."""
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / res).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); F = f(G.reshape(-1, 3)).reshape(n); C = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    c = np.stack([F[i:n[0] - 1 + i, j:n[1] - 1 + j, k:n[2] - 1 + k] for i, j, k in C], -1); s = c < 0; m = s.any(-1) & ~s.all(-1); id = np.full(m.shape, -1); id[m] = np.arange(m.sum()); cc = c[m]; acc = np.zeros((len(cc), 3)); cnt = np.zeros(len(cc))
    for a in range(8):
        for b in range(a + 1, 8):
            if sum(x != y for x, y in zip(C[a], C[b])) == 1:
                x = (cc[:, a] < 0) != (cc[:, b] < 0); t = cc[x, a] / (cc[x, a] - cc[x, b]); acc[x] += V(*C[a]) + t[:, None] * (V(*C[b]) - V(*C[a])); cnt[x] += 1
    v = lo + (np.argwhere(m) + acc / cnt[:, None]) * res; Q = []
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3; A = np.moveaxis(F < 0, (a, b, d), (0, 1, 2)); I = np.moveaxis(id, (a, b, d), (0, 1, 2)); x = A[:-1, 1:-1, 1:-1] != A[1:, 1:-1, 1:-1]; w = np.argwhere(x); i, j, k = w[:, 0], w[:, 1], w[:, 2]; q = np.stack([I[i, j, k], I[i, j + 1, k], I[i, j + 1, k + 1], I[i, j, k + 1]], -1); fl = A[:-1, 1:-1, 1:-1][x]; q[~fl] = q[~fl][:, ::-1]; Q.append(q)
    q = np.concatenate(Q); q = q[(q >= 0).all(1)]; e = res * .05
    for _ in range(it):
        g = np.stack([f(v + V(*(e * (i == a) for i in range(3)))) - f(v - V(*(e * (i == a) for i in range(3)))) for a in range(3)], -1) / (2 * e); d = f(v); v = v - np.clip(d / ((g * g).sum(-1) + 1e-6), -res * .5, res * .5)[:, None] * g
    o = mesh(v, q, mat, None, sharp)
    if tris and len(q) * 2 > tris: decimate(o, tris / (len(q) * 2))
    return o
def bake_mods(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old); return o
def fingerprint(o):
    """Identifies the exact mesh, order included. Assembly is not repeatable vertex for vertex, so light only fits the build it was baked on."""
    import zlib; me = o.data; c, l = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.loops), np.int32); me.vertices.foreach_get('co', c); me.loops.foreach_get('vertex_index', l); return np.array([zlib.crc32(l.tobytes(), zlib.crc32(c.tobytes()))], np.int64)
def decimate(o, ratio): m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; bake_mods(o); o.data.shade_smooth(); return o

# ------------------------------------------------------------------ assembly
def place(objs, loc=(0, 0, 0), rz=0., pre=None):
    m = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ (pre or Matrix())
    for o in objs: o.matrix_world = m @ o.matrix_world
    return objs
def look(z, y=(0, 0, 1), at=(0, 0, 0)):
    """Matrix whose +Z is z and whose +Y is as close to y as possible: orients decals and tilted parts."""
    z = Vector(z).normalized(); x = Vector(y).cross(z).normalized(); y = z.cross(x); return Matrix(((x.x, y.x, z.x, at[0]), (x.y, y.y, z.y, at[1]), (x.z, y.z, z.z, at[2]), (0, 0, 0, 1)))
def boxuv(me, s, skip=None):
    """Metric box projection: s texture repeats per metre."""
    n = len(me.loops); vi = np.empty(n, int); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]; N = np.empty(len(me.polygons) * 3); me.polygons.foreach_get('normal', N); N = N.reshape(-1, 3); lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt); a = np.repeat(np.abs(N).argmax(1), lt)
    uv = np.where((a == 0)[:, None], co[:, [1, 2]], np.where((a == 1)[:, None], co[:, [0, 2]], co[:, [0, 1]])) * s; L = me.uv_layers[0].data
    if skip is not None: old = np.empty(n * 2); L.foreach_get('uv', old); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi); k = np.repeat(mi == skip, lt); uv[k] = old.reshape(-1, 2)[k]
    L.foreach_set('uv', uv.astype(np.float32).ravel())
UVS = {'carbon': 9., 'carbon_n': 9., 'fabric_n': 5., 'fabric': 5., 'floor': 1 / 1.6, 'plaster_n': 2.2, 'camo': 14., 'leather_n': 16., 'mesh': 40., 'pages': 60., 'geo': 8., 'crochet_n': 3.3}
# dense curved objects whose baked light is stored on their vertices, whatever they stand on
VLIT = {'headphones', 'headset_stand', 'dualsense', 'camo_pad', 'microphone', 'mouse', 'cables.desk', 'cables.console', 'curtain', 'trophy', 'fig_pink', 'luffy', 'kakashi', 'camera', 'pouch', 'white_lead', 'ledstrip'}
def finish(name, objs, group, *, interact=None, rig=None, detail=0, lod=True, wn=False, emissive=False):
    """Apply transforms, unwrap what needs tiling, join into one object per asset and tag it for export."""
    objs = [o for o in objs if o]; 
    for o in objs:
        if o.modifiers: bake_mods(o)
        o.data.transform(o.matrix_world); flip = o.matrix_world.determinant() < 0; o.matrix_world = Matrix()
        if flip: o.data.flip_normals()
        if o.get('autouv'):
            m = o.data.materials[0]; s = next((UVS[m[k]] for k in ('map', 'nrm') if k in m and m[k] in UVS), 4.); boxuv(o.data, s, o.get('keepuv'))
    b = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=b, object=b, selected_objects=objs, selected_editable_objects=objs): bpy.ops.object.join()
    if wn: m = b.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; bake_mods(b)
    for k in list(b.keys()): del b[k]
    b.name = b.data.name = name; b['asset'] = name.split('.')[0]; b['bake_group'] = 'decor' if name in VLIT else group; b['lod'] = lod; b['detail'] = detail
    if interact: b['interact'] = interact
    if rig: b['rig'] = rig
    if emissive: b['emissive'] = True
    return b
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
