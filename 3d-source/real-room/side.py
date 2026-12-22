"""Round white side table with the blue crochet cloth, pleated lamp and small belongings. Source: p10 (private), ai2-ai4.
Personal items visible in p10 are deliberately left out."""
from kit import *
TX, TY, TZ, TR = 2.250, 3.010, .560, .235; LX, LY = 2.300, 3.150
def table():
    wh = M('side_table_white', '#e4e1de', .40); O = [lathe([(0, TZ - .022), (TR - .008, TZ - .022), (TR, TZ - .016), (TR, TZ - .006), (TR - .006, TZ), (0, TZ)], wh, 72, (TX, TY, 0))]
    for i in range(3):
        a = i * TAU / 3 + .5; d = V(math.cos(a), math.sin(a), 0); o = V(TX, TY, 0); n = V(-d[1], d[0], 0)
        for s in (-1, 1): O.append(tube([o + d * .150 + n * s * .028 + V(0, 0, TZ - .022), o + d * .178 + n * s * .020 + V(0, 0, TZ * .5), o + d * .205 + n * s * .004 + V(0, 0, .008)], .0068, wh, 10, 14))
    O += [tube([(TX + .172 * math.cos(t), TY + .172 * math.sin(t), .275) for t in np.linspace(0, TAU, 25)], .0050, wh, 8, 72)]; finish('side_table', O, 'decor')
def cloth():
    """Square crochet cloth draped over the round top: flat inside the rim, folding down outside it."""
    m = M('crochet', '#808080', .95, map='crochet', nrm='crochet_n', ns=.8, alpha='mask'); S, n = .335, 120; a = np.linspace(-1, 1, n); U, Q = np.meshgrid(a, a); rot = math.radians(28); x, y = (U * S) * math.cos(rot) - (Q * S) * math.sin(rot), (U * S) * math.sin(rot) + (Q * S) * math.cos(rot); r = np.hypot(x, y) + 1e-9; th = np.arctan2(y, x); R = TR + .004; k = np.maximum(r - R, 0); b = .012; ar = np.minimum(k / b, math.pi / 2); drop = np.where(k < b * math.pi / 2, b * (1 - np.cos(ar)), b + k - b * math.pi / 2); out = np.where(k < b * math.pi / 2, b * np.sin(ar), b) ; w = .016 * np.sin(th * 9 + .6) * smooth(.0, .09, drop) + .006 * np.sin(th * 23) * smooth(.02, .1, drop); rr = np.where(r > R, R + out + w + .10 * drop * (.4 + .3 * np.sin(th * 4)), r); z = TZ + .0022 - drop + .0009 * np.sin(x * 90) * np.sin(y * 80)
    g = grid(np.stack([TX + rr * np.cos(th), TY + rr * np.sin(th), z], -1), m, np.stack([(U + 1) * .95, (Q + 1) * .95], -1)); O = [g]; ts = M('cloth_tassel', '#7fa6cf', .95)
    P = np.stack([TX + rr * np.cos(th), TY + rr * np.sin(th), z], -1)
    for i, j in ((0, 0), (0, -1), (-1, 0), (-1, -1)): c = P[i, j]; O += [tube([c + V(dx * .3, dy * .3, .004), c + V(dx * .8, dy * .8, -.016), c + V(dx, dy, -.036)], [.0016, .0022, .0012], ts, 5, 6) for dx, dy in ((.006 * math.cos(t), .006 * math.sin(t)) for t in np.linspace(0, TAU, 9)[:-1])]
    finish('table_cloth', O, 'decor')
