"""Modelling kit for the monument. Metres; x right, y forward (into the building), z up; the sea is z = 0.
Every face is given its outward direction, so nothing depends on Blender guessing normals."""
import math, os, sys
import bpy, bmesh
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')

# Plaster family first, then the few materials that are not plaster. sRGB.
PALETTE = {
    'crimson': '#A32A2E', 'lintel': '#AE2E31', 'oxblood': '#591B20', 'rose': '#C4645C', 'floor': '#A3544E',
    'bone': '#EADFD2', 'ink': '#1A1516', 'sand': '#E9CF98', 'white': '#F2EEE8', 'red': '#D8362B',
    'coral': '#EE8A4A', 'violet': '#8C5BC2', 'pink': '#E58FB0', 'pane': '#141014', 'lamp': '#FFE3C2',
}
_log = open(os.environ.get('CRIMSON_LOG', os.devnull), 'a', buffering=1)


def say(*a):
    """The Store build of Blender detaches from the console; blender.ps1 prints this file afterwards."""
    print(*a, file=_log)


def report(kind, err, tb):
    import traceback
    say(''.join(traceback.format_exception(kind, err, tb)))


sys.excepthook = report
NAMES = list(PALETTE)
GROUPS = ('gate', 'drum', 'pool', 'board', 'library', 'hall', 'arena', 'tower')


def linear(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]


