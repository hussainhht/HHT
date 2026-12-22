"""PS5 Digital Edition with the owner's strap and stickers, HyperX headset, white DualSense and camouflage controller.
Sources: p02, p04, p05 (Reboot01 side), p14-p16 (opposite side). Local front is -y; the Reboot01 panel is -x."""
from kit import *
POS, RZ = (.735, 3.265, DZ), math.radians(-22); Z0, HT, DP = .014, .390, .130
def half(z): return np.interp(z, [0, .06, .14, .22, .30, .39], [.0400, .0362, .0345, .0360, .0400, .0455])
def skin(y, z):
    """Outer face of the white panel: waisted in height, collar flaring at the front top."""
    f = smooth(-.055, -DP, y); return half(z) + .0050 * f * smooth(.12, .39, z) - .0016 * np.sin(np.clip((y + DP) / (2 * DP), 0, 1) * np.pi) + .0012 * smooth(.09, DP, y)
def yr(z): c = lambda d, r: r - np.sqrt(np.clip(r * r - np.clip(r - d, 0, r) ** 2, 0, None)); lo, hi = z, HT - z; return -DP + .010 * (1 - z / HT) + c(lo, .012) + c(hi, .014), DP - .012 * (1 - z / HT) - c(lo, .016) - c(hi, .012)
def panel(sg, mat):
    k = np.linspace(0, 1, 44); z = np.sort(np.r_[HT * k, .013 * (1 - np.cos(np.linspace(.12, np.pi / 2, 9))), HT - .015 * (1 - np.cos(np.linspace(.12, np.pi / 2, 9)))]); z[0] += 1e-5; z[-1] -= 1e-5; u = np.linspace(0, 1, 40); u = .6 * u + .4 * .5 * (1 - np.cos(np.pi * u)); R = []
    for q in z:
        a, b = yr(q); y = lerp(a, b, u); e = min(1, math.sqrt(max(1 - (1 - min(q, HT - q) / .0013) ** 2, 0)) if min(q, HT - q) < .0013 else 1); t = .0026 * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 40, 0, 1)) * e; x = skin(y, q); o = np.stack([sg * x, y, 0 * y + q], -1); i = np.stack([sg * (x - t), y, 0 * y + q], -1)[::-1][1:-1]; R.append(np.vstack([o, i]))
    return grid(np.array(R), mat, None, cu=True, flip=sg > 0)
def band(y0, y1, z0, z1, sg, n=40):
    y = np.linspace(y0, y1, n); z = np.linspace(z0, z1, n); return np.stack([sg * (skin(np.clip(y, -DP, DP), z) + .0016), y, z], -1)
def text_on(P, side, w, name, a, b, off, mat, h=None):
    """Wrap an atlas graphic along part of a band; a..b are fractions of the band, left edge of the art at a."""
    r = RECT[name]; n = 24; p = np.stack([np.interp(np.linspace(a, b, n), np.linspace(0, 1, len(P)), P[:, i]) for i in range(3)], -1); G = np.stack([p + off - side * (h or w) / 2, p + off + side * (h or w) / 2]); u = np.linspace(r[0], r[2], n); return grid(G, mat, np.stack([np.stack([u, 0 * u + r[1]], -1), np.stack([u, 0 * u + r[3]], -1)]))
