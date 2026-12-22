"""Collectibles on the bookshelf, each in local space facing -y with its base at z = 0. Sources: p01, p07, p13."""
from kit import *
W_ = '#808080'
def wrap(f, w, h, cx, cz, name, y0, off=.0006, n=16):
    """Project an atlas graphic onto the front of a signed-distance shape."""
    r = RECT[name]; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); x, z = cx + (u - .5) * w, cz + (v - .5) * h; Y = np.linspace(y0, 0, 260); d = np.stack([f(np.stack([x, 0 * x + q, z], -1)) for q in Y]); y = Y[np.argmax(d < 0, 0)]; return grid(np.stack([x, y - off, z], -1), atlas(.5, True), np.stack([lerp(r[0], r[2], u), lerp(r[1], r[3], v)], -1))
def spikes(c, R, dirs, L, r, col, bend=(0, 0, 0), sq=(1, 1, 1)):
    O = []
    for d, l in zip(dirs, L): d = V(*d) / np.linalg.norm(d); p = V(*c) + d * V(*sq) * R * .82; O.append(tube([p, p + d * l * .5 + V(*bend) * l * .15, p + d * l + V(*bend) * l * .6], [r, r * .72, r * .06], paintmat, 6, 7))
    return paint(O, col, .5)
paintmat = None
def _pm():
    global paintmat; paintmat = M('palette_50', W_, .5, map='palette')
def creeper():
    return [pbox((.132, .132, .126), (0, 0, .087), 1, front=0, top=2), pbox((.104, .104, .026), (0, 0, .013), 8)]