def material(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        d, o = nt.nodes.new('ShaderNodeBsdfDiffuse'), nt.nodes.new('ShaderNodeOutputMaterial')
        d.name = 'D'
        d.inputs[0].default_value = (*linear(PALETTE[name]), 1)
        nt.links.new(d.outputs[0], o.inputs[0])
    return m


class Part:
    """A mesh under construction. kind 'lit' gets a lightmap, 'soft' keeps its light on the vertices."""
    all = []

    def __init__(self, group, kind='lit'):
        self.group, self.kind, self.bm = group, kind, bmesh.new()
        Part.all.append(self)

    def face(self, pts, m, out):
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs)
        f.normal_update()
        if f.normal.dot(Vector(out)) < 0:
            f.normal_flip()
        f.material_index = NAMES.index(m)
        return f

    def box(self, x0, x1, y0, y1, z0, z1, m, skip='', **side):
        """skip: faces to leave out: l r (x) f k (front/back, y) b t (z). side: per-face material."""
        P = {'l': ([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0)),
             'r': ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0)),
             'f': ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0)),
             'k': ([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0)),
             'b': ([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1)),
             't': ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1))}
        for k, (pts, n) in P.items():
            if k not in skip:
                self.face(pts, side.get(k, m), n)

    def plate(self, axis, outline, holes, a0, a1, m, reveal=None, skip=''):
        """A flat wall or slab with openings. axis is its thickness; outline and holes are (u, v) loops.
        y: u=x v=z   x: u=y v=z   z: u=x v=y.  skip: '0' or '1' leaves a cap out, 's' the outer edge."""
        put = {'y': lambda u, v, a: (u, a, v), 'x': lambda u, v, a: (a, u, v), 'z': lambda u, v, a: (u, v, a)}[axis]
        loops = [list(outline)] + [list(h) for h in holes]
        flat = [p for l in loops for p in l]
        tris = tessellate_polygon([[Vector((u, v, 0)) for u, v in l] for l in loops])
        for a, s, k in ((a0, -1, '0'), (a1, 1, '1')):
            if k in skip:
                continue
            vs = [self.bm.verts.new(put(u, v, a)) for u, v in flat]
            for t in tris:
                try:
                    f = self.bm.faces.new([vs[i] for i in t])
                except ValueError:
                    continue
                f.normal_update()
                if f.normal.dot(Vector(put(0, 0, s))) < 0:
                    f.normal_flip()
                f.material_index = NAMES.index(m)
        for li, l in enumerate(loops):
            if li == 0 and 's' in skip:
                continue
            area = sum(l[i][0] * l[(i + 1) % len(l)][1] - l[(i + 1) % len(l)][0] * l[i][1] for i in range(len(l)))
            sign = (1 if area > 0 else -1) * (1 if li == 0 else -1)
            for i in range(len(l)):
                (u0, v0), (u1, v1) = l[i], l[(i + 1) % len(l)]
                n = put((v1 - v0) * sign, -(u1 - u0) * sign, 0)
                self.face([put(u0, v0, a0), put(u1, v1, a0), put(u1, v1, a1), put(u0, v0, a1)], m if li == 0 else (reveal or m), n)

    def arc(self, cx, cy, r0, r1, z0, z1, a0, a1, m, inner=None, seg=96, skip=''):
        """Curved wall between radii r0 < r1 from angle a0 to a1 (degrees, 0 = +x). skip: i o b t e(nds)."""
        n = max(1, round(seg * abs(a1 - a0) / 360))
        A = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
        P = lambda r, a, z: (cx + r * math.cos(a), cy + r * math.sin(a), z)
        for a, b in zip(A, A[1:]):
            c = (math.cos((a + b) / 2), math.sin((a + b) / 2), 0)
            if 'i' not in skip and r0 > 0:
                self.face([P(r0, a, z0), P(r0, b, z0), P(r0, b, z1), P(r0, a, z1)], inner or m, [-v for v in c])
            if 'o' not in skip:
                self.face([P(r1, a, z0), P(r1, b, z0), P(r1, b, z1), P(r1, a, z1)], m, c)
            for z, s, k in ((z0, -1, 'b'), (z1, 1, 't')):
                if k in skip:
                    continue
                pts = [P(r0, a, z), P(r1, a, z), P(r1, b, z), P(r0, b, z)] if r0 > 0 else [(cx, cy, z), P(r1, a, z), P(r1, b, z)]
                self.face(pts, m, (0, 0, s))
        if 'e' not in skip and abs(a1 - a0) < 359.9:
            for a, s in ((A[0], -1), (A[-1], 1)):
                self.face([P(r0, a, z0), P(r1, a, z0), P(r1, a, z1), P(r0, a, z1)], m, (-math.sin(a) * s, math.cos(a) * s, 0))

    def cone(self, cx, cy, r0, r1, z0, z1, m, seg=40, skip=''):
        """Tapered round column, r0 at the foot and r1 at the head."""
        A = [2 * math.pi * i / seg for i in range(seg + 1)]
        P = lambda r, a, z: (cx + r * math.cos(a), cy + r * math.sin(a), z)
        for a, b in zip(A, A[1:]):
            c = (math.cos((a + b) / 2), math.sin((a + b) / 2), (r0 - r1) / (z1 - z0))
            pts = [P(r0, a, z0), P(r0, b, z0), P(r1, b, z1), P(r1, a, z1)] if r1 > 1e-4 else [P(r0, a, z0), P(r0, b, z0), (cx, cy, z1)]
            self.face(pts, m, c)
            if 't' not in skip and r1 > 1e-4:
                self.face([(cx, cy, z1), P(r1, a, z1), P(r1, b, z1)], m, (0, 0, 1))
            if 'b' not in skip:
                self.face([(cx, cy, z0), P(r0, a, z0), P(r0, b, z0)], m, (0, 0, -1))

    def ball(self, cx, cy, cz, r, m, squash=1.0, seg=18, rings=10):
        P = lambda i, j: (cx + r * math.sin(math.pi * j / rings) * math.cos(2 * math.pi * i / seg),
                          cy + r * math.sin(math.pi * j / rings) * math.sin(2 * math.pi * i / seg),
                          cz + r * squash * math.cos(math.pi * j / rings))
        for i in range(seg):
            for j in range(rings):
                pts = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
                if j == 0: pts = pts[1:]
                if j == rings - 1: pts = pts[:3]
                c = Vector([sum(p[k] for p in pts) / len(pts) for k in range(3)]) - Vector((cx, cy, cz))
                self.face(pts, m, c)

    def text(self, s, cap, at, m, depth=.35, bend=None, face='front', space=.98):
        """Lettering cut from the site's own typeface. `at` is the centre of the baseline on the wall face.
        bend: (cx, cy, r) wraps it round the inside of a drum. Returns its width."""
        cu = bpy.data.curves.new('sign', 'FONT')
        cu.font = bpy.data.fonts.get('archivo-sign') or bpy.data.fonts.load(os.path.join(OUT, 'archivo-sign.ttf'))
        cu.font.name = 'archivo-sign'
        cu.body, cu.size, cu.resolution_u, cu.space_character, cu.align_x = s, 1, 3, space, 'CENTER'
        ob = bpy.data.objects.new('sign', cu)
        bpy.context.scene.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        k = cap / measure_cap(cu.font)
        cu.extrude = depth / 2 / k
        dg.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bpy.data.objects.remove(ob)
        co = [v.co.copy() * k for v in me.vertices]
        w = max(c.x for c in co) - min(c.x for c in co)
        shift = (max(c.x for c in co) + min(c.x for c in co)) / 2
        def place(c, normal=False):
            x, up, d = (c.x if normal else c.x - shift), c.y, c.z + (0 if normal else depth / 2)
            if bend and not normal:
                cx, cy, r = bend
                a = x / r
                return Vector((cx + (r - d) * math.sin(a), cy + (r - d) * math.cos(a), at[2] + up))
            return Vector((x, -d, up)) if normal else Vector((at[0] + x, at[1] - d, at[2] + up))
        new = [self.bm.verts.new(place(c)) for c in co]
        for p in me.polygons:
            n = p.normal
            f = self.bm.faces.new([new[i] for i in p.vertices])
            f.normal_update()
            want = place(n, True)
            if bend:
                a = sum((co[i].x - shift) for i in p.vertices) / len(p.vertices) / bend[2]
                want = Vector((want.x * math.cos(a) + want.y * math.sin(a), -want.x * math.sin(a) + want.y * math.cos(a), want.z))
            if f.normal.dot(want) < 0:
                f.normal_flip()
            f.material_index = NAMES.index(m)
        bpy.data.meshes.remove(me)
        return w

    def finish(self):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-4)
        bmesh.ops.dissolve_degenerate(self.bm, edges=self.bm.edges, dist=1e-5)
        me = bpy.data.meshes.new(f'{self.group}.{self.kind}')
        for n in NAMES:
            me.materials.append(material(n))
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(me.name, me)
        ob['group'], ob['kind'] = self.group, self.kind
        bpy.context.scene.collection.objects.link(ob)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32))
        return ob


_cap = {}


def measure_cap(font):
    if font.name not in _cap:
        cu = bpy.data.curves.new('m', 'FONT')
        cu.font, cu.body, cu.size = font, 'H', 1
        ob = bpy.data.objects.new('m', cu)
        bpy.context.scene.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ys = [v.co.y for v in me.vertices]
        _cap[font.name] = max(ys) - min(ys)
        bpy.data.objects.remove(ob)
    return _cap[font.name]
