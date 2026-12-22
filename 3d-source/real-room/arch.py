"""Room shell, wardrobe, skirting, curtain and the wall art. Sources: p01, p02, p10, p13, ai1-ai4."""
from kit import *

def quad(a, b, c, d, mat, uv, n=1):
    A = [V(*q) for q in (a, b, c, d)]; s = np.linspace(0, 1, n + 1); P = np.array([[A[0] * (1 - u) * (1 - v) + A[1] * u * (1 - v) + A[2] * u * v + A[3] * (1 - u) * v for u in s] for v in s])
    return grid(P, mat, np.stack(np.meshgrid(s * uv[0], s * uv[1]), -1))
def build():
    wall = M('wall_paint', '#cfcad2', .82, map='plaster', nrm='plaster_n', ns=.07); ceil = M('ceiling_paint', '#e9e7ea', .9); tile = M('floor_tile', '#808080', .16, map='floor', nrm='floor_n', ns=.5)
    skirt = M('skirting_tile', '#a89c93', .3); grout = M('grout', '#7d756f', .8); O = []
    finish('floor', [quad((0, 0, 0), (W, 0, 0), (W, D, 0), (0, D, 0), tile, (W / 1.6, D / 1.6))], 'shell', lod=False)
    finish('wall_desk', [quad((0, D, 0), (W, D, 0), (W, D, H), (0, D, H), wall, (W * 1.1, H * 1.1))], 'shell', lod=False)
    finish('walls', [*[quad((0, a, c), (0, b, c), (0, b, e), (0, a, e), wall, ((b - a) * 1.1, (e - c) * 1.1)) for a, b, c, e in ((0, 1.0, 0, H), (2.765, D, 0, H), (1.0, 2.765, 2.36, H))], quad((W, D, 0), (W, 0, 0), (W, 0, H), (W, D, H), wall, (D * 1.1, H * 1.1)), quad((W, 0, 0), (0, 0, 0), (0, 0, H), (W, 0, H), wall, (W * 1.1, H * 1.1))], 'shell', lod=False)
    finish('ceiling', [quad((0, D, H), (W, D, H), (W, 0, H), (0, 0, H), ceil, (1, 1))], 'shell', lod=False)
    # tiled skirting: 0.40 m pieces with open grout joints, as along the desk wall in ai3/ai4
    def run(x0, y0, x1, y1):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); n = math.ceil(L / .4)
        for i in range(n):
            s, e = i * .4, min(L, (i + 1) * .4); m = (s + e) / 2; O.append(box((e - s - .003, .009, .078), (x0 + math.cos(a) * m, y0 + math.sin(a) * m, .039), skirt, .002, 1, (0, 0, a)))
        O.append(box((L, .005, .076), ((x0 + x1) / 2, (y0 + y1) / 2, .038), grout, 0, 1, (0, 0, a)))
    run(.31, D - .005, W, D - .005); run(W - .005, 0, W - .005, D); run(0, .005, W, .005); run(.005, 0, .005, 1.0); finish('skirting', O, 'shell', lod=False)

    # Wardrobe (p13 left edge, ai2-ai4): white carcass, black gloss doors, open black shelving, drawers with chrome pulls
    white = M('melamine_white', '#e6e3e2', .38); gloss = M('wardrobe_black_gloss', '#08080a', .07); inner = M('wardrobe_inner', '#25242b', .45); chrome = M('chrome', '#d6d6da', .14, 1.)
    y0, y1, dp, ht = 1.00, 2.765, .60, 2.36; t = .022; O = [box((dp, t, ht), (dp / 2, y1 - t / 2, ht / 2), white, .0015), box((dp, t, ht), (dp / 2, y0 + t / 2, ht / 2), white, .0015), box((dp, y1 - y0, t), (dp / 2, (y0 + y1) / 2, ht - t / 2), white, .0015), box((dp - .03, y1 - y0 - .01, .07), (dp / 2 - .02, (y0 + y1) / 2, .035), white, .001), box((.012, y1 - y0 - .04, ht - .1), (.012, (y0 + y1) / 2, ht / 2 + .03), inner, 0)]
    cols = np.linspace(y0 + t, y1 - t, 4)
    for c in cols[1:-1]: O.append(box((dp - .02, t, ht - .1), (dp / 2 - .01, c, ht / 2 + .03), white, .0012))
    a, b = cols[2] + t / 2, cols[3]     # bay next to the bookshelf: open shelves above two drawers
    for z in (.62, .98, 1.34, 1.70, 2.04): O.append(box((dp - .03, b - a, .02), (dp / 2 - .012, (a + b) / 2, z), white, .0012))
    O += [box((dp - .05, .004, ht - .75), (dp / 2 - .02, b - .003, ht / 2 + .28), inner, 0), box((dp - .05, .004, ht - .75), (dp / 2 - .02, a + .003, ht / 2 + .28), inner, 0)]
    for z in (.215, .46):
        O.append(box((.02, b - a - .008, .236), (dp - .008, (a + b) / 2, z), gloss, .002)); O.append(tube([(dp + .002, (a + b) / 2 - .075, z + .03), (dp + .024, (a + b) / 2 - .06, z + .03), (dp + .027, (a + b) / 2, z + .026), (dp + .024, (a + b) / 2 + .06, z + .03), (dp + .002, (a + b) / 2 + .075, z + .03)], .0045, chrome, 10))
    for i in (0, 1):
        a, b = cols[i] + (t / 2 if i else 0), cols[i + 1] - t / 2; O.append(box((.02, b - a - .006, ht - .11), (dp - .008, (a + b) / 2, ht / 2 + .028), gloss, .002)); hy = b - .06 if i == 0 else a + .06
        ring = [(dp + .012, hy + .045 * math.cos(k), 1.08 + .045 * math.sin(k)) for k in np.linspace(0, TAU, 13)]; O += [tube(ring, .004, chrome, 8, 48), cyl(.012, .012, (dp + .006, hy, 1.125), chrome, 20, rot=Matrix.Rotation(math.pi / 2, 4, 'Y'))]
    place(O, (.030 - dp, 0, 0)); finish('wardrobe', O, 'shell', lod=False, wn=True)

    # Curtain on the right wall (ai1 only): pleated heavy cloth
    cloth = M('curtain_cloth', '#6f6a68', .92, nrm='fabric_n', ns=.6); n, m = 420, 26; s = np.linspace(0, 1, n); z = np.linspace(.03, H - .06, m); rng = np.random.default_rng(4); ph = np.cumsum(.75 + .5 * rng.random(n)); ph *= 27 * TAU / ph[-1]
    P = np.zeros((m, n, 3))
    for i, zz in enumerate(z):
        k = zz / H; amp = .030 + .016 * (1 - k); P[i, :, 1] = lerp(1.30, D - .02, s) + .012 * np.sin(ph * 2 + 1.2) * (1 - .4 * k); P[i, :, 0] = W - .085 - amp * np.sin(ph + .25 * math.sin(zz * 2.2)) - .010 * np.sin(ph * .37 + zz); P[i, :, 2] = zz
    c = grid(P, cloth, flip=False); mod = c.modifiers.new('s', 'SOLIDIFY'); mod.thickness = .003; rail = box((.05, D - 1.26, .035), (W - .085, (1.28 + D) / 2, H - .045), M('rail', '#d9d7d8', .4), .004); finish('curtain', [c, rail], 'shell')

    # Portgas D. Ace canvas: the owner's own print, rectified from p02. 40 x 60 cm stretched canvas
    side = M('canvas_edge', '#0c0b10', .75); art = M('ace_print', '#808080', .55, map='ace', nrm='fabric_n', ns=.0); w, h, d = .42, .63, .032; cx, cz = DX + 1.02 + .21, 1.44 + h / 2
    fr = box((w, d, h), (cx, D - d / 2 - .003, cz), side, .004, 3); pr = decal('ace', w - .006, h - .006, look((0, -1, 0), at=(cx, D - d - .0036, cz)), mat=art, uv=(0, 0, 1, 1)); finish('ace_canvas', [fr, pr], 'shell', interact='artwork', lod=False)
VIEWS = {'wide': ((1.35, .35, 1.6), (1.2, 3.4, 1.0), 68), 'left': ((2.6, 1.6, 1.5), (.3, 2.2, 1.0), 60)}
