"""Second headset on its stand, cylindrical microphone and mouse. Sources: p04, p05 (mic), p06, p08, p11, p12 (headset), p06, ai2 (mouse)."""
from kit import *
TILT_B = 7        # cups lean in so that their lower edges almost meet the post (p12)
def headset_b():
    blk = M('hsb_shell', '#0d0d10', .38); mat = M('hsb_matt', '#0f0f12', .6); lea = M('headset_leather', '#0d0d10', .62, nrm='leather_n', ns=.5); mt = M('hsb_metal', '#7d7a84', .3, 1.); ring = M('hsb_mark', '#5b5764', .4, .4); O = [plate(.112, .112, .0060, .016, (0, 0, .0030), blk, .0016, n=6), decal('husain', .084, .084 / RECT['husain'][4], Matrix.Translation((.001, -.033, .0063)), .4), cyl(.0068, .266, (0, .004, .139), blk, 24), cyl(.0115, .006, (0, .004, .0085), blk, 24), sdf(lambda p: sbox(p, (0, .004, .275), (.040, .019, .0060), .0055), (-.05, -.03, .262), (.05, .04, .288), .003, blk)]
    a = np.linspace(math.radians(-2), math.radians(182), 26); arc = lambda rx, rz: np.stack([rx * np.cos(a), 0 * a, .180 + rz * np.abs(np.sin(a)) ** .92 * np.sign(np.sin(a))], -1)
    # wide moulded band, thick pad under the crown (p11), broad straight arms (p06, p08)
    O += [ribbon(spline(arc(.0960, .1185), 84), np.tile(V(0, 1., 0), (84, 1)), np.interp(np.linspace(0, 1, 84), [0, .25, .75, 1], [.036, .044, .044, .036]), .0100, blk, 1, 11, .0015), tube(arc(.0850, .1040)[4:-4], np.r_[.004, .0092, .0108, .0112, .0108, .0092, .004], lea, 16, 60, up=(0, 1, 0), sx=1.85)]
    for sg in (-1, 1):
        X = Matrix.Rotation(sg * math.pi / 2, 4, 'Y'); S = Matrix.Rotation(sg * math.radians(TILT_B), 4, 'Y') @ Matrix.Scale(1.10, 4, (0, 0, 1)) @ X; c = (sg * .0125, 0, .099); T = Matrix.Translation(c) @ S
        # arm: short blade with a rounded tip, then a slim bright-metal strap that sweeps in to the collar (p11, p12)
        O.append(sdf(lambda p, sg=sg: smax(sbox(p, (sg * .0940, 0, .180), (.0064, .0185, .024), .005), .160 + 26 * np.maximum(np.abs(p[..., 1]) - .004, 0) ** 2 - p[..., 2], .003), (sg * .0940 - .012, -.024, .152), (sg * .0940 + .012, .024, .208), .0026, blk)); y = spline([(sg * .0945, 0, .170), (sg * .0940, 0, .156), (sg * .0895, 0, .1465), (sg * .0800, 0, .1432), (sg * .0690, 0, .1455), (sg * .0610, 0, .1470)], 40); O.append(ribbon(y, np.tile(V(0, 1., 0), (40, 1)), np.interp(np.linspace(0, 1, 40), [0, .5, 1], [.013, .010, .016]), .0030, mt, 1, 9)); O.append(box((.0142, .0378, .0010), (sg * .0940, 0, .186), mt, 0))
        O += [lathe([(.021, .003), (.023, .000), (.038, .000), (.0455, .006), (.0475, .015), (.0450, .024), (.040, .0270)], lea, 48, c, rot=S), lathe([(.041, .0240), (.0462, .0258), (.0472, .034), (.0455, .044), (.0400, .0505), (.0385, .0512), (.0378, .0498), (.0370, .0498), (.0350, .0522), (.018, .0540), (0, .0545)], blk, 56, c, rot=S), lathe([(.021, .003), (.012, .010), (0, .010)], mat, 24, c, rot=S)]
        # collar hugging the upper half of the cup, meeting the arm on top; pivots front and back
        t = np.linspace(-.12, math.pi + .12, 40); ro = .0496; R = np.stack([-sg * ro * np.sin(t), ro * np.cos(t), 0 * t + .041], -1); Q = [tube(R, .0030, mt, 12, 60, up=(0, 0, 1), sx=1.0)]; Q += [tube(R + V(0, 0, -.007), .0040, blk, 10, 60, up=(0, 0, 1))]; Q += [cyl(.0042, .010, (0, q * .0482, .038), mt, 18, rot=Matrix.Rotation(math.pi / 2, 4, 'X')) for q in (-1, 1)]
        t = np.linspace(math.radians(70), math.radians(385), 26); L = [tube(np.stack([.0108 * np.cos(t), .0108 * np.sin(t), 0 * t], -1), .0013, ring, 6, 50), tube([(-.0050, -.0012, 0), (.0038, .0022, 0)], .0013, ring, 6, 4)]; place(L, pre=Matrix.Translation((0, 0, .0544)) @ Matrix.Rotation(math.pi / 2 * sg, 4, 'Z')); O += place(Q + L, pre=T)
    return O
