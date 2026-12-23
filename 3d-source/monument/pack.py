"""Pack the baked monument for the browser.   python pack.py [webp quality]
public/monument/monument.bin   gzip of: u32 header length, JSON header, quantised vertex and index data
public/monument/light-<group>.webp   sky | sun | lamp side by side, square-root encoded
Coordinates leave Blender here: (x, y, z) -> (x, z, -y)."""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
OUT, WEB = HERE / 'out', HERE.parents[1] / 'public/monument'
GROUPS = ('gate', 'drum', 'pool', 'board', 'library', 'hall', 'arena', 'tower')
LAYERS = ('sky', 'sun', 'lamp')
SCALE = dict(sky=1.15, sun=.45, lamp=6.0)   # what the brightest texel stands for
quality = int(sys.argv[1]) if len(sys.argv) > 1 else 82
WEB.mkdir(parents=True, exist_ok=True)

ns = {}
src = (HERE / 'kit.py').read_text(encoding='utf8')
exec(src[src.index('PALETTE = {'):src.index('}', src.index('PALETTE = {')) + 1], ns)
palette = list(ns['PALETTE'].values())

blob, parts, total = bytearray(), [], 0


def put(a):
    while len(blob) % 4:
        blob.append(0)
    at = len(blob)
    blob.extend(a.tobytes())
    return at


def encode(v, layer):
    return np.sqrt(np.clip(v / SCALE[layer], 0, 1))


for g in GROUPS:
    d = np.load(OUT / 'bake' / f'{g}.npz')
    for kind in ('lit', 'soft'):
        p = d[f'{kind}_pos'].astype(np.float64)[:, [0, 2, 1]] * [1, 1, -1]
        n = d[f'{kind}_nor'].astype(np.float64)[:, [0, 2, 1]] * [1, 1, -1]
        lo, hi = p.min(0), p.max(0)
        q = np.round((p - lo) / (hi - lo) * 65535).astype(np.uint16)
        nm = np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)
        m = d[f'{kind}_mat'].astype(np.uint8)[:, None]
        q, nm = np.ascontiguousarray(q), np.ascontiguousarray(nm)
        cols = [q.view(np.uint8).reshape(len(q), 6), nm.view(np.uint8), m]
        if kind == 'lit':
            cols.append(np.ascontiguousarray(np.round(np.clip(d['lit_uv'], 0, 1) * 65535).astype(np.uint16)).view(np.uint8).reshape(len(q), 4))
        else:
            cols += [np.round(encode(d[f'soft_{l}'], l) * 255).astype(np.uint8) for l in LAYERS]
        rows = np.hstack(cols)
        uniq, idx = np.unique(rows, axis=0, return_inverse=True)
        idx = idx.reshape(-1)
        first = np.full(len(uniq), len(idx))                    # reorder by first use: friendlier to gzip and the vertex cache
        np.minimum.at(first, idx, np.arange(len(idx)))
        order = np.argsort(first)
        rank = np.empty_like(order)
        rank[order] = np.arange(len(order))
        uniq, idx = uniq[order], rank[idx]
        part = dict(group=g, kind=kind, min=lo.round(4).tolist(), max=hi.round(4).tolist(), vertices=len(uniq), indices=len(idx))
        part['position'] = put(np.ascontiguousarray(np.hstack([uniq[:, :6], np.zeros((len(uniq), 2), np.uint8)])))
        part['normal'] = put(np.ascontiguousarray(uniq[:, 6:10]))      # xyz + colour index
        if kind == 'lit':
            part['uv'] = put(np.ascontiguousarray(uniq[:, 10:14]))
        else:
            part['light'] = put(np.ascontiguousarray(np.hstack([uniq[:, 10:19], np.zeros((len(uniq), 3), np.uint8)])))
        part['index'] = put(idx.astype(np.uint16 if len(uniq) < 65536 else np.uint32))
        part['wide'] = len(uniq) >= 65536
        parts.append(part)
    strip = np.hstack([encode(d[f'map_{l}'].astype(np.float32), l) for l in LAYERS])[::-1]
    f = WEB / f'light-{g}.webp'
    Image.fromarray(np.round(strip * 255).astype(np.uint8)).save(f, quality=quality, method=6)
    total += f.stat().st_size

facts = json.loads((OUT / 'facts.json').read_text())
flip = lambda v: [v[0], v[2], -v[1]]
facts['planet'], facts['beacon'] = flip(facts['planet']), flip(facts['beacon'])
head = json.dumps(dict(palette=palette, scale=SCALE, parts=parts, facts=facts), separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
raw = struct.pack('<I', len(head)) + head + bytes(blob)
(WEB / 'monument.bin').write_bytes(gzip.compress(raw, 9, mtime=0))
size = (WEB / 'monument.bin').stat().st_size
print(f"{sum(p['indices'] for p in parts) // 3} triangles, {sum(p['vertices'] for p in parts)} vertices, model {size / 1024:.0f} kB, light {total / 1024:.0f} kB")