def console():
    white = M('ps5_white', '#e9e8ec', .46); gloss = M('ps5_gloss', '#08080b', .09); matt = M('ps5_black', '#101013', .5); amber = M('ps5_light', '#2a1c08', .5, emit='#ff9a2e', es=2.2); port = M('port_dark', '#030304', .6); mt = M('port_metal', '#9a9aa2', .3, 1.); el = M('elastic_black', '#0e0e11', .85, nrm='fabric_n', ns=.5); O = [panel(-1, white), panel(1, white)]
    # black core, following the panels with a constant shadow gap
    z = np.r_[.001, .004, np.linspace(.012, HT - .016, 40), HT - .008, HT - .0055]; R = []
    for q in z:
        a, b = yr(q); a += .013 + .004 * math.sin(q / HT * math.pi); b -= .010; w = float(half(q)) - .0052; e = .0 if .003 < q < HT - .007 else .004; th = np.linspace(0, TAU, 52, endpoint=False); c, s = np.cos(th), np.sin(th); R.append(np.stack([(w - e) * np.sign(c) * np.abs(c) ** .22, (a + b) / 2 + ((b - a) / 2 - e) * np.sign(s) * np.abs(s) ** .30, 0 * c + q], -1))
    core = grid(np.array(R), gloss, None, cu=True, sharp=40); bm = bmesh.new(); bm.from_mesh(core.data); bm.verts.ensure_lookup_table(); m = len(bm.verts); bm.faces.new([bm.verts[i] for i in range(52)]); bm.faces.new([bm.verts[m - 52 + i] for i in range(52)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(core.data); bm.free(); O.append(core)
    # status light: thin glow in the crevice beside the core (amber in p05/p14)
    zz = np.linspace(.185, .368, 26); L = []
    for sg in (-1, 1): L.append(tube(np.stack([sg * (skin(0 * zz - .108, zz) - .0042), np.array([yr(q)[0] + .0150 for q in zz]), zz], -1), .0011, amber, 6, 40))
    # front ports and power button
    fy = lambda q: yr(q)[0] + .013 + .004 * math.sin(q / HT * math.pi)
    O += [box((.0068, .003, .0148), (0, fy(.205), .205), mt, .0006, 1), box((.0046, .0034, .0126), (0, fy(.205) - .0002, .205), port, 0), box((.0044, .003, .0104), (0, fy(.176), .176), mt, .002, 3), box((.0026, .0034, .0084), (0, fy(.176) - .0002, .176), port, .0012, 2), box((.0044, .0030, .022), (0, fy(.082), .082), matt, .0018, 3)]
    # rear exhaust fins and connectors, top intake slats
    ry = yr(.2)[1] - .009
    for i in range(34): q = .105 + i * .0078; O.append(box((2 * (float(half(q)) - .011), .010, .0022), (0, ry + .004, q), matt, 0))
    O += [box((.054, .0035, .056), (0, ry + .001, .062), matt, .002), box((.018, .004, .011), (-.012, ry + .002, .075), port, .001, 1), box((.0148, .004, .0066), (.013, ry + .002, .082), port, .0004, 1), box((.0148, .004, .0066), (.013, ry + .002, .070), port, .0004, 1), box((.016, .004, .0065), (-.012, ry + .002, .055), port, .001, 1), box((.013, .004, .008), (.013, ry + .002, .052), port, .003, 2)]
    for i in range(16): y = -.030 + i * .0085; O.append(box((2 * (float(half(HT)) - .010), .0022, .006), (0, y, HT - .0055), matt, 0))
    # round stand with clamp
    O += [lathe([(0, 0), (.0785, 0), (.0800, .0014), (.0800, .0050), (.0770, .0078), (.050, .0100), (.044, .0135), (0, .0135)], matt, 64, (0, .004, -Z0)), box((.050, .030, .012), (0, .094, -.004), matt, .003), cyl(.0022, .001, (0, -.055, -.0055), mt, 12)]
    # elastic strap: tilted loop round the body plus the vertical loop under it (p04, p05, p14)
    zf, zr, sw = .052, .124, .030; l = band(-DP - .002, DP + .001, zf, zr, -1); rr = band(-DP - .002, DP + .001, zf, zr, 1); fx = np.linspace(-1, 1, 14)[1:-1]; fr = np.stack([fx * (half(zf) + .002), 0 * fx - DP - .0045 + .0035 * np.abs(fx) ** 4, 0 * fx + zf - .001], -1); rk = np.stack([-fx * (half(zr) + .002), 0 * fx + DP + .0025 - .003 * np.abs(fx) ** 4, 0 * fx + zr + .001], -1); loop = np.vstack([l[::-1], fr, rr, rk, l[-1:]])
    t = np.gradient(loop, axis=0); up = np.tile(V(0, 0, 1.), (len(loop), 1)); O.append(ribbon(loop, up, sw, .0018, el, 5, 7)); art = atlas(.6, True)
    d = rr[-1] - rr[0]; d /= np.linalg.norm(d); side = V(0, -d[2], d[1]); O.append(text_on(rr, side, sw, 'straptext', .40, .93, V(.0014, 0, 0), art, .0255))
    for sg in (-1, 1): q = np.linspace(.006, .094, 14); yb = .030; O.append(ribbon(np.stack([sg * (skin(0 * q + yb, q) + .0009), 0 * q + yb, q], -1), np.tile(V(0, 1., 0), (14, 1)), .022, .0014, el, 5, 5))
    O.append(ribbon(np.array([[x, .030, .004 - .006 * (1 - abs(x) / .04) ** .5] for x in np.linspace(-.0385, .0385, 13)]), np.tile(V(0, 1., 0), (13, 1)), .022, .0014, el, 5, 5))
    # stickers sit on the panel surface
    def stick(name, sg, yc, zc, w, roll=0.):
        r = RECT[name]; h = w / r[4]; u, v = np.meshgrid(np.linspace(-1, 1, 8), np.linspace(-1, 1, 8)); a, b = u * w / 2, v * h / 2; a, b = a * math.cos(roll) - b * math.sin(roll), a * math.sin(roll) + b * math.cos(roll); y = yc + (a if sg > 0 else -a); q = zc + b; return grid(np.stack([sg * (skin(y, q) + .0005), y, q], -1), art, np.stack([lerp(r[0], r[2], (u + 1) / 2), lerp(r[1], r[3], (v + 1) / 2)], -1))
    S = [stick('reboot', -1, -.076, .336, .088, math.radians(1.5)), stick('up', -1, -.090, .285, .043, math.radians(-3))]; R2 = [stick('medallion', 1, -.074, .328, .046, 0)]
    return O, L, S, R2
def headset():
    lea = M('headset_leather', '#0d0d10', .62, nrm='leather_n', ns=.5); blk = M('headset_black', '#0c0c0f', .42); red = M('hyperx_red', '#c4141f', .3, .55); braid = M('cable_braid', '#0b0b0e', .8); O = []; yc, zc, xo = .022, .277, .0435   # worn short: cups about 10 cm below the crown of the console (p14, p15)
    a = np.linspace(math.radians(14), math.radians(166), 60); P = np.stack([.0885 * np.cos(a), 0 * a, .362 + .074 * np.sin(a) ** .92], -1); th = np.interp(np.linspace(0, 1, 60), [0, .06, .5, .94, 1], [.0085, .0125, .0140, .0125, .0085]); O.append(tube(P[::4], th[::4], lea, 18, 70, up=(0, 1, 0), sx=1.12)); 
    # stitched seam along the crown and the plastic end caps where the metal arms emerge
    for sg in (-1, 1):
        e = P[0] if sg > 0 else P[-1]; O.append(box((.0185, .0335, .040), (e[0] - sg * .001, 0, e[2] - .008), blk, .0065, 3, (0, sg * math.radians(6), 0))); cx = sg * (float(skin(yc, zc)) + .001)
        X = Matrix.Rotation(sg * math.pi / 2, 4, 'Y'); O += [lathe([(.020, .000), (.036, .000), (.0425, .004), (.0445, .011), (.0425, .018), (.037, .0215)], lea, 44, (cx, 0, zc), sy=1.0, rot=Matrix.Scale(1.14, 4, (0, 0, 1)) @ X), lathe([(.037, .019), (.0425, .0205), (.0435, .025), (.0425, .033), (.038, .0415), (.030, .0465), (.018, .0490), (0, .0497)], blk, 48, (cx, 0, zc), rot=Matrix.Scale(1.14, 4, (0, 0, 1)) @ X)]
        xf = cx + sg * .0405; stem = np.array([(e[0], 0, e[2] - .022), (sg * .0905, 0, .351), (xf + sg * .002, 0, .3395)]); O.append(ribbon(spline(stem, 14), np.tile(V(0, 1., 0), (14, 1)), np.linspace(.013, .017, 14), .0032, red, 1, 5))
        for q in (-1, 1): p = spline([(xf + sg * .002, q * .002, .3420), (xf + sg * .0025, q * .018, .3365), (xf + sg * .001, q * .036, .321), (xf - sg * .002, q * .0455, .298), (xf - sg * .005, q * .0475, .277), (xf - sg * .007, q * .0465, .261)], 34); s = np.cross(np.gradient(p, axis=0), V(1., 0, 0)); O.append(ribbon(p, s, np.interp(np.linspace(0, 1, 34), [0, .2, .9, 1], [.013, .0095, .0085, .006]), .0032, red, 1, 5)); O.append(cyl(.0035, .003, (xf - sg * .0025, q * .0467, .265), blk, 14, rot=X))
        O.append(decal('hx', .030, .018, look((sg, 0, 0), at=(cx + sg * .0503, 0, zc - .003)), .4)); O.append(tube([(e[0] - sg * .004, .012, e[2] - .02), (sg * .083, .030, .350), (sg * .070, .026, .333), (cx + sg * .030, .018, .3265)], .0012, blk, 6))
    # braided lead tied round the crown, its tail hanging from the left cup
    h = np.linspace(0, 1, 60); ang = math.radians(58) + h * .30; r = .0195; tw = h * TAU * 3.2; ctr = np.stack([.0885 * np.cos(ang), 0 * h, .362 + .074 * np.sin(ang) ** .92], -1); nr = np.stack([np.cos(ang), 0 * h, np.sin(ang)], -1); O.append(tube(ctr + nr * (np.cos(tw) * r * .92)[:, None] + np.stack([0 * h, np.sin(tw) * r * 1.05, 0 * h], -1), .0021, braid, 6, 150))
    place(O, (0, yc, 0), 0, Matrix.Translation((0, 0, .40)) @ Matrix.Rotation(math.radians(3), 4, 'X') @ Matrix.Translation((0, 0, -.40))); return O
def body(p):
    x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1); b = sell(q, (0, .012, .030), (.074, .040, .0225)); b = smin(b, sbox(q, (0, .020, .031), (.052, .026, .0150), .012), .012); g = scap(q, (.054, .012, .029), (.0645, -.032, .021), .0255, .0195); g = smin(g, scap(q, (.0645, -.032, .021), (.0605, -.064, .0165), .0195, .0150), .008); return smin(b, g, .013)
def pad(shell, name, loc, rz, tilt=-6):
    ins = M('pad_black', '#0d0d11', .48); btn = M('pad_button', '#c9c9d2' if name == 'dualsense' else '#17171b', .25); gl = M('pad_glyph', '#77777f' if name == 'dualsense' else '#5d5d66', .4); O = []
    # black centre (sticks, lower bridge) set into the coloured shell, as on the real two-part housing
    cut = lambda p: smin(sbox(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), (0, -.024, .03), (.0425, .0255, .06), .012), scyl(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), (.0285, -.004, .03), .0165, .06), .006)
    lo, hi = (-.094, -.090, -.004), (.094, .062, .060)
    O.append(sdf(lambda p: smax(body(p), -cut(p), .0016), lo, hi, .0027, shell, 15000)); O.append(sdf(lambda p: body(p) + .0011, lo, hi, .0032, ins, 7000))
    zt = lambda x, y: next(z for z in np.arange(.062, .0, -.0003) if body(V(x, y, z)[None])[0] < 0)
    tp = sdf(lambda p: smax(sbox(p, (0, .0215, .05), (.0335, .0215, .02), .006), body(p) - .0016, .0014), (-.04, -.005, .03), (.04, .05, .062), .0016, shell, 2600); O.append(tp)
    for sg in (-1, 1):
        x, y = sg * .0285, -.004; z = zt(x, y); O += [lathe([(.0158, -.002), (.0158, .0012), (.0140, .0016), (.0118, -.001)], ins, 36, (x, y, z)), lathe([(0, .002), (.0068, .002), (.0062, .0085), (.0100, .0100), (.0124, .0112), (.0124, .0136), (.0112, .0146), (.0094, .0142), (.0086, .0128), (0, .0118)], ins, 36, (x, y, z - .001)), box((.0036, .0085, .0024), (sg * .0405, .034, zt(sg * .0405, .034)), btn, .0011, 2, (0, sg * .35, sg * -.25))]
        O.append(sdf(lambda p, sg=sg: smin(sbox(p, (sg * .0530, .0490, .0345), (.0165, .0068, .0050), .0045), sbox(p, (sg * .0540, .0505, .0205), (.0150, .0105, .0090), .0075), .001), (sg * .053 - .022, .034, .006), (sg * .053 + .022, .066, .044), .0021, ins, 1500))
    for i in range(4):
        a = i * math.pi / 2; x, y = -.0555 + math.cos(a) * .0088, .0205 + math.sin(a) * .0088; O.append(plate(.0095, .0080, .0032, .0022, (x, y, zt(x, y) + .0006), btn, .0008, (0, .14, a), 3)); x, y = .0555 + math.cos(a) * .0112, .0205 + math.sin(a) * .0112; z = zt(x, y) + .0006; O.append(cyl(.0052, .0030, (x, y, z), btn, 24, rot=Matrix.Rotation(.14, 4, 'Y'), e=.0009)); G = [(.0022 * math.cos(t), .0022 * math.sin(t), 0) for t in {0: np.linspace(0, TAU, 17), 1: np.linspace(math.pi / 2, math.pi / 2 + TAU, 4), 2: np.linspace(math.pi / 4, math.pi / 4 + TAU, 5), 3: ()}[i]]
        if G: O += place([tube([G[k], G[k + 1]], .00022, gl, 4, 2) for k in range(len(G) - 1)], (x, y, z + .0018), 0, Matrix.Rotation(.14, 4, 'Y'))
        else: O += place([box((.0044, .0005, .0004), (0, 0, 0), gl, 0, 1, (0, 0, s * math.pi / 4)) for s in (-1, 1)], (x, y, z + .0017), 0, Matrix.Rotation(.14, 4, 'Y'))
    z = zt(0, -.012); O += [plate(.0110, .0088, .0022, .0030, (0, -.012, z), btn, .0006, n=3), box((.0100, .0030, .0014), (0, -.022, zt(0, -.022)), btn, .0006, 1)]
    place(O, (*loc, DZ + .0035), rz, Matrix.Rotation(math.radians(tilt), 4, 'X')); return O