def mic():
    """Axis along +z, capsule end up; laid down by the caller."""
    blk = M('mic_body', '#141418', .36, .55); dk = M('mic_dark', '#0a0a0c', .6); ms = M('mic_mesh', '#808080', .38, .35, map='mesh'); O = [lathe([(0, 0), (.0135, 0), (.0150, .0015), (.0150, .006), (.0195, .010), (.0208, .012), (.0208, .021), (.0198, .0225), (.0232, .0245), (.0245, .027), (.0245, .090), (.0232, .0915), (.0225, .0915)], blk, 56), lathe([(.0222, .090), (.0222, .1530)], ms, 48, uvs=(5.6, 2.6)), lathe([(.0222, .152), (.0245, .1525), (.0245, .1625), (.0235, .1640), (.0212, .1640), (.0205, .1625)], blk, 56), lathe([(.0208, .1622), (.013, .1636), (0, .1640)], ms, 40, uvs=(4, 1))]
    for i in range(40): a = i * TAU / 40; O.append(box((.0012, .0013, .0082), (.0209 * math.cos(a), .0209 * math.sin(a), .0165), dk, 0, 1, (0, 0, a)))
    for i in range(4):
        a = np.linspace(-.20, .20, 7) + i * TAU / 4 + .5; z = V(.088, .154); R = np.array([[(r * math.cos(t), r * math.sin(t), q) for t in s] for q in z for r, s in ((0, 0),)][:0]) if False else None; ro, ri = .0245, .0226; prof = [(ro * math.cos(t), ro * math.sin(t)) for t in a] + [(ri * math.cos(t), ri * math.sin(t)) for t in a[::-1]]; O.append(grid(np.array([[(x, y, q) for x, y in prof] for q in z]), blk, None, cu=True, sharp=35))
    # the small clip it rests on, and the lead
    O += [tube([(.0245 * math.cos(t), .0245 * math.sin(t), .058) for t in np.linspace(math.radians(200), math.radians(340), 9)], .0022, dk, 8, 24), box((.020, .004, .030), (0, -.0272, .058), dk, .0015)]; return O
def mouse():
    blk = M('mouse_black', '#101014', .40); gl = M('mouse_gloss', '#0a0a0c', .16); rb = M('rubber', '#0a0a0b', .8); f = lambda p: smax(smin(sell(p, (0, -.012, .006), (.0325, .052, .0335)), sell(p, (0, .024, .008), (.0305, .040, .0230)), .016), -(p[..., 2] - .0012), .002)
    seam = lambda p: smax(np.abs(p[..., 0]) - .0007, -(p[..., 1] - .002), .0005); g = lambda p: smax(f(p), -smax(seam(p), -(p[..., 2] - .016), .001), .0006); O = [sdf(g, (-.04, -.07, 0), (.04, .07, .045), .0021, blk, 14000)]
    O += [cyl(.0095, .0070, (0, .034, .0235), rb, 28, rot=Matrix.Rotation(math.pi / 2, 4, 'Y'), e=.0015), box((.0030, .019, .0056), (-.0302, .008, .0225), gl, .0014, 2, (0, -.35, .10)), box((.0030, .017, .0056), (-.0316, -.013, .0230), gl, .0014, 2, (0, -.35, .02))]; return O
def build():
    finish('headset_stand', place(headset_b(), (1.665, 3.255, DZ), math.radians(-10)), 'desk', interact='headphones', rig='desk')
    # microphone lies between the console and the laptop, capsule towards the front-left (p04, p05)
    a = V(.872, 3.120); d = V(-.40, -.917); m = look((d[0], d[1], 0), (0, 0, 1), (a[0], a[1], DZ + .0292)); o = mic(); place(o, pre=m); k = M('cable_black', '#0d0d10', .5); e = a - d * .02
    o += [tube([(*a, DZ + .029), (*e, DZ + .029)], .0042, k, 10, 4), tube([(*e, DZ + .029), (.892, 3.165, DZ + .018), (.885, 3.225, DZ + .0070), (.868, 3.33, DZ + .003), (.900, 3.44, DZ + .003), (.958, 3.515, DZ + .003)], .0022, k, 8, 60)]; finish('microphone', o, 'desk', interact='microphone', rig='desk')
    finish('mouse', place(mouse(), (1.552, 3.130, DZ + .0043), math.radians(6)), 'desk', rig='desk')
VIEWS = {'hsb': ((1.50, 2.72, 1.15), (1.655, 3.25, .90), 34), 'hsbside': ((2.10, 2.95, 1.05), (1.665, 3.25, .90), 34), 'mic': ((.62, 2.80, 1.02), (.84, 3.08, .77), 30), 'mouse': ((1.40, 2.80, .95), (1.545, 3.05, .765), 24)}