def skeleton():
    O = [pbox((.116, .096, .020), (0, 0, .010), 7)]; b = lambda s, l, rot=(0, 0, 0): O.append(pbox(s, l, 5, rot))
    for s in (-1, 1): b((.0190, .0200, .110), (s * .0178, 0, .075))
    b((.0540, .0215, .010), (0, 0, .135)); b((.0120, .0130, .068), (0, .004, .172))
    for i in range(4): z = .148 + i * .0145; b((.052 - .003 * (i == 0), .0190, .0070), (0, -.001, z)); 
    b((.0560, .0215, .008), (0, 0, .2055)); O.append(pbox((.066, .066, .066), (0, -.002, .243), 4, (0, 0, math.radians(8)), front=3)); H = []
    # blue helmet with uneven lower edge, as the drips in p07
    rng = np.random.default_rng(3); c = .066 / 8 * 1.08; k = .0365; H.append(pbox((.0745, .0745, .018), (0, 0, .0345), 6))
    for side in range(4):
        for j in range(8):
            l = (.006 + .0085 * rng.integers(0, 3)) * ((2.0, 2.6, 2.3)[side - 1] if side else 1); u = (j - 3.5) * c * 1.09; x, y = {0: (u, -k), 1: (k, u), 2: (-u, k), 3: (-k, -u)}[side]; H.append(pbox((c * 1.09, .0050, l) if side % 2 == 0 else (.0050, c * 1.09, l), (x * .965, y * .965, .0255 - l / 2), 6))
    O += place(H, (0, -.002, .243), math.radians(8))
    # aiming pose measured from p07 and p01: near elbow out, both hands forward, a long bow canted across that side
    def limb(a, b, w=.0150): a, b = V(*a), V(*b); o = pbox((w, w, float(ln(b - a))), (0, 0, 0), 5); o.matrix_world = Matrix.Translation(Vector((a + b) / 2)) @ Vector(b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ o.matrix_world; return o
    O += [limb((-.060, .018, .168), (-.032, -.046, .194)), limb((.036, .002, .190), (-.004, -.060, .194))]
    grip, f, l = V(-.041, -.058, .188), V(-.15, -.943, .297), V(-.425, .333, .842); at = lambda t: grip + f * (-.031 * abs(t) ** 1.6) + l * (.073 * t); B = []
    for k in range(9): a, b = at(-1 + k * 2 / 9), at(-1 + (k + 1) * 2 / 9); B.append(limb_bow(a, b, .0098 if 2 < k < 6 else .0086))
    return O + B + paint([tube([at(-1), at(1)], .0009, atlas(), 6, 6)], 'black')
def limb_bow(a, b, w):
    """One stepped length of the bow, slightly overlapping its neighbours."""
    d = b - a; o = pbox((w, w, float(ln(d)) * 1.12), (0, 0, 0), 9); o.matrix_world = Matrix.Translation(Vector((a + b) / 2)) @ Vector(d).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ o.matrix_world; return o
def funko(head, hw=(.037, .032, .031), hz=.075):
    f = lambda p: sbox(p, (0, 0, hz), hw, .026); return f, paint([sdf(f, (-.045, -.04, hz - .037), (.045, .04, hz + .037), .0042, atlas())], head, .45)
def limbs(L, col, rough=.5): return paint([tube(p, r, atlas(), 10, 10) for p, r in L], col, rough)
def luffy():
    f, O = funko('skin'); O.append(wrap(f, .066, .050, 0, .072, 'luffy', -.04))
    # hair under a brimmed hat: dark crown, cream band, straw brim (p01, p07)
    hd = [(math.sin(a) * 1.0, -math.cos(a), -.10 - .25 * abs(math.sin(a * 3))) for a in np.linspace(-1.2, 1.2, 11)] + [(math.sin(a), -math.cos(a), -.55) for a in np.linspace(1.5, TAU - 1.5, 13)]; cap = sdf(lambda p: smax(sbox(p, (0, .002, .078), (.0395, .0345, .034), .027), -(p[..., 2] - .086 + .9 * np.maximum(p[..., 1] * -1 - .010, -.030) * -0.9), .003), (-.045, -.04, .04), (.045, .042, .116), .0045, atlas()); O += paint([cap], 'black', .5); _pm()
    O += paint([tube([(x, -.0315, .092), (x * 1.04, -.0365, .084), (x * 1.08 + .002, -.0355, .0735 + .004 * (i % 2))], [.0062, .0050, .0004], atlas(), 6, 7) for i, x in enumerate(np.linspace(-.028, .028, 8))], 'black', .5)
    O += paint([lathe([(0, .1000), (.056, .0985), (.0585, .1000), (.0560, .1018), (.036, .1040)], atlas(), 40)], 'straw', .6) + paint([lathe([(.0362, .1035), (.0360, .1120)], atlas(), 40)], 'cream', .6) + paint([lathe([(.0362, .1118), (.0350, .1240), (.0290, .1310), (.0140, .1335), (0, .1338)], atlas(), 40)], 'ink', .5)
    O += limbs([([(0, 0, .046), (0, 0, .034), (0, .001, .022)], [.0105, .0125, .0115])], 'red') + limbs([([(0, -.0085, .044), (0, -.0115, .034), (0, -.0105, .026)], [.0035, .0042, .0036])], 'skin') + limbs([([(0, 0, .024), (0, 0, .018)], [.0120, .0125])], 'denim')
    for s in (-1, 1): O += limbs([([(s * .0065, 0, .020), (s * .0085, 0, .0125)], [.0072, .0076])], 'denim') + limbs([([(s * .0085, 0, .0128), (s * .0085, 0, .0108)], .0080)], 'cream') + limbs([([(s * .0085, 0, .011), (s * .0090, 0, .003)], [.0046, .0044]), ([(s * .0110, 0, .042), (s * .0190, -.003, .033), (s * .0150, -.012, .030)], [.0048, .0042, .0044])], 'skin') + limbs([([(s * .0090, .003, .0018), (s * .0095, -.0095, .0018)], [.0058, .0056])], 'brown')
    O.append(cyl(.030, .0016, (0, 0, .0008), M('acrylic', '#dfe3ee', .1, glass=True), 32)); return O
def kakashi():
    f, O = funko('skin', (.0265, .0235, .0225), .056); O.append(wrap(f, .0500, .0420, 0, .054, 'kakashi', -.03)); _pm(); D = [(math.sin(a) * .75 + .35, -.25 + .5 * math.cos(a * 2), 1.0 + .35 * math.cos(a)) for a in np.linspace(-2.4, 2.4, 12)] + [(math.sin(a) + .3, math.cos(a), .45) for a in np.linspace(-1.9, 1.9, 9)] + [(math.sin(a), math.cos(a), 0.) for a in np.linspace(-1.5, 1.5, 7)]
    O += paint([sdf(lambda p: smax(sbox(p, (0, .003, .060), (.0282, .0245, .0235), .020), .066 - p[..., 2] - 1.1 * np.maximum(p[..., 1] + .012, 0), .002), (-.034, -.03, .03), (.034, .034, .09), .0034, atlas())], 'silver', .5) + spikes((0, .002, .062), .026, D, [.026, .030, .024, .032] * 7, .0078, 'silver', (.5, 0, .25))
    O += limbs([([(0, 0, .036), (0, 0, .026), (0, 0, .016)], [.0100, .0125, .0110]), *[([(s * .006, 0, .017), (s * .0085, -.001, .004)], [.0068, .0060]) for s in (-1, 1)], *[([(s * .0085, 0, .032), (s * .0170, -.004, .025), (s * .0130, -.012, .022)], [.0052, .0048, .0044]) for s in (-1, 1)]], 'navy') + limbs([([(0, -.004, .032), (0, -.004, .020)], [.0108, .0112])], 'slate') + limbs([([(s * .0085, .002, .002), (s * .0090, -.009, .002)], .0050) for s in (-1, 1)], 'black') + spikes((.014, .008, .028), .010, [(1, .3, .6), (1, 0, .1), (1, .5, -.3), (.6, .6, .9)], [.014, .016, .013, .012], .0050, 'black'); return O
def yuji():
    f, O = funko('skin', (.0360, .0310, .0300), .092); O.append(wrap(f, .064, .048, 0, .087, 'yuji', -.04)); _pm(); rng = np.random.default_rng(5); k = np.arange(60); ph = np.arccos(1 - 2 * (k + .5) / 60); th = k * 2.39996; D = np.stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph)], -1); D = D[(D[:, 2] > -.25) & ~((D[:, 1] < -.35) & (D[:, 2] < .50))]
    O += paint([sdf(lambda p: smax(sbox(p, (0, .004, .098), (.0375, .0325, .0300), .026), .108 - p[..., 2] - 1.3 * np.maximum(p[..., 1] + .018, 0), .003), (-.044, -.04, .06), (.044, .044, .134), .0045, atlas())], 'pink2', .55) + spikes((0, .003, .098), .036, D, rng.uniform(.016, .026, len(D)), .0100, 'pink', (.1, -.1, .5))
    O += limbs([([(0, .001, .062), (0, .001, .046), (0, .001, .030)], [.0125, .0165, .0150]), *[([(s * .0080, 0, .032), (s * .0105, 0, .006)], [.0088, .0080]) for s in (-1, 1)], *[([(s * .0130, 0, .056), (s * .0235, -.003, .044), (s * .0215, -.010, .034)], [.0066, .0060, .0056]) for s in (-1, 1)]], 'ink') + limbs([([(-.012, .006, .062), (0, -.0105, .059), (.012, .006, .062)], .0058)], 'red') + limbs([([(s * .0105, .003, .0030), (s * .0115, -.012, .0030)], .0066) for s in (-1, 1)], 'red'); return O