def build():
    O, L, S, R = console(); m = (POS[0], POS[1], DZ + Z0 + .0006)
    for g in (O, L, S, R): place(g, m, RZ)
    finish('ps5', O, 'desk', interact='ps5', rig='desk'); finish('ps5.light', L, 'desk', interact='ps5', rig='desk', emissive=True, detail=1); finish('reboot_sticker', S, 'desk', interact='reboot', rig='desk', lod=False); finish('ps5.sticker', R, 'desk', interact='ps5', rig='desk', lod=False)
    finish('headphones', place(headset(), m, RZ), 'desk', interact='headphones', rig='desk')
    finish('dualsense', pad(M('dualsense_white', '#e8e7ea', .40), 'dualsense', (.573, 3.375), math.radians(24)), 'desk', interact='controllers', rig='desk'); finish('camo_pad', pad(M('camo_shell', '#b0b0ba', .55, map='camo'), 'camo', (.572, 3.175), math.radians(-14)), 'desk', interact='controllers', rig='desk')
    # leads: white USB-C into the front port, console wiring dropping behind the desk, controller lead, headset tail
    w, k = M('cable_white', '#dcdae0', .45), M('cable_black', '#0d0d10', .5); c, s = math.cos(RZ), math.sin(RZ); g = lambda x, y, z: (POS[0] + c * x - s * y, POS[1] + s * x + c * y, DZ + Z0 + z); f = DZ + .003; fy = -.116; C = place([box((.0062, .017, .0098), (0, fy - .006, .176), w, .0024, 3)], m, RZ)
    C += [tube([g(0, fy - .014, .176), g(-.004, fy - .032, .160), g(-.012, fy - .040, .090), g(-.030, fy - .030, .012), (.612, 3.075, f), (.535, 3.10, f), (.487, 3.22, f), (.488, 3.42, f), (.56, 3.505, f), (.80, 3.512, f), (.955, 3.525, f)], .0021, w, 8, 150), place([tube([(0, 0, 0), (0, .02, 0)], .0036, k, 8, 4)], (.553, 3.245, DZ + .031), math.radians(14))[0], tube([(.548, 3.262, DZ + .031), (.530, 3.30, DZ + .008), (.500, 3.36, f), (.500, 3.45, f), (.60, 3.496, f), (.82, 3.500, f), (.952, 3.52, f)], .0017, k, 8, 100)]
    for i, (x, q, r) in enumerate(((-.012, .076, .0028), (-.012, .056, .0032), (.013, .083, .0021))): C += [place([box((.0165, .024, .010), (x, .124, q), k, .002, 2)], m, RZ)[0], tube([g(x, .134, q), g(x * .8, .160, q - .012), (.852 + i * .008, 3.455, DZ + .02), (.895 + i * .006, 3.49, DZ + .0045), (.952 + i * .008, 3.505, DZ + .0045), (.960 + i * .008, 3.52, DZ - .03)], r, k, 8, 60)]
    C.append(tube([g(-.0745, .022, .2315), g(-.0790, .022, .212), g(-.079, .023, .150), g(-.075, .040, .070), g(-.070, .075, .014), (.625, 3.405, f), (.68, 3.475, f), (.80, 3.488, f), (.948, 3.512, f)], .0020, M('cable_braid', '#0b0b0e', .8), 8, 110)); finish('cables.console', C, 'desk', rig='desk', detail=1)
def at(x, y, z): c, s = math.cos(RZ), math.sin(RZ); return (POS[0] + c * x - s * y, POS[1] + s * x + c * y, DZ + z)
VIEWS = {'reboot': (at(-.62, -.52, .52), at(0, 0, .19), 36), 'opp': (at(.72, -.22, .34), at(0, 0, .22), 36), 'rear': (at(.35, .66, .42), at(0, 0, .18), 38), 'pads': ((.40, 2.90, 1.10), (.58, 3.28, .77), 36)}
