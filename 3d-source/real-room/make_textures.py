"""Procedural PBR tiles and photo-extracted artwork for the real room.
  python 3d-source/real-room/make_textures.py [names]
Writes 3d-source/real-room/out/t/*.png. Photo sources stay in the git-ignored references folder.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from concurrent.futures import ProcessPoolExecutor
REF = '3d-source/references/private/real-room/original/'
AI = '3d-source/references/private/real-room/ai-organized/'
OUT = '3d-source/real-room/out/t/'
os.makedirs(OUT, exist_ok=True)

def save(n, a): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + n + '.png')
def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def noise(n, cells, seed, oct=4, ny=None):
    """Tileable fractal value noise."""
    ny = ny or n; rng = np.random.default_rng(seed); out = np.zeros((ny, n)); amp = 1; tot = 0
    for o in range(oct):
        c = cells * 2 ** o; g = rng.random((c, c)); x = np.arange(n) * c / n; y = np.arange(ny) * c / ny
        xi, yi = x.astype(int), y.astype(int); fx, fy = x - xi, y - yi; fx = fx * fx * (3 - 2 * fx); fy = (fy * fy * (3 - 2 * fy))[:, None]
        a = g[np.ix_(yi % c, xi % c)]; b = g[np.ix_(yi % c, (xi + 1) % c)]; d = g[np.ix_((yi + 1) % c, xi % c)]; e = g[np.ix_((yi + 1) % c, (xi + 1) % c)]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy); tot += amp; amp *= .5
    return out / tot
def normal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def tint(c, v): return hx(c) * v[..., None]
def grid(n, m=None): y, x = np.mgrid[0:(m or n), 0:n]; return x / n, y / (m or n)

def fabric():
    n = 512; x, y = grid(n); f = noise(n, 128, 1, 2); w = .5 + .25 * np.sin(2 * np.pi * 64 * x) * np.sin(2 * np.pi * 64 * y) + .5 * (f - .5)
    save('fabric_n', normal(w, 1.5)); v = .80 + .20 * noise(n, 6, 2) + .14 * (f - .5); save('fabric', np.repeat(v[..., None], 3, -1))
def carbon():
    # p04/p09: wavy stepped ribs pressed into a black laminate
    n = 512; x, y = grid(n); st = np.abs(((x * 16) % 1) - .5) * 2; ph = y * 16 + .42 * (np.floor(x * 32) % 2) + .12 * st
    r = np.abs((ph % 1) - .5) * 2; h = np.clip(r * 1.5 - .25, 0, 1) ** .8
    save('carbon_n', normal(h + .06 * noise(n, 64, 3, 2), 1.7)); v = .055 + .075 * h + .02 * noise(n, 8, 4); save('carbon', np.stack([v, v, v * 1.08], -1))
def floor():
    # 4 x 4 tiles of 0.40 m, off-white ceramic with faint veins and warm-grey grout
    n = 2048; x, y = grid(n); T = 4; tx, ty = np.floor(x * T), np.floor(y * T); rng = np.random.default_rng(5); lift = rng.random((T, T))[ty.astype(int), tx.astype(int)]
    base = noise(n, 5, 6, 6); vein = np.exp(-(np.abs(noise(n, 4, 7, 6) + .22 * (lift - .5) - .5) / .012) ** 2)
    a = tint('#e4dfd8', .95 + .05 * base + .03 * (lift - .5)) - vein[..., None] * np.array([.035, .04, .045])
    d = np.minimum(np.minimum((x * T) % 1, 1 - (x * T) % 1), np.minimum((y * T) % 1, 1 - (y * T) % 1)); g = 1 - np.clip((d - .0045) / .003, 0, 1)
    a = a * (1 - g[..., None]) + hx('#9a938c') * g[..., None]; save('floor', a)
    h = np.clip(d / .012, 0, 1) ** .5; save('floor_n', normal(h * 2.2 + .06 * noise(n, 6, 8), 1.2))
def plaster():
    n = 512; h = noise(n, 24, 9, 4); save('plaster_n', normal(h, 3.2)); v = .965 + .035 * noise(n, 3, 10); save('plaster', np.repeat(v[..., None], 3, -1))
def mat():
    # p03/p04/p09: slate cloth with torn violet-grey brush shapes, wordmark lower right
    w, m = 2048, 768; k = noise(2048, 5, 11, 6)[:m]; j = noise(2048, 9, 12, 6)[600:600 + m]; x, y = grid(w, m)
    s = np.clip((k + .35 * (np.sin(x * 9 + y * 3) * .5) - .5) * 26, 0, 1); t = np.clip((j - .52) * 30, 0, 1)
    a = tint('#211f2a', np.ones_like(k)) * (1 - s[..., None]) + tint('#4b4761', np.ones_like(k)) * s[..., None]; a = a * (1 - .55 * (t * s)[..., None]) + hx('#2b2836') * (.55 * t * s)[..., None]
    a *= (.92 + .16 * np.random.default_rng(1).random((m, w)))[..., None]
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); L = Image.open(OUT + '../g/devo.png').resize((330, 88), Image.LANCZOS); im.paste(Image.new('RGB', L.size, (226, 224, 232)), (1640, 634), L); im.save(OUT + 'mat.png')
def scarf():
    # p02: navy plush. One half carries grey right-angled steps, the other is grey with navy ones (steps about 12 cm tall)
    w, m = 512, 2048; x, y = grid(w, m); P = 5; f = noise(2048, 200, 14, 2)[:m, :w]; wob = (noise(2048, 24, 15, 2)[:m, :w] - .5) * .05; left = x < .5; u = np.where(left, x * 2, x * 2 - 1); v = (y * P + np.where(left, 0, .45) + wob) % 1
    e = lambda d: np.clip(d * 42 + .5, 0, 1); g = np.where(left, e(.66 * u - v) * e(v - .02), 1 - e(.60 * (1 - u) - v) * e(v - .02))
    a = hx('#141a35') * (1 - g[..., None]) + hx('#5b5963') * g[..., None]; a *= (.74 + .52 * f)[..., None]; save('scarf', a); save('scarf_n', normal(f, 3.4))
def crochet():
    # p10: open blue lace with a lighter border row
    n = 1024; x, y = grid(n); C = 10; r = np.floor(y * C); u = (x * C + .5 * (r % 2)) % 1 - .5; v = (y * C) % 1 - .5; d = np.sqrt((u * 1.05) ** 2 + (v * 1.0) ** 2)
    hole = np.clip((.37 + .05 * np.cos(6 * np.arctan2(v, u)) - d) * 30, 0, 1); th = .5 + .5 * np.sin(46 * np.arctan2(v, u) / 2 + 70 * d); k = noise(n, 8, 15)
    a = (hx('#24496b') * (1 - k[..., None]) + hx('#3f7fa6') * k[..., None]) * (.62 + .5 * th[..., None]); save('crochet', np.dstack([a, 1 - hole])); save('crochet_n', normal(th * (1 - hole) * .7 + (1 - hole), 1.5))
def camo():
    n = 512; a = np.zeros((n, n, 3)) + hx('#8d8c92')
    for c, s, t in (('#5d5c64', 20, .52), ('#33323a', 24, .57), ('#b9b8be', 28, .60)): a[noise(n, 4, s, 3) > t] = hx(c)
    save('camo', a)
def leather():
    n = 512; h = noise(n, 40, 30, 3); save('leather_n', normal(np.abs(h - .5) * 2, 2.6))
def mesh():
    # p04 microphone: woven steel mesh
    n = 256; x, y = grid(n); a = (x + y) * 8; b = (x - y) * 8; h = np.maximum(np.abs(np.cos(np.pi * a)) ** 3, np.abs(np.cos(np.pi * b)) ** 3)
    save('mesh', np.repeat((.03 + .42 * np.clip(h - .35, 0, 1))[..., None], 3, -1)); save('mesh_n', normal(h, 1.6))
def pages():
    n = 256; rng = np.random.default_rng(3); v = .80 + .2 * rng.random(n); save('pages', np.repeat((v[:, None] * np.ones(n))[..., None], 3, -1) * hx('#efe6d6'))
def geo():
    # p07/p13 patterned notebook: maroon lattice
    n = 512; x, y = grid(n); C = 5; d = np.full((n, n), 9.)
    for ox, oy in ((0, 0), (.5, .5)):
        u = (x * C + ox) % 1 - .5; v = (y * C + oy) % 1 - .5; d = np.minimum(d, np.abs(np.maximum(np.abs(u), np.abs(v)) - .38)); d = np.minimum(d, np.abs((np.abs(u) + np.abs(v)) - .5))
    l = np.clip((.03 - d) * 60, 0, 1)[..., None]; save('geo', hx('#6b2f45') * (1 - l) + hx('#c9a8ae') * l)

def persp(im, quad, size):
    """quad: TL, TR, BR, BL in source pixels."""
    w, h = size; A = []; B = []
    for (u, v), (x, y) in zip(((0, 0), (w, 0), (w, h), (0, h)), quad): A += [[u, v, 1, 0, 0, 0, -x * u, -x * v], [0, 0, 0, u, v, 1, -y * u, -y * v]]; B += [x, y]
    return im.transform(size, Image.PERSPECTIVE, tuple(np.linalg.solve(np.array(A, float), np.array(B, float))), Image.BICUBIC)
def grade(im, white, gamma=1.0, sat=1.0, lo=0.0):
    """Divide out the coloured light using a surface known to be neutral, then set contrast."""
    a = (np.asarray(im.convert('RGB')) / 255.) ** 2.2; w = (np.array(white) / 255.) ** 2.2; a = a / w * w.max() * .92; a = np.clip(a - lo, 0, 1) ** (1 / 2.2 * gamma)
    g = a.mean(-1, keepdims=True); return np.clip(g + (a - g) * sat, 0, 1)
def clean(a, up=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); im = im.filter(ImageFilter.MedianFilter(3)); return im.filter(ImageFilter.UnsharpMask(3, 110, 2))
def ace():
    im = Image.open(REF + 'p02-chair-front.jpg').convert('RGB'); a = persp(im, ((649, 168), (906, 156), (893, 540), (651, 551)), (1024, 1536))
    wall = np.asarray(im.crop((560, 200, 640, 500))).reshape(-1, 3).mean(0); a = grade(a, wall * .55 + wall.mean() * .45, 1.06, 1.18, .004); a = np.clip(np.asarray(a, dtype=np.float32) * (1. if np.asarray(a).max() > 2 else 255.) * 1.30 + 4, 0, 255) / 255.; clean(a).save(OUT + 'ace.png'); print('ace wall ref', wall.round())
def canvas():
    # Only the upper right of this painting is visible behind the trophy (p01): violet washes and a red heart.
    w, m = 512, 768; k = noise(768, 4, 41, 5)[:m, :w]; j = noise(768, 3, 42, 4)[:m, :w]; x, y = grid(w, m)
    a = hx('#8d7f9f') * (1 - k[..., None]) + hx('#c79aa6') * k[..., None]; a = a * (1 - .5 * j[..., None]) + hx('#5b5a86') * .5 * j[..., None]
    u = (x - .56) * 2.6; v = (.50 - y) * 3.6; heart = (u * u + v * v - .16) ** 3 - u * u * v ** 3 * .9; h = np.clip(-heart * 900 + .5, 0, 1)[..., None]; a = a * (1 - .85 * h) + hx('#a3283a') * .85 * h
    save('canvas', a * (.9 + .2 * noise(768, 90, 43, 2)[:m, :w])[..., None])
def photobooks():
    """Unreadable covers keep their photographed marks as ink on paper; nothing is relettered."""
    im = persp(Image.open(REF + 'p07-shelf-mid.jpg').convert('L'), ((478, 1000), (546, 1040), (528, 1130), (456, 1098)), (420, 620)).filter(ImageFilter.GaussianBlur(3)); g = np.asarray(im) / 255.
    # illegible in every photograph: only the position and mass of the two brush lines is traced (p13), no wording is supplied
    w, h = 440, 648; r = persp(Image.open(REF + 'p13-shelf-full.jpg').convert('L'), ((457, 1070), (519, 1101), (498, 1238), (436, 1210)), (w, h)); a = np.asarray(r.filter(ImageFilter.GaussianBlur(5)), float) / 255.; bg = np.asarray(r.filter(ImageFilter.GaussianBlur(52)), float) / 255.; x, y = grid(w, h); k = np.clip((bg - a - .012) * 26, 0, 1); k = k * k * (3 - 2 * k) * smoothstep(.10, .18, x) * smoothstep(.92, .84, x) * smoothstep(.16, .22, y) * smoothstep(.56, .50, y); save('bk_white_ar', hx('#dcd7d8') * (1 - .85 * k[..., None]) + hx('#2c2833') * .85 * k[..., None])
    # gilt on the dark hardbacks (p07): a worn column of short brush strokes and dots, deliberately not letters
    rng = np.random.default_rng(44); im = Image.new('L', (600, 2800), 0); d = ImageDraw.Draw(im); y0 = 330
    while y0 < 2460:
        n = rng.integers(3, 6); L = rng.uniform(150, 260)
        for k in range(n):
            cx, cy = 300 + rng.uniform(-70, 70), y0 + L * (k + .5) / n; r = rng.uniform(26, 58); a = rng.uniform(0, 360); w = int(rng.uniform(13, 20)); d.arc((cx - r, cy - r * 1.25, cx + r, cy + r * 1.25), a, a + rng.uniform(110, 230), fill=255, width=w)
            if rng.random() < .55: q = rng.uniform(8, 12); u, v = cx + rng.uniform(-70, 70), cy + rng.uniform(-30, 30); d.ellipse((u - q, v - q, u + q, v + q), fill=255)
        d.line([(300 + rng.uniform(-40, 40), y0), (300 + rng.uniform(-40, 40), y0 + L)], fill=255, width=11); y0 += L + rng.uniform(40, 95)
    k = np.asarray(im.filter(ImageFilter.GaussianBlur(3)).resize((150, 700), Image.LANCZOS), float) / 255.; mark = k * np.clip((noise(700, 34, 45, 3)[:, :150] - .36) * 7, .12, 1)
    save('bk_gilt', hx('#17161f') * (1 - .75 * mark[..., None]) + hx('#b4adb2') * .75 * mark[..., None])
def ink(im, big, k, gain):
    """Printed strokes as a crisp mask: local contrast on an upscaled, smoothed photograph."""
    g = np.asarray(im.filter(ImageFilter.GaussianBlur(3.2)), float) / 255.; bg = np.asarray(im.filter(ImageFilter.GaussianBlur(big)), float) / 255.; sd = np.sqrt(np.asarray(Image.fromarray(((g - bg) ** 2 * 255 * 16).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(big)), float) / 255 / 16) + .012
    return np.clip(((g - bg) / sd - k) * gain, 0, 1)
def medallion():
    # p15: black lobed sticker, "ma'a al-Husayn abadan". Lettering is lifted from the photograph, never retyped.
    k = 1.0; im = Image.open(REF + 'p15-sticker-medallion.png').convert('RGB').crop((265, 455, 505, 730)); im = Image.fromarray(np.asarray(im).astype(float).dot([.6, .2, .2]).clip(0, 255).astype(np.uint8)).resize((960, 1100), Image.LANCZOS); e = 960 / 654
    # outline: ogee tip and five scallops a side, squared up from the photograph's perspective
    K = [(0, 30, -.10), (58, 98, .20), (190, 192, .17), (272, 372, .17), (204, 560, .17), (100, 652, .15), (0, 700, 0)]; H = []
    for (x0, y0, b), (x1, y1, _) in zip(K, K[1:]): u = np.linspace(0, 1, 24, endpoint=False); d = 4 * u * (1 - u) * b; H += list(zip(x0 + (x1 - x0) * u + (y1 - y0) * d, y0 + (y1 - y0) * u - (x1 - x0) * d))
    P = np.array([(324 + a, b) for a, b in H] + [(324, 700)] + [(324 - a, b) for a, b in H[:0:-1]], float) * e
    def poly(q): o = Image.new('L', (960, 1100), 0); ImageDraw.Draw(o).polygon([tuple(v) for v in q], fill=255); return np.asarray(o.filter(ImageFilter.GaussianBlur(4)), float) / 255.
    c = P.mean(0); out = np.clip((poly(P) - .5) * 6 + .5, 0, 1); inn = np.clip((poly(c + (P - c) * .955) - .5) * 6 + .5, 0, 1); x, y = np.meshgrid(np.arange(960) / e, np.arange(1100) / e); box = smoothstep(128, 140, x) * smoothstep(514, 502, x) * smoothstep(236, 246, y) * smoothstep(582, 572, y); t = ink(im, 46, .30, 3.2) * box; t = np.where(((x < 152) & ((y < 330) | (y > 478))) | ((y > 548) & (x < 352)) | ((y < 262) & (x < 212)) | ((y > 440) & (y < 470) & (x > 330) & (x < 372)), 0, t)
    dots = (np.cos(x / 654 * 2 * np.pi * 9) * np.cos(y / 654 * 2 * np.pi * 9)) ** 6 * inn * (1 - box) * .10; v = .045 + dots + .05 * (out - inn) * 4; a = np.dstack([v, v, v * 1.05]) * (1 - t[..., None]) + np.array([.90, .89, .91]) * t[..., None]; save('medallion', np.dstack([a, out]))
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def straptext():
    # p16: white lettering on the retaining strap, "Husayn amiri wa ni'ma al-amir", lifted from the photograph
    im = Image.open(REF + 'p16-strap-text.png').convert('RGB'); f = lambda x, y: (250 + x / 1.474, 320 + y / 1.473); a = np.asarray(im).astype(float); g = a.dot([.55, .25, .2]); Y, X = np.mgrid[0:im.height, 0:im.width]
    (x0, y0), (x1, y1) = f(0, 362), f(380, 238); g = np.where((Y > y0 + (X - x0) * (y1 - y0) / (x1 - x0) - 2) & (X < x1), 12, g); w, h = 1760, 316
    r = persp(Image.fromarray(g.clip(0, 255).astype(np.uint8)), (f(24, 236), f(788, -12), f(800, 122), f(42, 368)), (w, h)); x, y = grid(w, h); t = ink(r, 40, .45, 2.6) * smoothstep(.0, .015, x) * smoothstep(1, .985, x) * smoothstep(.02, .08, y) * smoothstep(.99, .93, y); t = np.where(((x > .43) & (x < .735) & (y < .255)) | ((x > .855) & (y < .10)) | (x > .966) & (y < .40), 0, t); save('straptext', np.dstack([np.full_like(t, .93)] * 3 + [t]))

def palette():
    import palette as P; a = np.zeros((64, 64, 3))
    for i, c in enumerate(P.C.values()): y, x = divmod(i, P.N); a[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = [int(c[k:k + 2], 16) / 255 for k in (1, 3, 5)]
    save('palette', a)
def pixels():
    # 8x8-texel tiles for the Minecraft pieces, 8 tiles per row: 0 creeper face 1 side 2 top 3 skull 4 skull side 5 bone 6 helmet 7 base 8 pedestal 9 bow
    rng = np.random.default_rng(11); hx = lambda *c: np.array([[int(k[i:i + 2], 16) / 255 for i in (1, 3, 5)] for k in c]); T = np.zeros((2, 8, 8, 8, 3)); pick = lambda pal, p=None: pal[rng.choice(len(pal), (8, 8), p=p)]
    cr = hx('#a7b596', '#8c9f7a', '#6f7f58', '#bcc6ae', '#5b6646', '#9aab88'); D, K = hx('#15161a')[0], hx('#c9b8b0')[0]; f = pick(cr)
    for r, row in enumerate(('........', '........', '.##..##.', '.##..##.', '...##...', '..####..', '..####..', '..#oo#..')):
        for c, ch in enumerate(row):
            if ch != '.': f[r, c] = D if ch == '#' else K
    T[0, 0] = f; T[0, 1] = pick(cr); T[0, 2] = pick(cr); bn = hx('#dcd8ce', '#cbc6bb', '#e6e3da', '#bdb7ab'); s = pick(bn)
    for r, row in enumerate(('........', '........', '........', '........', '.##..##.', '...##...', '........', '.######.')):
        for c, ch in enumerate(row):
            if ch == '#': s[r, c] = hx('#26242a')[0]
    T[0, 3] = s; T[0, 4] = pick(bn); T[0, 5] = pick(bn); T[0, 6] = pick(hx('#2e5fc0', '#2650a8', '#3a6fd2', '#1f438f')); T[0, 7] = pick(hx('#17161c', '#24202c', '#1c1a22', '#3b3344')); T[1, 0] = pick(hx('#131318', '#1a1a20')); T[1, 1] = pick(hx('#7a4526', '#64371d', '#8d5430', '#532c17'))
    a = np.concatenate([np.concatenate(list(r), 1) for r in T], 0); save('pixels', np.kron(a, np.ones((16, 16, 1))))
ALL = dict(palette=palette, pixels=pixels, fabric=fabric, carbon=carbon, floor=floor, plaster=plaster, mat=mat, scarf=scarf, crochet=crochet, camo=camo, leather=leather, mesh=mesh, pages=pages, geo=geo, ace=ace, canvas=canvas, photobooks=photobooks, medallion=medallion, straptext=straptext)
if __name__ == '__main__':
    names = sys.argv[1].split(',') if len(sys.argv) > 1 else list(ALL)
    with ProcessPoolExecutor(min(6, len(names))) as ex:
        for n, f in [(n, ex.submit(ALL[n])) for n in names]:
            try: f.result()
            except Exception as e: print('FAIL', n, repr(e))
    print('textures', len(names))