def trophy():
    """Golden football with half-flat panels and narrow seams, on a rough golden rock with a plaque (p01)."""
    gold = M('trophy_gold', '#eec04a', .20, .80); phi = (1 + 5 ** .5) / 2; I = np.array([p for a in (-1, 1) for b in (-phi, phi) for p in ((0, a, b), (a, b, 0), (b, 0, a))]); I /= np.linalg.norm(I[0]); H = np.array([I[i] + I[j] + I[k] for i in range(12) for j in range(i) for k in range(j) if min(I[i] @ I[j], I[j] @ I[k], I[i] @ I[k]) > .4]); H /= np.linalg.norm(H, axis=1, keepdims=True); N = np.vstack([I / 2.3274, H / 2.2673])
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); v = np.array([q.co[:] for q in me.vertices]); s = np.sort(v @ N.T, 1); g = (s[:, -1] - s[:, -2]) / .20; r = .072 * (1 + .55 * ((1 / 2.295) / s[:, -1] - 1)) * (1 - .030 * np.exp(-(g / .055) ** 2)); me.vertices.foreach_set('co', (v * r[:, None]).ravel()); ball = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(ball); me.materials.append(gold); me.uv_layers.new(name='UVMap'); ball['autouv'] = True; me.shade_smooth(); decimate(ball, .30); ball.location = (0, 0, .126); ball.rotation_euler = (.35, .2, .5); bpy.context.view_layer.update()
    rng = np.random.default_rng(2); C = rng.uniform(-1, 1, (46, 3)) * V(.072, .055, .032) + V(0, 0, .030); rr = rng.uniform(.012, .021, 46)
    def rock(p): d = np.full(p.shape[:-1], 9.); [d.__setitem__(..., np.minimum(d, (np.abs(p - c) @ V(.62, .55, .56)) - r)) for c, r in zip(C, rr)]; return smax(smin(d, sbox(p, (0, 0, .028), (.066, .048, .034), .012), .009), -p[..., 2], .001)
    return [ball, sdf(rock, (-.118, -.102, -.002), (.118, .102, .092), .0042, gold, 5200, 25), box((.052, .007, .017), (0, -.058, .040), M('trophy_plaque', '#b9862a', .3, 1.), .0015, 2, (math.radians(-12), 0, 0))]
