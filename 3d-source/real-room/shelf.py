"""White bookshelf, rebuilt shelf by shelf from p13 (whole), p01 (top, shelf 1-2) and p07 (shelf 1-3); shelf 4 from p07 and ai4.
P(a, d, z): a runs left to right along the shelf, d back from the front edge."""
from kit import *
from figures import *
X0, X1, Y0, Y1, HT, T = .012, .292, 2.780, 3.580, 2.02, .018; IN = Y1 - Y0 - 2 * T; Z = [1.60, 1.22, .84, .46, .08]     # board tops
def P(a, d, z): return (X1 - d, Y0 + T + a, z)
def put(objs, a, d, z, yaw=0., pre=None): return place(objs, P(a, d, z), math.pi / 2 + math.radians(yaw), pre)
def book(t, h, dp, col, spine=None, pages='offwhite', soft=False, rough=.55, front=None):
    """Spine looks along -y, left cover along -x."""
    c = .0012 if soft else .0026; pg = M('book_pages', '#cfc6b4', .9, map='pages'); O = [box((c, dp, h), (s * (t / 2 - c / 2), dp / 2, h / 2), atlas(), .0006, 1) for s in (-1, 1)] + [box((t, c, h), (0, c / 2, h / 2), atlas(), min(.0011, c * .45), 2)]; paint(O, col, rough); i = 0 if soft else .0030; O.append(box((t - 2 * c, dp - c - i, h - 2 * i), (0, c + (dp - c - i) / 2, h / 2), pg, 0))
    if spine: r = spine; O.append(mesh([(-t / 2, -.0003, 0), (t / 2, -.0003, 0), (t / 2, -.0003, h), (-t / 2, -.0003, h)], [(0, 1, 2, 3)], atlas(rough, True), [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]))
    if front: r = RECT[front]; O.append(mesh([(-t / 2 - .0003, dp, 0), (-t / 2 - .0003, 0, 0), (-t / 2 - .0003, 0, h), (-t / 2 - .0003, dp, h)], [(0, 1, 2, 3)], atlas(rough), [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]))
    return O
def lean(o, a, d, z, deg, t, yaw=0.):
    """Tip a book sideways about its lower corner; positive leans its head to the left."""
    s = -1 if deg > 0 else 1; return put(o, a, d, z, yaw, Matrix.Translation((s * t / 2, 0, 0)) @ Matrix.Rotation(-math.radians(deg), 4, 'Y') @ Matrix.Translation((-s * t / 2, 0, 0)))
def printed(size, col, names, rough=.45, r=.0012):
    """Carton with atlas faces: names maps (axis, sign) to a graphic."""
    x, y, z = size; O = paint([box(size, (0, y / 2, z / 2), atlas(), r, 2)], col, rough)
    for (ax, s), n in names.items():
        q = RECT[n]; uv = [(q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3])]; e = .0003
        c = {(1, -1): [(-x / 2, -e, 0), (x / 2, -e, 0), (x / 2, -e, z), (-x / 2, -e, z)], (0, 1): [(x / 2 + e, 0, 0), (x / 2 + e, y, 0), (x / 2 + e, y, z), (x / 2 + e, 0, z)], (0, -1): [(-x / 2 - e, y, 0), (-x / 2 - e, 0, 0), (-x / 2 - e, 0, z), (-x / 2 - e, y, z)]}[(ax, s)]; O.append(mesh(c, [(0, 1, 2, 3)], atlas(rough), uv))
    return O
def carcass():
    w = M('melamine_white', '#e6e3e2', .38); sc = M('screw', '#77777d', .3, 1.); cy, dp, cx = (Y0 + Y1) / 2, X1 - X0, (X0 + X1) / 2; O = [box((dp, T, HT), (cx, y, HT / 2), w, .0012) for y in (Y0 + T / 2, Y1 - T / 2)] + [box((dp - .004, IN, T), (cx - .002, cy, HT - T / 2 - .002), w, .0010), box((.005, IN, HT - .07), (X0 + .004, cy, HT / 2 + .03), w, 0), box((T, IN, .062), (X1 - .035, cy, .031), w, .0010)] + [box((dp - .006, IN, T), (cx - .003, cy, z - T / 2), w, .0010) for z in Z]
    O += [cyl(.0038, .0012, (x, Y0 - .0004, z), sc, 12, rot=Matrix.Rotation(math.pi / 2, 4, 'X')) for x in (X0 + .06, X1 - .06) for z in (HT - .011, Z[1] - T / 2, Z[3] - T / 2)]; finish('bookshelf', O, 'shelf', interact='bookshelf', lod=False)
