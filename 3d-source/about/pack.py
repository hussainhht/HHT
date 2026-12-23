"""Turn the renders into what the website loads.

  python 3d-source/about/pack.py [outprefix=final] [shape]      (shape: only rooms.bin and shots.json)

public/about/<shot>-<light>.avif   the separate lights, cube-root encoded (SCALE below, undone in src/lib/about/glsl.ts)
public/about/rooms.bin          the shape of the room as seen from each shot: a light mesh, stored as the yes/no answers that
                                   split it, one distance per corner, and how far corners at the edge of a thing
                                   moved to sit exactly on that edge (decoded by src/lib/about/mesh.ts)
src/lib/about/shots.json           cameras, the monitor's corners, the size of each mesh
src/assets/about/<shot>-<mode>.jpg the developed stills, for visitors without the live scene and for the first paint"""
import glob, gzip, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from grade import mix
from shots_data import NAMES, ASPECT
SRC = '3d-source/about/out/' + (sys.argv[1] if len(sys.argv) > 1 else 'final'); OUT = 'public/about'; N = 512; SHAPE = 'shape' in sys.argv[2:]
TORN = 1.07      # the same number as in src/lib/about/mesh.ts
SCALE = dict(day=4., sun=8., led=8., glow=2., lamp=8.); WIDTH = dict(day=1920, sun=1440, led=1920, glow=1920, lamp=1440); QUALITY = dict(day=62, sun=55, led=64, glow=58, lamp=60)
find = lambda n: (glob.glob(f'{SRC}*/{n}') + [None])[0]

def bloom(x, amount):
    """The veil a lens puts around bright things."""
    k = x.shape[1] / 1920; hot = np.maximum(x - 1.2, 0); hot = np.minimum(hot, 12); return x + amount * sum(w * np.stack([gaussian_filter(hot[..., c], s * k) for c in range(3)], -1) for s, w in ((6, .5), (24, .3), (80, .2)))
WORDS = dict(desk=((.46, .62), (1.1, 1.2), (.52, .74)), wide=((.16, .26), (.68, .80), (.36, .50)))      # where words stand on the wall: comes in, goes out, ends below
def calm(led, across, out, down, top=.38):
    """Behind the words the glow of the strips gets a ceiling, so white text keeps 4.5:1 in every colour. The quiet parts of
    the wall stay as they are."""
    h, w = led.shape[:2]; v, u = np.mgrid[0:h, 0:w] / np.array([h, w]).reshape(2, 1, 1); s = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    m = s(*across, u) * (1 - s(*out, u)) * (1 - s(*down, v)); l = led @ np.array([.2126, .7152, .0722], np.float32); return (led * (1 - m * (1 - 1 / np.sqrt(1 + (l / top) ** 2)))[..., None]).astype(np.float32)