def camera():
    """Black DSLR; brand not legible in the photographs, so none is shown."""
    blk = M('camera_body', '#111114', .62, nrm='leather_n', ns=.5); pl = M('headset_black', '#0c0c0f', .42); gl = M('lens_glass', '#0a0d1c', .04); O = [sdf(lambda p: smin(smin(sbox(p, (0, 0, .046), (.064, .026, .043), .010), sbox(p, (-.052, -.014, .043), (.014, .026, .040), .012), .006), smax(sbox(p, (.004, -.004, .094), (.026, .030, .022), .010), p[..., 2] - .112 + .25 * np.abs(p[..., 1]), .004), .006), (-.075, -.05, -.002), (.075, .04, .122), .0040, blk, 5200)]
    X = Matrix.Rotation(math.pi / 2, 4, 'X'); O += [lathe([(.036, .0), (.036, .012), (.0345, .014), (.0345, .030), (.0355, .032), (.0355, .052), (.0335, .054), (.0335, .062), (.0315, .064), (.0290, .062), (.0270, .052)], pl, 48, (.010, -.022, .047), rot=X), lathe([(.0275, .053), (.018, .0575), (0, .0595)], gl, 32, (.010, -.022, .047), rot=X)] + [box((.0011, .0011, .016), (.010 + .0357 * math.cos(a), -.022 - .042, .047 + .0357 * math.sin(a)), pl, 0, 1, (math.pi / 2, 0, 0)) for a in np.linspace(0, TAU, 44, endpoint=False)]
    O += [cyl(.0095, .009, (.043, 0, .0935), pl, 28), cyl(.0062, .006, (-.050, -.022, .0850), M('port_metal', '#9a9aa2', .3, 1.), 20), box((.020, .018, .004), (.004, .006, .1140), pl, .001), tube([(-.064, .0, .076), (-.080, -.01, .060), (-.084, -.028, .012), (-.060, -.048, .0025), (-.010, -.092, .0022), (.050, -.076, .0022), (.082, -.030, .010), (.078, -.004, .056), (.064, 0, .076)], .0036, M('elastic_black', '#0e0e11', .85, nrm='fabric_n', ns=.5), 6, 70, up=(0, 0, 1), sx=.35)]; return O