def top():
    z = HT - .001; O = put(printed((.268, .018, .400), 'offwhite', {(1, -1): 'canvas'}, .7), .150, .215, z, 0, Matrix.Rotation(math.radians(-8), 4, 'X')); finish('painting', O, 'shelf', interact='bookshelf'); finish('trophy', put(trophy(), .118, .095, z, -6), 'shelf', interact='collectibles'); finish('fig_pink', put([*place(yuji(), pre=Matrix.Scale(1.16, 4))], .305, .080, z, -34), 'shelf', interact='collectibles')
    # Daniya perfume carrier: tapered paper bag, narrow side to the room, red rope handles
    w, d, h = .250, .122, .305; q, s = RECT['bagfront'], RECT['bagside']; B = []; t = .985; c = lambda x, y, k: (x * w / 2 * (t if k else 1), y * d / 2 * (1 if k else 1), h * k); fc = [((-1, -1), (1, -1), q), ((1, -1), (1, 1), s), ((1, 1), (-1, 1), q), ((-1, 1), (-1, -1), s)]
    for (a, b, r) in fc: B.append(mesh([c(*a, 0), c(*b, 0), c(*b, 1), c(*a, 1)], [(0, 1, 2, 3)], atlas(.38), [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]))
    ins = paint([box((w * .97, d * .97, .002), (0, 0, h - .030), atlas(), 0), *[box((w * .985, .0012, .030), (0, y * (d / 2 - .001), h - .0152), atlas(), 0) for y in (-1, 1)], *[box((.0012, d * .98, .030), (x * (w * .4925 - .001), 0, h - .0152), atlas(), 0) for x in (-1, 1)]], 'ink', .7); rope = paint([tube([(-.045, y * d / 2, h - .022), (-.044, y * (d / 2 + .010), h + .010), (-.020, y * (d / 2 + .012), h + .040), (.020, y * (d / 2 + .010), h + .038), (.044, y * (d / 2 + .010), h + .008), (.045, y * d / 2, h - .022)], .0026, atlas(), 8) for y in (-1, 1)], 'rope', .7); finish('daniya_bag', put(B + ins + rope, .505, .150, z, -52), 'shelf', interact='bookshelf')
    finish('watch_box', put(printed((.084, .060, .138), 'white', {(1, -1): 'watchbox'}, .35), .690, .060, z, -6), 'shelf', interact='bookshelf')
    # red team card hung over the front edge
    r = RECT['card']; w = .420; h = w / r[4]; n = 14; v = np.linspace(0, 1, n); s = v * h; zc = HT + .0015; f = .030; y = np.where(s > h - f, (s - h + f), -.0022 - .010 * (1 - s / h) ** 2); q = np.where(s > h - f, .0004, -(h - f - s)); u = np.linspace(-.5, .5, 9); G = np.array([[(x * w, yy + .003 * x * x * (qq < 0), qq) for x in u] for yy, qq in zip(y, q)]); UV = np.stack(np.meshgrid(lerp(r[0], r[2], u + .5), lerp(r[1], r[3], v)), -1); o = grid(G, atlas(.5), UV); b = paint([grid(G + V(0, .0009, -.0004), atlas(), None, flip=True)], 'offwhite', .8)
    lan = paint([ribbon(spline([(-.150, .030, .0030), (-.150, .002, .0030), (-.151, -.0065, -.010), (-.152, -.0100, -.070), (-.150, -.0125, -.150)], 24), np.tile(V(1., 0, 0), (24, 1)), .012, .0014, atlas(), 1, 5)], 'black', .8); finish('wain_card', place([o] + b + lan, P(.370, -.0005, zc), math.pi / 2), 'shelf', interact='wain', lod=False)