def rtin(z, limit):
    """Right-triangulated mesh of 1/z on a (N+1)² grid; 1/z is linear across any flat surface, so walls need two triangles."""
    E = np.zeros((N + 1, N + 1), np.float32); step = N
    levels = []
    while step > 1: levels.append(step); step //= 2
    def raise_(y, x, e): np.maximum.at(E, (y, x), e)
    for s in reversed(levels):        # finest first: a point carries the error of everything under it
        h = s // 2
        for kind in (1, 0):
            if kind:                  # points in the middle of an edge
                a = np.arange(0, N + 1, h); Y, X = np.meshgrid(a, a, indexing='ij'); on = ((Y // h) + (X // h)) % 2 == 1; Y, X = Y[on], X[on]; horiz = (X // h) % 2 == 1; y0, x0, y1, x1 = np.where(horiz, Y, Y - h), np.where(horiz, X - h, X), np.where(horiz, Y, Y + h), np.where(horiz, X + h, X); e = np.abs((z[y0, x0] + z[y1, x1]) / 2 - z[Y, X])
                if h > 1:
                    q = h // 2
                    for dy, dx in ((-q, -q), (-q, q), (q, -q), (q, q)):
                        yy, xx = Y + dy, X + dx; ok = (yy >= 0) & (yy <= N) & (xx >= 0) & (xx <= N); e = np.where(ok, np.maximum(e, E[np.clip(yy, 0, N), np.clip(xx, 0, N)]), e)
                raise_(Y, X, e)
            else:                     # centres of squares, split along alternating diagonals
                a = np.arange(h, N, s); Y, X = np.meshgrid(a, a, indexing='ij'); Y, X = Y.ravel(), X.ravel(); flip = ((Y // s) + (X // s)) % 2 == 1; a0 = np.where(flip, z[Y - h, np.clip(X + h, 0, N)], z[Y - h, X - h]); b0 = np.where(flip, z[np.clip(Y + h, 0, N), X - h], z[np.clip(Y + h, 0, N), np.clip(X + h, 0, N)]); e = np.abs((a0 + b0) / 2 - z[Y, X])
                for dy, dx in ((-h, 0), (h, 0), (0, -h), (0, h)): e = np.maximum(e, E[Y + dy, X + dx])
                raise_(Y, X, e)
    T, B = [], []; stack = [((0, 0), (N, N), (N, 0)), ((N, N), (0, 0), (0, N))]     # (x, y): long side a-b, right angle c
    while stack:
        a, b, c = stack.pop(); m = ((a[0] + b[0]) >> 1, (a[1] + b[1]) >> 1)
        small = abs(a[0] - c[0]) + abs(a[1] - c[1]) <= 1; split = not small and E[m[1], m[0]] > limit
        if not small: B.append(split)
        if split: stack += [(c, a, m), (b, c, m)]
        else: T.append((a, b, c))
    return np.array(T, np.int32), np.packbits(np.array(B, np.uint8))
def snap(Z, cross):
    """How far each corner beside an edge has to move to sit on it, in cells. The near side ends exactly there; the far side
    stops one pixel short, clear of the soft pixel between the two."""
    def side(axis, C):
        """The one edge a corner has along an axis: how far, is there one, is the corner on its near side."""
        z, c = (Z, C) if axis else (Z.T, C.T); ratio = np.maximum(z[:, 1:], z[:, :-1]) / np.minimum(z[:, 1:], z[:, :-1]) > TORN; no = np.zeros_like(z, bool)
        after, before, close_a, close_b, a, b = no.copy(), no.copy(), no.copy(), no.copy(), np.zeros_like(z), np.zeros_like(z)
        after[:, :-1] = ratio; before[:, 1:] = ratio; close_a[:, :-1] = z[:, :-1] < z[:, 1:]; close_b[:, 1:] = z[:, 1:] < z[:, :-1]; a[:, :-1] = np.nan_to_num(c[:, :-1]); b[:, 1:] = np.nan_to_num(c[:, :-1]) - 1
        first = after & (~before | (close_a & ~close_b)); second = before & (~after | (close_b & ~close_a)); edge = np.stack([np.where(first, a, np.where(second, b, 0)), first | second, np.where(first, close_a, close_b & second)]); edge[:, :, [0, -1]] = 0      # the rim of the picture stays a rim
        return edge if axis else edge.transpose(0, 2, 1)
    (x, hx, nx), (y, hy, ny) = side(1, cross[0]), side(0, cross[1]); hx, hy, nx, ny = hx > 0, hy > 0, nx > 0, ny > 0
    hy, hx = hy & ~(hx & nx & ~ny), hx & ~(hy & ny & ~nx); a, b = x * hx * (1920 / N), y * hy * (1200 / N); both = hx & hy; s = np.maximum(a * a + b * b, 1e-9)      # in pixels
    a, b = np.where(both, a * b * b / s, a), np.where(both, b * a * a / s, b); near = (hx & nx) | (hy & ny); k = np.where(near, 1, np.maximum(0, 1 - 1 / np.maximum(np.hypot(a, b), 1e-9))); return np.clip(a * k / (1920 / N), -1, 1), np.clip(b * k / (1200 / N), -1, 1)
def mesh(n):
    Z = np.load(find(f'{n}-grid.npy')); inv = 1 / np.maximum(Z, .02)
    T, bits = rtin(inv, inv.max() * .0035); K = T[..., 1] * (N + 1) + T[..., 0]; keys = np.unique(K); q = inv[keys // (N + 1), keys % (N + 1)]; top = round(float(q.max()), 5)
    assert len(keys) < 65536; steps = np.minimum(np.round(q / top * 65535), 65535).astype(np.int64); d = np.diff(steps, prepend=0).astype(np.uint16)      # each distance as the step from the one before
    D = np.zeros((N + 1) ** 2); D[keys] = (65535 / (np.maximum(steps, 1) * top)).astype(np.float32); z = D[K]; hem = np.unique(K[z.max(1) / z.min(1) > TORN])      # as the website will read them
    dx, dy = (np.round(m.ravel()[hem] * 7).astype(int) + 7 for m in snap(Z, np.load(find(f'{n}-cross.npy'))))
    return bits.tobytes() + (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes() + (dx * 16 + dy).astype(np.uint8).tobytes(), dict(bits=len(bits), corners=len(keys), hem=len(hem), triangles=len(T), near=top)
def project(P, g):
    v = np.asarray(P) - np.array(g['pos']); x, y, z = v @ np.array(g['right']), v @ np.array(g['up']), -(v @ np.array(g['back'])); return ((x / z / (2 * g['tan'])) + .5 - g['shift'][0], .5 - (y / z / (2 * g['tan']) - g['shift'][1]) * ASPECT, z)
SOFT = dict(reboot=4.2, tablet=3., name=4.)      # out of focus in these shots; the same numbers as in src/lib/about/room.ts
def on_monitor(img, picture, G, n):
    """Put a picture on the monitor of a developed still: in perspective, behind what stands in front of it, as blurred as the shot."""
    h, w = img.shape[:2]; m = G['monitor']; dst = np.array([project(m[k], G[n])[:2] for k in ('01', '11', '10', '00')]) * (w, h)
    if min(project(m[k], G[n])[2] for k in m) < .05: return img
    A = []
    for (x, y), (u, v) in zip(dst, ((0, 0), (1, 0), (1, 1), (0, 1))): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y, -u], [0, 0, 0, x, y, 1, -v * x, -v * y, -v]]
    H = np.linalg.svd(np.array(A))[2][-1].reshape(3, 3); yy, xx = np.mgrid[0:h, 0:w] + .5; q = np.stack([xx, yy, np.ones_like(xx)], -1) @ H.T; u, v = q[..., 0] / q[..., 2], q[..., 1] / q[..., 2]; inside = np.clip(np.minimum(np.minimum(u, 1 - u) * abs(dst[1, 0] - dst[0, 0]), np.minimum(v, 1 - v) * abs(dst[3, 1] - dst[0, 1])) + .5, 0, 1); inside[(u < 0) | (u > 1) | (v < 0) | (v > 1)] = 0
    Z = np.load(find(f'{n}-depth.npy')); zy, zx = np.mgrid[0:h, 0:w]; seen = map_coordinates(Z, [zy * (Z.shape[0] - 1) / (h - 1), zx * (Z.shape[1] - 1) / (w - 1)], order=1)
    a, b, c = (np.array(m[k]) for k in ('01', '11', '00')); flat = np.cross(b - a, c - a); g = G[n]; ray = (((xx / w - .5 + g['shift'][0]) * 2 * g['tan'])[..., None] * np.array(g['right']) + (((.5 - yy / h) / ASPECT + g['shift'][1]) * 2 * g['tan'])[..., None] * np.array(g['up']) - np.array(g['back']))
    far = ((a - np.array(g['pos'])) @ flat) / (ray @ flat); inside *= seen > far - .03
    spread = .55 * 2 ** SOFT[n] / 1280 if n in SOFT else 0; inside = gaussian_filter(inside.astype(np.float32), max(spread * abs(dst[1, 0] - dst[0, 0]), .8 if spread else .5)); picture = picture.convert('RGB').filter(ImageFilter.GaussianBlur(spread * picture.width)) if spread else picture
    p = np.asarray(picture.convert('RGB'), np.float32) / 255; c = np.stack([map_coordinates(p[..., k], [np.clip(v, 0, 1) * (p.shape[0] - 1), np.clip(u, 0, 1) * (p.shape[1] - 1)], order=1) for k in range(3)], -1); return img + (c - img) * inside[..., None]
def cover(im, aspect):
    w, h = im.size; k = min(w, h * aspect); return im.crop((round((w - k) / 2), round((h - k / aspect) / 2), round((w + k) / 2), round((h + k / aspect) / 2)))
TMP = '3d-source/about/out/png'
def shot(n, G):
    """Everything of one shot. Returns its shape and the pictures to encode."""
    jobs = []
    if not SHAPE:
        film = cover(Image.open('src/assets/films/spatial-network-wide.jpg'), .5995 / .3405)
        parts = {k: np.load(f).astype(np.float32) for k in SCALE if (f := find(f'{n}-{k}.npy'))}
        for k in parts:
            parts[k] = np.maximum(bloom(parts[k], dict(led=.10, glow=.03, lamp=.10, sun=.02).get(k, 0)) if k != 'day' else parts[k], 0)
            if k == 'led' and n in WORDS: parts[k] = calm(parts[k], *WORDS[n])
            e = np.cbrt(np.minimum(parts[k] / SCALE[k], 1)) * 255; e = np.clip(e + np.random.default_rng(1).random(e.shape) - .5, 0, 255); im = Image.fromarray(np.round(e).astype(np.uint8))
            if im.width > WIDTH[k]: im = im.resize((WIDTH[k], round(WIDTH[k] / ASPECT)), Image.LANCZOS)
            im.save(f'{TMP}/{n}-{k}.png', compress_level=1); jobs.append((f'{TMP}/{n}-{k}.png', f'{OUT}/{n}-{k}.avif', QUALITY[k]))
        for mode in ('night', 'day') + (('late', 'dark', 'dawn') if n == 'wide' else ()):
            Image.fromarray((on_monitor(mix(parts, mode), film, G, n) * 255 + .5).astype(np.uint8)).save(f'src/assets/about/{n}-{mode}.jpg', quality=93, subsampling=0)
    return *mesh(n), jobs
def main():
    G = {}; [G.update(json.load(open(f))) for f in glob.glob(f'{SRC}*/geometry.json')]; [os.makedirs(p, exist_ok=True) for p in (OUT, TMP, 'src/assets/about')]; blob, book = [], {}; at = 0; jobs = []
    with ProcessPoolExecutor(3) as pool:
        for n, (data, m, more) in zip(NAMES, pool.map(shot, NAMES, [G] * len(NAMES))): book[n] = dict(G[n], mesh=dict(m, at=at)); blob.append(data); at += len(data); jobs += more; print(n, m, flush=True)
    r = lambda x: [r(y) for y in x] if isinstance(x, list) else round(x, 5) if isinstance(x, float) else x
    with open(f'{OUT}/rooms.bin', 'wb') as f: f.write(gzip.compress(b''.join(blob), 9, mtime=0))
    json.dump(dict(aspect=ASPECT, grid=N, scale=SCALE, monitor=[r(G['monitor'][k]) for k in ('01', '11', '00', '10')], shots={n: {k: r(v) for k, v in s.items()} for n, s in book.items()}), open('src/lib/about/shots.json', 'w', newline='\n'), indent=1)
    if not SHAPE: json.dump(jobs, open(f'{TMP}/jobs.json', 'w'))
if __name__ == '__main__': main()