def lamp():
    """Black sculpted stand (one broad neck that parts into two legs over a ring foot), pleated white shade, bulb showing beneath."""
    blk = M('lamp_black', '#17171a', .42); sh = M('lamp_shade', '#ece4d6', .85); z0 = TZ + .0036
    def body(p):
        x, y, z = np.abs(p[..., 0]), np.abs(p[..., 1]), p[..., 2]; k = np.clip(z / .262, 0, 1); w = np.interp(k, [0, .12, .30, .55, .82, 1], [.0790, .0660, .0500, .0370, .0290, .0270]); th = np.interp(k, [0, .2, 1], [.0170, .0140, .0120]); a = np.interp(k, [0, .12, .26, .36, .40], [.0560, .0430, .0190, .0020, -.02])
        q = smax(smax(x - w, y - th, .012), np.maximum(z - .264, -z), .003) + .0022 * np.exp(-(x / .0035) ** 2); q = smax(q, a - x, .008); r = np.hypot(p[..., 0], p[..., 1]); ring = smax(np.abs(r - .0700) - .0130, np.abs(z - .0065) - .0065, .006); return smin(q, ring, .012)
    O = place([sdf(body, (-.095, -.095, -.004), (.095, .095, .272), .0036, blk, 5200)], (LX, LY, z0), math.radians(-28))
    n = 72 * 6; t = np.linspace(0, TAU, n, endpoint=False); pl = .0032 * np.abs(((t * 72 / TAU) % 1) - .5) * 2; zs = V(.250, .254, .33, .41, .462, .466); rs = V(.0905, .0912, .0800, .0690, .0615, .0608); tilt = Matrix.Translation((LX, LY, z0 + .28)) @ Matrix.Rotation(math.radians(5), 4, 'Y') @ Matrix.Translation((0, 0, -.28)); G = np.stack([np.stack([(r - pl) * np.cos(t), (r - pl) * np.sin(t), 0 * t + z], -1) for r, z in zip(rs, zs)]); I = np.stack([np.stack([(r - pl - .0016) * np.cos(t), (r - pl - .0016) * np.sin(t), 0 * t + z], -1) for r, z in zip(rs, zs)]); S = [grid(G, sh, None, cu=True, sharp=50), grid(I, sh, None, cu=True, sharp=50, flip=True)]
    S += [tube([(r * math.cos(a), r * math.sin(a), z) for a in np.linspace(0, TAU, 25)], .0018, sh, 6, 90) for r, z in ((.0890, .251), (.0592, .465))]; cap = [cyl(.0150, .046, (0, 0, .288), blk, 24), lathe([(.0170, .262), (.0190, .266), (.0190, .272), (.0150, .276)], blk, 28)] + [tube([(0, 0, .455), (.058 * math.cos(a), .058 * math.sin(a), .464)], .0014, blk, 6, 4) for a in (0, TAU / 3, 2 * TAU / 3)] + [tube([(0, 0, .30), (0, 0, .455)], .0022, blk, 6, 4)]
    bulb = [lathe([(0, .372), (.010, .3705), (.0205, .360), (.0245, .346), (.0225, .332), (.0140, .318), (.0125, .308), (0, .308)], M('lamp_bulb', '#fff1dc', .3, emit='#ffd9a0', es=6.), 28)]
    for g in (S, cap, bulb): place(g, pre=tilt)
    C = [tube([(LX + .064, LY + .012, z0 + .006), (LX + .11, LY + .06, z0 + .003), (LX + .125, LY + .13, TZ - .10), (LX + .10, LY + .30, .05), (LX + .02, D - .03, .012), (LX - .20, D - .022, .012)], .0024, blk, 8, 60)]
    finish('lamp', O + cap + C, 'decor', interact='lamp'); finish('lamp.shade', S, 'decor', interact='lamp'); finish('lamp.bulb', bulb, 'decor', interact='lamp', emissive=True)
def things():
    z = TZ + .0036; jar = M('jar_brown', '#4a1f17', .22); wood = M('wood_slice', '#a9794c', .6); O = [lathe([(0, 0), (.0560, 0), (.0585, .003), (.0585, .008), (.0560, .0115), (0, .0115)], wood, 40, (TX - .075, TY - .085, z)), lathe([(0, .0), (.0400, 0), (.0430, .003), (.0430, .044), (.0405, .047), (0, .047)], jar, 48, (TX - .075, TY - .085, z + .0116)), lathe([(.0445, .046), (.0455, .048), (.0455, .064), (.0435, .067), (0, .0675)], M('jar_lid', '#3a1812', .3), 48, (TX - .075, TY - .085, z + .0116))]
    r = RECT['jar']; a = np.linspace(-1.95, 1.05, 30); R = .0433; G = np.array([[(TX - .075 + R * math.cos(t), TY - .085 + R * math.sin(t), z + .0116 + q) for t in a] for q in (.007, .039)]); UV = np.array([[(lerp(r[0], r[2], k), q) for k in np.linspace(0, 1, 30)] for q in (r[1], r[3])]); O.append(grid(G, atlas(.5), UV)); finish('jar', O, 'decor')
    c = paint([lathe([(0, 0), (.0460, 0), (.0470, .001), (.0470, .005), (.0460, .006), (0, .006)], atlas(), 44, (TX + .075, TY - .115, z))], 'cork', .9)
    # clay prayer tablet, plain because its inscription cannot be read in the photograph; beads curled beside it
    t = lathe([(0, 0), (.0225, 0), (.0240, .002), (.0240, .0085), (.0225, .0105), (.0185, .0098), (0, .0098)], M('turbah_clay', '#b39470', .92), 40, (TX - .160, TY + .035, z)); n = 34; q = spline([(-.145, .095, 0), (-.100, .125, 0), (-.045, .110, 0), (-.030, .070, 0), (-.070, .045, 0), (-.110, .055, 0), (-.140, .080, 0)], 200); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; B = [lathe([(0, -.0042), (.0030, -.0030), (.0042, 0), (.0030, .0030), (0, .0042)], atlas(), 10, (TX + np.interp(d, s, q[:, 0]), TY + np.interp(d, s, q[:, 1]), z + .0042)) for d in np.linspace(0, s[-1], n)]; paint(B, 'beads', .35); B += paint([tube([(TX - .145, TY + .095, z + .003), (TX - .165, TY + .108, z + .0025), (TX - .180, TY + .112, z + .0025)], [.0012, .0020, .0034], atlas(), 7)], 'beads', .8); finish('prayer_items', [t] + B, 'decor')
    h = paint([box((.050, .088, .012), (0, 0, .006), atlas(), .004, 2), box((.044, .070, .010), (0, .004, .034), atlas(), .004, 2, (.16, 0, 0))], 'red', .4) + paint([cyl(.0050, .020, (sx * .014, -.020, .020), atlas(), 14) for sx in (-1, 1)], 'silver', .3, 1.); finish('hole_punch', c + place(h, (TX + .110, TY + .010, z), math.radians(28)), 'decor')
def build(): table(); cloth(); lamp(); things()
VIEWS = {'all': ((1.35, 2.05, 1.30), (2.25, 3.04, .66), 34), 'top': ((1.90, 2.55, 1.10), (2.25, 3.03, .62), 40)}