def shelf1():
    z = Z[0] + .0004; can = lambda r, h, col, lid=None, k=.70, ro=.4: paint([lathe([(0, 0), (r - .002, 0), (r, .002), (r, h * k), (r - .0008, h * k + .001)], atlas(), 44)], col, ro) + paint([lathe([(r - .0008, h * k), (r + .001, h * k + .001), (r + .001, h - .003), (r - .003, h), (0, h)], atlas(), 44)], lid or col, ro)
    O = put(can(.056, .225, 'white', 'skyblue', .66), .105, .175, z) + put(can(.046, .112, 'deepblue', None, .8), .052, .062, z) + put(paint([lathe([(0, 0), (.036, 0), (.038, .003), (.042, .180), (.040, .182), (.0385, .180), (.035, .03), (0, .03)], atlas(), 48)], 'red', .16), .292, .185, z); finish('shelf1_containers', O, 'shelf', interact='bookshelf')
    finish('creeper', put(creeper(), .205, .078, z, -14), 'shelf', interact='collectibles'); finish('luffy', put(place(luffy(), pre=Matrix.Scale(1.10, 4)), .345, .062, z, -10), 'shelf', interact='collectibles'); finish('kakashi', put(place(kakashi(), pre=Matrix.Scale(1.05, 4)), .432, .050, z, -18), 'shelf', interact='collectibles')
    bx = printed((.098, .052, .160), 'white', {}, .4) + paint([box((.0985, .0525, .100), (0, .026, .1085), atlas(), .0008, 1)], 'deepblue', .4) + paint([box((.0260, .0530, .150), (.0365, .026, .083), atlas(), .0008, 1), box((.018, .0004, .0060), (.0365, -.0009, .140), atlas(), 0), *[box((.014, .0004, .0016), (.0350, -.0009, .126 - i * .006), atlas(), 0) for i in range(5)]], 'white', .4); bx = bx[:2] + bx[2:]; paint(bx[-6:], 'blue', .4); finish('blue_box', put(bx, .450, .135, z, -4), 'shelf', interact='bookshelf')
    # framed calligraphy of the Divine Name, kept clear of everything but the white lead that lies before it
    w = .178; h = w / RECT['allah'][4]; F = put(printed((w, .010, h), 'maroon', {(1, -1): 'allah'}, .45), .625, .098, z, 2, Matrix.Rotation(math.radians(-11), 4, 'X')); finish('calligraphy', F, 'shelf', interact='calligraphy', lod=False)
    c = [tube([(-.050, 0, .003), (-.020, .010, .003), (.010, -.006, .003), (.040, .006, .003), (.052, -.006, .003), (.030, -.014, .003), (-.004, -.004, .0062), (-.030, -.012, .003)], .0016, atlas(), 8, 60), tube([(-.030, -.006, .0062), (-.012, -.007, .0068), (.004, -.006, .0062)], .0034, atlas(), 8, 8), box((.017, .009, .0058), (-.060, 0, .0032), atlas(), .0012), box((.014, .0085, .0052), (-.040, -.015, .003), atlas(), .0012)]; paint(c, 'white', .45); finish('white_lead', put(c, .610, .042, z), 'shelf', interact='bookshelf', detail=1)
