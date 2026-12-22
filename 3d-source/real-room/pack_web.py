"""Turn bakes and source textures into web files: pack_web.py [lights] [surfaces]
Lightmaps: one greyscale WebP per layer, value = sqrt(light / scale), gaps filled so mip levels and filtering never pull in black."""
import io, json, os, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
R = '3d-source/real-room/out/'; T = 'public/textures/room/'; LAYERS = ('day', 'led', 'lamp'); GROUPS = ('shell', 'desk', 'shelf')      # chair and decor carry their light on vertices
# widest useful edge per surface texture; everything else is 512
SURF = dict(atlas=(4096, 2048, 1024), ace=(1024, 512), floor=(1024, 512), floor_n=(1024, 512), carbon=(512,), carbon_n=(512,), mat=(1024, 512), scarf=(1024, 512), crochet=(1024, 512), palette=(64,), pixels=(512,), canvas=(512,), geo=(256,), pages=(256,), plaster=(512,), fabric=(512,), fabric_n=(512,))
def put(im, name, **kw):
    """Write only what changed, and wait out a dev server that is reading the old file."""
    b = io.BytesIO(); im.save(b, 'WEBP', method=6, **kw); b = b.getvalue(); p = T + name
    if os.path.exists(p) and open(p, 'rb').read() == b: return
    for k in range(20):
        try: open(p, 'wb').write(b); return
        except OSError: time.sleep(.25)
    raise OSError(f'{p} stays locked')
def fill(a, m):
    """Push-pull: average downwards over covered texels, then fill holes from the coarser level."""
    if a.shape[0] <= 1 or m.all(): return a
    h, w = a.shape[0] // 2, a.shape[1] // 2; s = lambda x: x.reshape(h, 2, w, 2, -1).sum((1, 3)); c = s(m[..., None].astype(np.float32)); d = s(a * m[..., None]) / np.maximum(c, 1e-6); d = fill(d, c[..., 0] > 0); u = np.repeat(np.repeat(d, 2, 0), 2, 1); return np.where(m[..., None], a, u)
def light(g):
    # LED light above 8 is pure white on screen anyway; clipping there buys steps in the dark
    p = R + f'bake/{g}.npy'
    if not os.path.exists(p): return g, None
    a = np.load(p).astype(np.float32)[::-1]; m = a[..., 3] > 0; a = fill(np.maximum(a[..., :3], 0), m); n = a.shape[0]; S = {}
    for i, l in enumerate(LAYERS):
        k = min(max(float(np.percentile(a[..., i][m], 99.93)), 1e-4), 8. if l == 'led' else 1e9); S[l] = round(k, 5); v = np.sqrt(np.clip(a[..., i] / k, 0, 1)); rng = np.random.default_rng(i); v = np.clip(v * 255 + rng.random(v.shape) - rng.random(v.shape) * .999, 0, 255); im = Image.fromarray(v.round().astype(np.uint8), 'L'); e = n // 2 if l == 'lamp' and n >= 2048 else n
        for z in (2048, 1024, 512):
            if z <= e: put(im.resize((z, z), Image.LANCZOS if z < n else Image.NEAREST).convert('RGB'), f'{g}-{l}-{z}.webp', quality=96 if g == 'shell' and z >= 1024 else 88 if z >= 1024 else 84)
    return g, dict(sizes=[z for z in (512, 1024, 2048) if z <= n], scale=S, lamp=n // 2 if n >= 2048 else n)
def surface(n):
    im = Image.open(R + f't/{n}.png'); im = im if im.mode in ('RGB', 'RGBA') else im.convert('RGB'); full = max(im.size); Z = [z for z in SURF.get(n, (512,)) if z <= full] or [full]
    if im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] == 255: im = im.convert('RGB')
    for z in Z:
        k = z / full; j = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS) if k < 1 else im; lossless = n in ('palette', 'pixels'); put(j, f'surface-{n}-{z}.webp', lossless=lossless, quality=100 if lossless else 90 if n.endswith('_n') or n in ('atlas', 'ace') else 84, exact=True)
    return n, sorted(Z)
if __name__ == '__main__':
    what = sys.argv[1:] or ['lights', 'surfaces']
    with ProcessPoolExecutor(6) as ex:
        if 'lights' in what: json.dump({g: d for g, d in ex.map(light, GROUPS) if d}, open(R + 'lights.json', 'w'), indent=1)
        if 'surfaces' in what: json.dump(dict(ex.map(surface, json.load(open(R + 'lod0.json'))['textures'])), open(R + 'surfaces.json', 'w'), indent=1)
    size = sum(os.path.getsize(T + f) for f in os.listdir(T)); print('textures/room', len(os.listdir(T)), 'files', f'{size / 1e6:.1f} MB')
