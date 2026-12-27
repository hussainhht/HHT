"""Pictures for the PureCut room, from PureCut's own results.
  python film.py strip <tears of steel video> <its .purecut folder>     one picture of every shot -> public/monument/strip.webp, src/lib/monument/strip.json
  python film.py screen <original> <copy> <start> <seconds> <w:h:x:y>   the same stretch of both, one above the other -> public/monument/kiss.*
  python film.py page <original> <copy> <the copy's .purecut folder> <its subtitles>  the whole reel for /work/purecut/ -> public/worlds/purecut/reel.*, src/worlds/purecut/reel.json
Tears of Steel: (CC) Blender Foundation, mango.blender.org, CC BY 3.0. The Kiss (1896) is in the public domain."""
import json, re, subprocess, sys, tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'public/monument'
COLS, W, H, GAP = 13, 192, 80, 3


def run(*a):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)


def strip(film, work):
    shots = json.loads((Path(work) / 'shots.json').read_text())
    edits = json.loads((Path(work) / 'edl.json').read_text(encoding='utf8'))['decisions']
    muted = [d['start'] for d in edits if any(a['type'] == 'mute_audio' for a in d['actions'])]
    cuts = [next(i for i, (a, b) in enumerate(shots) if a <= t < b) for t in muted]
    rows = -(-len(shots) // COLS)
    sheet = Image.new('RGB', (COLS * W, rows * H))
    with tempfile.TemporaryDirectory() as tmp:
        def shoot(i):
            a, b = shots[i]
            p = Path(tmp) / f'{i}.png'
            run('-ss', f'{a + (b - a) * .45:.3f}', '-i', film, '-frames:v', 1, '-vf', f'scale={W}:{H}:flags=lanczos', p)
            return p
        with ThreadPoolExecutor(4) as pool:
            for i, p in enumerate(pool.map(shoot, range(len(shots)))):
                x, y = i % COLS * W, i // COLS * H
                im = Image.open(p)
                sheet.paste(im, (x, y))                                # the edge pixels fill the gap, so nothing bleeds in from next door
                sheet.paste(im.resize((W - 2 * GAP, H - 2 * GAP), Image.LANCZOS), (x + GAP, y + GAP))
    out = WEB / 'strip.webp'
    sheet.save(out, quality=66, method=6)
    data = dict(columns=COLS, rows=rows, across=round(1 - 2 * GAP / W, 4), up=round(1 - 2 * GAP / H, 4), shots=len(shots), silenced=cuts)
    (ROOT / 'src/lib/monument/strip.json').write_text(json.dumps(data) + '\n')
    print(data, out.stat().st_size // 1024, 'kB')


def screen(before, after, start, seconds, crop):
    cut = lambda i: f'[{i}:v]crop={crop},scale=640:452:flags=lanczos,setsar=1,fps=24'
    graph = f'{cut(0)}[a];{cut(1)}[b];[a][b]vstack,format=yuv420p[v]'
    take = ('-ss', start, '-t', seconds, '-i', before, '-ss', start, '-t', seconds, '-i', after, '-filter_complex', graph, '-map', '[v]', '-an')
    run(*take, '-c:v', 'libx264', '-crf', 27, '-preset', 'veryslow', '-movflags', '+faststart', WEB / 'kiss.mp4')
    run(*take, '-c:v', 'libaom-av1', '-crf', 40, '-b:v', 0, '-cpu-used', 6, '-row-mt', 1, '-tiles', '2x1', '-movflags', '+faststart', WEB / 'kiss.av1.mp4')
    run('-ss', 2, '-i', WEB / 'kiss.mp4', '-frames:v', 1, '-c:v', 'libwebp', '-quality', 78, WEB / 'kiss.webp')
    for f in ('kiss.mp4', 'kiss.av1.mp4', 'kiss.webp'):
        print(f, (WEB / f).stat().st_size // 1024, 'kB')


def page(before, after, work, subs):
    """Both films in one file, so the page can never show them out of step, and what the timeline under them needs."""
    web = ROOT / 'public/worlds/purecut'

    def peaks(film, n=420):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(film), '-ac', '1', '-ar', '4000', '-f', 's16le', '-'], check=True, capture_output=True).stdout
        a = np.abs(np.frombuffer(raw, '<i2').astype(float))
        return [float(x.max()) for x in np.array_split(a, n)]
    work = Path(work)
    shots = json.loads((work / 'shots.json').read_text())
    edits = json.loads((work / 'edl.json').read_text(encoding='utf8'))['decisions']
    was = peaks(before)
    top = max(was)
    stamp = lambda t: sum(float(x) * k for x, k in zip(t.replace(',', '.').split(':'), (3600, 60, 1)))
    lines = []
    for a, b, text in re.findall(r'([\d:,]+) --> ([\d:,]+)\n(.+?)(?:\n\s*\n|\Z)', Path(subs).read_text(encoding='utf-8-sig'), re.S):
        lines.append([round(stamp(a), 2), round(stamp(b), 2), ' '.join(text.split())])
    data = dict(duration=round(shots[-1][1], 2), shots=[round(a, 2) for a, _ in shots],
                was=[round(x / top, 2) for x in was],
                edits=[dict(id=d['id'], start=d['start'], end=d['end'], category=d['category'], confidence=d['confidence'], status=d['status'],
                            does=[a['type'] for a in d['actions']]) for d in edits], lines=lines)
    (ROOT / 'src/worlds/purecut/reel.json').write_text(json.dumps(data, ensure_ascii=False) + '\n', encoding='utf8')
    half = lambda i: f'[{i}:v]scale=800:450:flags=lanczos,setsar=1,fps=24'
    take = ('-i', before, '-i', after, '-filter_complex', f'{half(0)}[a];{half(1)}[b];[a][b]vstack,format=yuv420p[v]', '-map', '[v]', '-an', '-g', 48)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(lambda c: run(*take, *c[1:], '-movflags', '+faststart', web / c[0]), [
            ('reel.mp4', '-c:v', 'libx264', '-crf', 30, '-preset', 'slow', '-threads', 5),
            ('reel.av1.mp4', '-c:v', 'libaom-av1', '-crf', 46, '-b:v', 0, '-cpu-used', 8, '-row-mt', 1, '-tiles', '2x2', '-threads', 8)]))
    for f in web.glob('reel*'):
        print(f.name, f.stat().st_size // 1024, 'kB')


{'strip': strip, 'screen': screen, 'page': page}[sys.argv[1]](*sys.argv[2:])