def shelf2():
    z = Z[1] + .0004; O = []; g = RECT['bk_gilt']
    # two dark hardbacks leaning left, worn gilt on the spines
    O += lean(book(.032, .265, .190, 'navy', g), .098, .055, z, 21, .032) + lean(book(.036, .232, .175, 'ink', g), .152, .035, z, 27, .036); finish('skeleton', put(skeleton(), .296, .074, z, 32), 'shelf', interact='collectibles')
    a = .392
    for t, h, d, col, soft in ((.018, .215, .150, 'violet', True), (.024, .232, .165, 'black', False), (.010, .205, .140, 'white', True), (.007, .205, .140, 'red', True), (.017, .208, .145, 'offwhite', True), (.016, .205, .142, 'white', True)): O += put(book(t, h, d, col, soft=soft), a + t / 2, .045, z); a += t + .0010
    finish('books_shelf2', O, 'shelf', interact='bookshelf'); O = []; r = RECT['musashi']; e = np.array([0, .155, .292, .430, .570, .705, .848, 1.]); cols = ('offwhite', 'violet', 'blue', 'maroon', 'brick', 'deepblue', 'gold'); h = .205; tot = h * r[4]; a += .004
    for i in range(7): t = (e[i + 1] - e[i]) * tot; O += put(book(t - .0006, h, .145, cols[i], (lerp(r[0], r[2], e[i]), r[1], lerp(r[0], r[2], e[i + 1]), r[3]), soft=True, rough=.42), a + t / 2, .045 + .0012 * (i % 3), z); a += t
    finish('musashi', O, 'shelf', interact='musashi')
def shelf3():
    z = Z[2] + .0004; O = []; a = .006
    for t, h, d, col, soft in ((.016, .200, .160, 'charcoal', True), (.020, .225, .165, 'blue', True), (.012, .222, .160, 'paleblue', True), (.026, .230, .175, 'ink', False), (.028, .262, .190, 'charcoal', False)): O += put(book(t, h, d, col, RECT['bk_gilt'] if col == 'ink' else None, soft=soft), a + t / 2, .040, z); a += t + .0012
    w = .208; h = w / RECT['reading'][4]; O += put(printed((w, .014, h), 'ink', {(1, -1): 'reading'}, .28), .248, .150, z, -3, Matrix.Rotation(math.radians(-9), 4, 'X')); finish('books_shelf3', O, 'shelf', interact='bookshelf'); finish('camera', put(camera(), .262, .066, z, -14), 'shelf', interact='camera')
    # soft black pouch at the front left
    f = lambda p: smin(sell(p, (0, 0, .034), (.062, .040, .036)), sbox(p, (0, 0, .024), (.050, .032, .022), .018), .02) + .0012 * np.sin(p[..., 0] * 90 + 20 * p[..., 2]) * np.sin(p[..., 1] * 70); pc = sdf(lambda p: smax(f(p), -p[..., 2], .002), (-.075, -.055, -.002), (.075, .055, .08), .005, M('pouch', '#0f0f12', .85, nrm='fabric_n', ns=.6), 2200); finish('pouch', put([pc, tube([(-.050, -.030, .046), (-.02, -.036, .050), (.03, -.034, .050), (.052, -.022, .046)], .0016, M('port_metal', '#9a9aa2', .3, 1.), 6)], .118, .052, z, 12), 'shelf', interact='bookshelf')
    # the leaning run: white calligraphic cover first, then blue, orange, red and white spines, dark notebook
    O = lean(book(.010, .215, .1460, 'white', soft=True, front='bk_white_ar'), .372, .036, z, -16, .010, 26); a = .392
    for t, h, col, soft, g in ((.007, .212, 'deepblue', True, -16), (.012, .206, 'orange', True, -16), (.007, .222, 'red', True, -15), (.014, .222, 'offwhite', True, -15), (.010, .228, 'plum', True, -14), (.016, .225, 'charcoal', False, -12)): O += lean(book(t, h, .150, col, soft=soft), a + t / 2, .046, z, g, t, 6); a += t / math.cos(math.radians(g)) + .0010
    finish('books_leaning', O, 'shelf', interact='bookshelf'); O = []; a = .572
    # upright notebooks: black with a red-edged block, maroon lattice cover, white spiral, folder with index tabs
    O += put(book(.018, .240, .170, 'black', soft=True), a, .058, z); la = M('lattice_cover', '#808080', .6, map='geo'); b = book(.020, .275, .200, 'maroon', soft=True); O += put([*b, box((.0008, .198, .273), (-.0102, .100, .1375), la, 0), box((.0202, .0008, .273), (0, -.0003, .1375), la, 0)], a + .030, .040, z, 6); sp = book(.017, .272, .200, 'white', soft=True); sp += paint([tube([(-.0095, .004, q), (0, -.0065, q), (.0095, .004, q)], .0007, atlas(), 5, 8) for q in np.linspace(.008, .264, 34)], 'silver', .3); O += put(sp, a + .062, .030, z, 2); fo = book(.022, .262, .205, 'slate', soft=True); fo += paint([box((.012, .010, .020), (0, -.004, q), atlas(), .0006, 1) for q in (.190, .165, .105)], 'skyblue', .5) + paint([box((.012, .010, .018), (0, -.004, .136), atlas(), .0006, 1)], 'red', .5); O += put(fo, a + .098, .030, z); finish('notebooks', O, 'shelf', interact='bookshelf')
def shelf4():
    z = Z[3] + .0004; O = put(printed((.185, .070, .136), 'brick', {(1, -1): 'boxred'}, .5), .560, .070, z, -6) + put(printed((.165, .150, .165), 'ink', {(1, -1): 'boxblack', (0, -1): 'boxblack'}, .4), .150, .055, z, 4) + put(printed((.150, .140, .150), 'navy', {(1, -1): 'boxblue', (0, -1): 'boxblue'}, .4), .335, .060, z, -3); finish('shelf4_boxes', O, 'shelf', interact='bookshelf')
def strip():
    """LED tape down both front edges and swagged across the top, one emitter every 4 cm (p01, p07, p13)."""
    tape = M('led_tape', '#8f8a98', .45); glow = M('led_dot', '#efe6f5', .4, emit='#ffffff', es=26.); O, E = [], []; xl, xr = -T / 2, IN + T / 2; f = -.0014
    A = [P(.085, .030, HT + .001), P(.030, .004, HT + .001), P(xl + .004, f, HT - .010), P(xl, f, 1.94), P(xl - .001, f, 1.86), P(xl + .010, f - .001, 1.80), P(.030, .006, 1.73), P(.040, .003, 1.685), P(.018, .002, 1.63), P(xl, f, 1.585)] + [P(xl, f, q) for q in np.linspace(1.50, .86, 9)]
    B = [P(.200, .012, HT + .0014), P(.290, .002, HT + .0016), P(.345, -.006, HT - .002), P(.400, -.016, 1.950), P(.445, -.012, 1.860), P(.500, .010, 1.760), P(.560, .034, 1.705), P(.640, .034, 1.672), P(.710, .022, 1.668), P(.748, .006, 1.700), P(xr, f, 1.715), P(xr, f, 1.660)] + [P(xr, f, q) for q in np.linspace(1.58, .80, 11)]
    for Q in (A, B):
        n = 220; p = spline(Q, n); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.tile(V(1., 0, .25), (n, 1)); side = np.cross(up, t); side /= np.linalg.norm(side, axis=1, keepdims=True); O.append(ribbon(p[::2], side[::2], .0088, .0011, tape, 1, 3)); nr = np.cross(t, side); nr *= np.sign(nr[:, :1] + 1e-6)
        for d in np.arange(.02, s[-1], .040): c, u = (np.array([np.interp(d, s, A_[:, i]) for i in range(3)]) for A_ in (p, nr)); m = Matrix.Translation(c) @ look(u, (0, 0, 1)); q = lathe([(0, .0030), (.0022, .0024), (.0031, .0006), (.0031, 0)], glow, 8); q.matrix_world = m; E.append(q)
    finish('ledstrip', O, 'shelf', interact='remote', detail=1); finish('ledstrip.led', E, 'shelf', interact='remote', emissive=True, lod=False)
def build(): carcass(); top(); shelf1(); shelf2(); shelf3(); shelf4(); strip()
VIEWS = {'full': ((1.75, 2.72, 1.55), (.20, 3.18, 1.25), 58), 'top': ((1.05, 2.86, 2.05), (.22, 3.17, 1.93), 40), 's1': ((.98, 3.05, 1.78), (.22, 3.17, 1.68), 40), 's2': ((.95, 3.00, 1.42), (.22, 3.19, 1.34), 42), 's3': ((.98, 3.02, 1.12), (.22, 3.19, .96), 42), 'skel': ((.80, 2.98, 1.42), (.22, 3.10, 1.36), 26)}
