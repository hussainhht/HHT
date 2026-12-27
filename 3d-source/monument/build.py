"""The monument: the HHT monogram built at 26 m, and the six rooms behind it, standing in the sea.
   blender -b --python build.py   ->  out/monument.blend, out/facts.json
Counts that mean something are asserted here: 386 documents (Guidely), 157 shots (PureCut), a 20 x 15 board,
the 36 rocks of Bombing Bad's desert arena."""
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import kit
from kit import say
from kit import Part

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
F = .4      # finished floor above the sea
facts = {'floor': F}

# ---------------------------------------------------------------- the gate: public/favicon.svg x 0.5 m
g, s = Part('gate'), Part('gate', 'soft')
for x0, x1, top in ((-11.5, -7.5, 21), (-2, 2, 23), (7.5, 11.5, 21)):
    g.box(x0, x1, 0, 10, F, top, 'crimson', skip='b' if top < 23 else 'bt')
g.box(-14, 14, -.7, 10.7, 23, 26, 'lintel')
g.box(-7.5, -2, 0, 10, 11.5, 14, 'crimson', skip='lr')
g.box(2, 7.5, 0, 10, 6, 8.5, 'crimson', skip='lr')
g.box(-17, 17, -5, 25, -1, F, 'floor', skip='b')
g.box(-18.2, 18.2, -6.2, 25, -1, F - .2, 'floor', skip='bk')
g.box(-7.5, -2, -46, -5, -1, F, 'floor', skip='bk')
for side in (-1, 1):                                                  # parapets of the forecourt
    a, b = sorted((side * 14, side * 13))
    g.box(a, b, 13, 25, F, 3.2, 'crimson', skip='b', t='rose')
for x in (-11.5, 7.5):                                                # light hidden under the floating lintel
    s.box(x + .3, x + 3.7, .4, 9.6, 21, 21.1, 'lamp', skip='b')
for x in (-7.5, -2.12):
    s.box(x, x + .12, -46, -5.05, F, F + .07, 'lamp', skip='b')
for x0, x1 in ((-7.46, -7.38), (-2.12, -2.04), (2.04, 2.12), (7.38, 7.46)):
    s.box(x0, x1, .2, 9.8, F, F + .12, 'lamp', skip='b')

# ---------------------------------------------------------------- Spatial Network: a drum open to the sky
CX, CY, R0, R1 = 0, 37, 12, 13.2
g, s = Part('drum'), Part('drum', 'soft')
d = math.degrees(math.asin(2.6 / R0))
g.arc(CX, CY, R0, R1, F, 16, 90 + d, 270 - d, 'crimson', inner='crimson', skip='bt')
g.arc(CX, CY, R0, R1, F, 16, -90 + d, 90 - d, 'crimson', inner='crimson', skip='bt')
g.arc(CX, CY, R0, R1, 8.4, 16, 270 - d, 270 + d, 'crimson', skip='te')
g.arc(CX, CY, R0, R1, 7, 16, 90 - d, 90 + d, 'crimson', skip='te')
g.arc(CX, CY, 9.6, R1, 16, 17.4, 0, 360, 'crimson')
g.arc(CX, CY, 7.6, 9.6, 16.35, 17.4, 0, 360, 'crimson', skip='o')
g.arc(CX, CY, 5.6, 7.6, 16.7, 17.4, 0, 360, 'rose', skip='o')
g.arc(CX, CY, 0, 13.6, -1, F, 0, 360, 'floor', skip='b')
g.arc(CX, CY, 0, 9.4, F, F + .02, 0, 360, 'oxblood', skip='b')
for a0, a1 in ((90 + d + 4, 270 - d - 4), (-90 + d + 4, 90 - d - 4)):  # bench all the way round, lit from beneath
    g.arc(CX, CY, 10.7, R0, F + .32, F + .55, a0, a1, 'rose', skip='')
    s.arc(CX, CY, 11.2, 11.3, F, F + .1, a0 + 1, a1 - 1, 'lamp', skip='b')
s.arc(CX, CY, 9.62, 9.72, 16.02, 16.12, 0, 360, 'lamp', skip='t')
s.text('SPATIAL', 1.62, (0, 0, 13.75), 'rose', bend=(CX, CY, R0))
s.text('NETWORK', 1.62, (0, 0, 11.6), 'rose', bend=(CX, CY, R0))
facts['planet'] = [CX, CY, 4.0]

# ---------------------------------------------------------------- Devil Patrick: a pool court with a toy sea in it
g, s = Part('pool'), Part('pool', 'soft')
g.box(-14, -13, 46, 84, -1, 11, 'crimson', skip='bk', t='rose')
g.box(13, 14, 46, 84, -1, 11, 'crimson', skip='bk', t='rose')
g.box(-14, 14, 83, 84.2, -1, 12.4, 'crimson', skip='b', t='rose')
g.box(-13, 13, 48, 56, -1, F, 'floor', skip='blr')
g.box(-13, -9, 56, 83, -1, F, 'floor', skip='blkf')
IX = -2.6
n = 22                                                                # one long flight up the side wall,
for i in range(n):
    y0 = 57 + i * 1.08
    g.box(10.7, 13, y0, y0 + 1.08, -1, F + (i + 1) * .27, 'rose', skip='brk' if i < n - 1 else 'br')
top = F + n * .27
y1 = 57 + n * 1.08
g.box(10.7, 13, y1, 83, -1, top, 'rose', skip='brkf')
m = 22                                                                # then the second across the back
for i in range(m):
    x1 = 10.7 - i * .95
    g.box(x1 - .95, x1, y1 + .4, 83, -1, top + (i + 1) * (12.4 - top) / m, 'rose', skip='bkr' if i else 'bk')
g.arc(IX, 69, 0, 5.4, -1, .28, 0, 360, 'sand', skip='b', seg=56)
g.arc(IX, 69, 0, 4.4, .28, .5, 0, 360, 'sand', skip='b', seg=56)
LX, LY = IX, 70.2                                                      # the lighthouse from the game's Coral Row street
z, r = .5, 2.15
for k in range(6):
    h, r2 = 1.62, r - .13
    s.cone(LX, LY, r, r2, z, z + h, 'red' if k % 2 else 'white', skip='tb')
    z, r = z + h, r2
s.cone(LX, LY, 1.9, 2.0, z, z + .28, 'white')
s.cone(LX, LY, .95, .95, z + .28, z + 1.75, 'lamp', skip='tb')
for a in range(8):
    q = a * math.pi / 4
    s.box(LX + 1.02 * math.cos(q) - .05, LX + 1.02 * math.cos(q) + .05, LY + 1.02 * math.sin(q) - .05, LY + 1.02 * math.sin(q) + .05, z + .28, z + 1.75, 'ink', skip='tb')
s.cone(LX, LY, 1.35, .12, z + 1.75, z + 2.9, 'red')
s.ball(LX, LY, z + 3, .2, 'white')
s.plate('y', [(LX - .55, .5), (LX + .55, .5), (LX + .55, 2.3), (LX + .3, 2.75), (LX - .3, 2.75), (LX - .55, 2.3)], [], LY - 2.22, LY - 1.6, 'ink')
facts['beacon'] = [LX, LY, z + 1]
for x, y, h, c, q in ((-2.6, 67.2, 2.3, 'violet', 1), (-1.4, 66.0, 1.3, 'coral', .7), (4.4, 67.4, 2.9, 'pink', 1.15), (5.0, 70.6, 1.9, 'violet', .8), (-3.4, 70.4, 3.2, 'coral', 1.1), (3.2, 65.6, 1.1, 'pink', .6)):
    x += IX - 1
    s.cone(x, y, .2 * q, .13 * q, .3, h, c, seg=12, skip='tb')
    s.ball(x, y, h, .8 * q, c, squash=.62)
    s.ball(x + .55 * q, y - .3 * q, h - .3 * q, .42 * q, c, squash=.7)
    s.ball(x - .6 * q, y + .1 * q, h - .16 * q, .46 * q, c, squash=.7)
s.box(-13, -12.9, 50, 83, F, F + .1, 'lamp', skip='b')
say('DEVIL', s.text('DEVIL', 1.65, (-10.1, 83.5, 12.4), 'rose', depth=.5))
say('PATRICK', s.text('PATRICK', 1.65, (8.3, 83.5, 12.4), 'rose', depth=.5))

# ---------------------------------------------------------------- GridDominion: the 20 x 15 board, laid as a floor
COLS, ROWS, T = 20, 15, 1.2
g, s = Part('board'), Part('board', 'soft')
BX, BY = -COLS * T / 2, 91.5
g.box(-14, -13, 84.2, 118, -1, 9, 'crimson', skip='bfk', t='rose')
g.box(13, 14, 84.2, 118, -1, 9, 'crimson', skip='bfk', t='rose')
g.plate('y', [(-14, -1), (-2.6, -1), (-2.6, 5.8), (2.6, 5.8), (2.6, -1), (14, -1), (14, 11), (-14, 11)], [], 117, 118.2, 'crimson')
g.plate('z', [(-13, 84.2), (13, 84.2), (13, 117), (-13, 117)], [[(BX, BY), (BX + COLS * T, BY), (BX + COLS * T, BY + ROWS * T), (BX, BY + ROWS * T)]], F - .5, F, 'floor', skip='0s')
g.box(BX, BX + COLS * T, BY, BY + ROWS * T, -1, F - .5, 'oxblood', skip='blrfk')
g.box(-2.6, 2.6, 117, 118.2, -1, F, 'floor', skip='blrfk')
for x0, x1 in ((-13, -12.9), (12.9, 13)):
    s.box(x0, x1, 85, 116.9, F, F + .1, 'lamp', skip='b')
s.text('GRIDDOMINION', 1.75, (0, 117, 7.6), 'rose')
facts['board'] = dict(x=BX, y=BY, tile=T, cols=COLS, rows=ROWS, z=F - .5)

# ---------------------------------------------------------------- Guidely: a wall of 386 documents
C, R, PX, PZ, Z0 = 26, 16, 1.0, .95, .9
DOOR = (range(15, 20), range(0, 6))
g, s = Part('library'), Part('library', 'soft')
disc = lambda c, z, r, k=64: [(c + r * math.cos(2 * math.pi * i / k), z + r * math.sin(2 * math.pi * i / k)) for i in range(k)]
for x0, x1 in ((-14.2, -13), (13, 14.2)):
    g.plate('x', [(118.2, -1), (149.4, -1), (149.4, 18), (118.2, 18)], [disc(133, 8.6, 5.2)], x0, x1, 'crimson', reveal='rose')
g.plate('z', [(-14.2, 118.2), (14.2, 118.2), (14.2, 141.5), (-14.2, 141.5)], [], 17, 18, 'crimson')
g.plate('y', [(-13, 9), (13, 9), (13, 17), (-13, 17)], [], 117.2, 118.2, 'crimson', skip='s')
g.box(-13, 13, 118.2, 146, -1, F, 'floor', skip='blrf')
Y, YB = 146, 146.9
dx0, dx1, dz = -13 + 15 * PX, -13 + 20 * PX, Z0 + 6 * PZ
zt = Z0 + R * PZ
slots, w = [], .06
fr = lambda x0, x1, z0, z1: g.face([(x0, Y, z0), (x1, Y, z0), (x1, Y, z1), (x0, Y, z1)], 'rose', (0, -1, 0))
fr(-13, dx0, F, Z0 + w); fr(dx1, 13, F, Z0 + w)
fr(-13, 13, zt - w, 18)
for r in range(R):
    for c in range(C):
        x0, z0 = -13 + c * PX, Z0 + r * PZ
        if c in DOOR[0] and r in DOOR[1]:
            continue
        slots.append([round(x0 + PX / 2, 3), round(z0 + PZ / 2, 3)])
        a, b, lo, hi = x0 + w, x0 + PX - w, z0 + w, z0 + PZ - w
        g.face([(a, YB, lo), (b, YB, lo), (b, YB, hi), (a, YB, hi)], 'oxblood', (0, -1, 0))
        g.face([(a, Y, lo), (b, Y, lo), (b, YB, lo), (a, YB, lo)], 'rose', (0, 0, 1))
        g.face([(a, Y, hi), (b, Y, hi), (b, YB, hi), (a, YB, hi)], 'rose', (0, 0, -1))
        g.face([(a, Y, lo), (a, YB, lo), (a, YB, hi), (a, Y, hi)], 'rose', (1, 0, 0))
        g.face([(b, Y, lo), (b, YB, lo), (b, YB, hi), (b, Y, hi)], 'rose', (-1, 0, 0))
        fr(x0, a, z0 + w, z0 + PZ - w); fr(b, x0 + PX, z0 + w, z0 + PZ - w)
        if z0 + PZ < zt - .01: fr(x0, x0 + PX, z0 + PZ - w, z0 + PZ + (w if not (c in DOOR[0] and r + 1 in DOOR[1]) else 0))
for c in DOOR[0]: fr(-13 + c * PX, -12 + c * PX, dz, dz + w)
assert len(slots) == 386, len(slots)
g.box(-13, dx0, YB + .1, 149.4, F, 18, 'crimson', skip='blft')
g.box(dx1, 13, YB + .1, 149.4, F, 18, 'crimson', skip='brft')
g.box(dx0, dx1, YB + .1, 149.4, dz, 18, 'crimson', skip='lrft')
for x, n in ((dx0, 1), (dx1, -1)):
    g.face([(x, Y, F), (x, YB + .1, F), (x, YB + .1, dz), (x, Y, dz)], 'rose', (n, 0, 0))
g.face([(dx0, Y, dz), (dx1, Y, dz), (dx1, YB + .1, dz), (dx0, YB + .1, dz)], 'rose', (0, 0, -1))
g.plate('z', [(-14.2, 146), (14.2, 146), (14.2, 149.4), (-14.2, 149.4)], [], 18, 18.01, 'rose', skip='0s')
g.box(dx0, dx1, 146, 149.4, -1, F, 'floor', skip='blrfk')
s.box(-13, 13, 141.6, 141.75, 16.6, 16.75, 'lamp', skip='t')
s.box(-13, dx0, 145.7, 145.8, F, F + .08, 'lamp', skip='b')
s.box(dx1, 13, 145.7, 145.8, F, F + .08, 'lamp', skip='b')
say('GUIDELY', s.text('GUIDELY', 1.15, (-4.6, 146, 16.46), 'rose'))
facts['library'] = dict(y=Y, depth=.9, slots=slots)

# ---------------------------------------------------------------- PureCut: an open-air cinema with one strip of film wound round it
HY, HE, HH = 160, 216.6, 12.4                                         # the gate, the end of the side walls, their height
SY, SW, SH, SB = 206, 14, 14 / (1532 / 1080), 4.7                     # the screen has the shape of the film shown on it
g, s = Part('hall'), Part('hall', 'soft')
g.box(-14.2, 14.2, 149.4, HY, -1, F, 'floor', skip='bfk')
g.box(-14.2, 14.2, HY, 217, -1, F, 'oxblood', skip='bfk')
g.box(-2.6, 2.6, HY, 217, F, F + .02, 'floor', skip='bfk')
for x0, x1 in ((-14.2, -13.2), (13.2, 14.2)):
    g.box(x0, x1, 149.4, HY, F, 4.2, 'crimson', skip='bfk', t='rose')
    g.box(x0, x1, HY + 1.4, HE, F, HH, 'crimson', skip='bf', t='rose')
# The gate leans like the right edge of PureCut's mark (3 across for 5 up).
gate = [(-14.2, F), (-8, F), (-8, 8.6), (5, 8.6), (5 + 8.2 * .6, F), (14.2, F), (14.2, HH), (-14.2, HH)]
g.plate('y', gate, [], HY, HY + 1.4, 'crimson')
g.box(-1.6, 1.6, HY - .3, HY + 1.7, HH, HH + 2.1, 'crimson', skip='b', t='rose')
s.box(-.34, .34, HY + 1.7, HY + 1.78, HH + .72, HH + 1.24, 'lamp', skip='f')
g.plate('y', [(-8.8, F), (-2.2, F), (-2.2, 3.9), (2.2, 3.9), (2.2, F), (8.8, F), (8.8, 15.2), (-8.8, 15.2)], [], SY, SY + 1.4, 'crimson')
g.box(-SW / 2 - .35, SW / 2 + .35, SY - .3, SY, SB - .35, SB + SH + .35, 'ink', skip='k')
say('PURECUT', s.text('PURECUT', 1.9, (0, SY + .5, 15.2), 'rose', depth=.5))
RX, RY0, RY1, RR = 11, 163.6, 210.3, 1.3                              # four rollers carry the strip
for x in (-RX, RX):
    for y in (RY0, RY1):
        g.cone(x, y, RR - .05, RR - .05, F, 12.9, 'rose', seg=28, skip='b')
        for z in (4.1, 12.6):
            g.cone(x, y, RR + .35, RR + .35, z, z + .16, 'crimson', seg=28)
for j in range(7):                                                    # benches, with a light at the end of each row
    y0 = 189.5 + j * 2.1
    for x0, x1, e0, e1 in ((-10, -3.2, -3.2, -3.12), (3.2, 10, 3.12, 3.2)):
        g.box(x0, x1, y0, y0 + .6, F, F + .46, 'crimson', skip='b', t='rose')
        s.box(e0, e1, y0 + .1, y0 + .5, F + .06, F + .14, 'lamp', skip='')
for x0, x1 in ((-13.2, -13.1), (13.1, 13.2)):
    s.box(x0, x1, HY + 1.6, HE - .2, F, F + .1, 'lamp', skip='b')
SHOTS = 157                                                           # shots PureCut found in Tears of Steel
facts['hall'] = dict(shots=SHOTS, rollers=[RX, RY0, RY1, RR + .05], strip=dict(z=5.4, rise=2.2, laps=3, high=1.55),
                     screen=dict(x=0, y=SY - .33, z=round(SB + SH / 2, 3), w=SW, h=round(SH, 3)), lens=[0, HY + 1.8, HH + .98])

# ---------------------------------------------------------------- Bombing Bad: the desert arena as a sand court, and the road beside it
N, T, AY = 13, 1.8, 221.5                                             # 13 x 13 cells inside the border; every second one is a rock
AX, SAND = -N * T / 2, F - .06
RY0, RY1, EY = AY + N * T + 1.3, AY + N * T + 5.9, AY + N * T + 7.4    # the road, and the end of the court
g, s = Part('arena'), Part('arena', 'soft')
g.plate('z', [(-13.2, 217), (13.2, 217), (13.2, EY), (-13.2, EY)],
        [[(AX, AY), (-AX, AY), (-AX, AY + N * T), (AX, AY + N * T)], [(-13.2, RY0), (13.2, RY0), (13.2, RY1), (-13.2, RY1)]], -.6, F, 'floor', skip='0')
g.box(AX, -AX, AY, AY + N * T, -1, SAND, 'sand', skip='blrfk')
g.box(-15, 15, 217, 217.4, -1, F + .15, 'floor', skip='bf')
g.box(-23, 23, RY0, RY1, -1, F - .12, 'ink', skip='b')                 # it runs out over the water on both sides
for x in range(-22, 22, 3):
    g.box(x + .6, x + 2.2, (RY0 + RY1) / 2 - .07, (RY0 + RY1) / 2 + .07, F - .12, F - .11, 'sand', skip='blrfk')
for y0, y1 in ((RY0 - .22, RY0), (RY1, RY1 + .22)):
    for x0, x1 in ((-23, -14.2), (14.2, 23)):
        g.box(x0, x1, y0, y1, -1, F + .1, 'rose', skip='b')
for x0, x1 in ((-14.2, -13.2), (13.2, 14.2)):
    g.box(x0, x1, 217, RY0 - .3, -1, 5.2, 'crimson', skip='bf', t='rose')
    g.box(x0, x1, RY1 + .3, EY, -1, 5.2, 'crimson', skip='b', t='rose')
g.plate('y', [(-14.2, -1), (14.2, -1), (14.2, F), (-14.2, F)], [], EY - .01, EY, 'floor', skip='0s')
rnd = random.Random(36)
rocks = [(i, j) for j in range(1, N, 2) for i in range(1, N, 2)]
assert len(rocks) == 36, len(rocks)
for i, j in rocks:
    cx, cy, h = AX + (i + .5) * T, AY + (j + .5) * T, 1.42 + rnd.random() * .22
    ring = lambda r, z, w: [(cx + r * a + (rnd.random() - .5) * w, cy + r * b + (rnd.random() - .5) * w, z) for a, b in
                            ((-1, -.58), (-.62, -1), (.6, -1), (1, -.6), (1, .56), (.58, 1), (-.6, 1), (-1, .6))]
    levels = [ring(.80, SAND - .1, .04), ring(.83, SAND + h * .52, .1), ring(.77, SAND + h * .9, .1), ring(.6, SAND + h, .1)]
    for lo, hi in zip(levels, levels[1:]):
        for k in range(8):
            a, b = lo[k], lo[(k + 1) % 8]
            c, d = hi[(k + 1) % 8], hi[k]
            out = ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, .3)
            g.face([a, b, c], 'crimson', out); g.face([a, c, d], 'crimson', out)
    top = levels[-1]
    for k in range(1, 7):
        g.face([top[0], top[k], top[k + 1]], 'crimson', (0, 0, 1))
for x0, x1 in ((-13.2, -13.1), (13.1, 13.2)):
    s.box(x0, x1, 218, RY0 - .5, F, F + .1, 'lamp', skip='b')
SY, SZ = EY - .9, 4.7                                                  # a roadside sign on two posts; the way on runs under it
g.box(-11.6, 11.6, SY, SY + .5, SZ, SZ + 3.2, 'crimson')
for x in (-8.4, 8.4):
    g.box(x - .3, x + .3, SY + .1, SY + .45, F, SZ, 'oxblood', skip='bt')
s.box(-11.3, 11.3, SY - .32, SY - .2, SZ + .02, SZ + .12, 'lamp', skip='')
g.box(-11.6, 11.6, SY - .4, SY, SZ - .12, SZ, 'crimson', skip='k')
say('BOMBING BAD', s.text('BOMBING BAD', 1.66, (0, SY, SZ + .8), 'rose', depth=.4))
facts['arena'] = dict(x=AX, y=AY, tile=T, n=N, z=SAND, road=[round(RY0, 3), round(RY1, 3), F - .12])

# ---------------------------------------------------------------- the tower: nine windows for nine more builds, and one that is home
g, s = Part('tower'), Part('tower', 'soft')
TY, TT, TW, TH = 294, 2.4, 9, 27
g.box(-2.75, 2.75, EY, TY + 14, -1, F, 'floor', skip='bfk')
g.box(-12, 12, TY + 14, TY + 16, -1, F, 'floor', skip='b')
WIN = {  # id: (centre x, centre z, width, height, splay left, right, down, up)
    'room': (-2.1, 13.9, 6.4, 3.6, .7, 1.1, .5, .9),
    'the-other-me': (5.6, 22.6, 2.2, 2.4, 1.1, .5, .4, .9), 'linearlab': (-6.3, 22.9, 1.5, 1.5, .4, .8, .4, .7),
    'lem-in-3d': (-1.4, 21.5, 3.2, 1.0, .6, .6, .3, 1.2), 'null-pointer-forum': (5.9, 15.8, 1.2, 3.2, .9, .4, .6, .6),
    'real-time-forum': (5.2, 9.0, 2.4, 1.5, .5, 1.0, .3, .9), 'tetris-optimizer': (-6.5, 7.7, 1.3, 2.6, .5, .9, .4, .8),
    'hht-js': (-1.0, 7.9, 1.6, 1.6, .9, .5, .4, .4), 'reboot-guild-hall': (-6.6, 18.6, .9, .9, .5, .5, .4, .5),
    'procurely': (1.7, 18.6, 2.0, .9, .5, .9, .3, .7),
}
# Glass takes the accent of the project it stands for (src/content/projects/*.mdx, world.theme); the room glows with its own LED violet.
GLASS = {'room': '#8A35FF', 'the-other-me': '#E4BF7F', 'linearlab': '#3F74E8', 'lem-in-3d': '#6BDFC3', 'null-pointer-forum': '#C042FF',
         'real-time-forum': '#F4B9B8', 'tetris-optimizer': '#EF4444', 'hht-js': '#2CC4B3', 'reboot-guild-hall': '#C6A35D',
         'procurely': '#FFB300'}
holes, W = [], []
for k, (x, z, w, h, l, r, dn, up) in WIN.items():
    a = [(x - w / 2 - l, z - h / 2 - dn), (x + w / 2 + r, z - h / 2 - dn), (x + w / 2 + r, z + h / 2 + up), (x - w / 2 - l, z + h / 2 + up)]
    b = [(x - w / 2, z - h / 2), (x + w / 2, z - h / 2), (x + w / 2, z + h / 2), (x - w / 2, z + h / 2)]
    holes.append(a)
    for i in range(4):
        j = (i + 1) % 4
        mid = ((a[i][0] + a[j][0]) / 2, (a[i][1] + a[j][1]) / 2)
        g.face([(a[i][0], TY, a[i][1]), (a[j][0], TY, a[j][1]), (b[j][0], TY + TT, b[j][1]), (b[i][0], TY + TT, b[i][1])], 'rose', (x - mid[0], -.2, z - mid[1]))
    W.append(dict(id=k, x=x, z=z, w=w, h=h, y=TY + TT, color=GLASS[k]))
door = [(-1.1, F), (1.1, F), (1.1, 3.9), (-1.1, 3.9)]
g.plate('y', [(-TW, F), (-1.1, F), (-1.1, 3.9), (1.1, 3.9), (1.1, F), (TW, F), (TW, TH), (-TW, TH)], holes, TY, TY + .001, 'crimson', skip='1s')
for x, n in ((-1.1, 1), (1.1, -1)):
    g.face([(x, TY, F), (x, TY + TT, F), (x, TY + TT, 3.9), (x, TY, 3.9)], 'rose', (n, 0, 0))
g.face([(-1.1, TY, 3.9), (1.1, TY, 3.9), (1.1, TY + TT, 3.9), (-1.1, TY + TT, 3.9)], 'rose', (0, 0, -1))
s.face([(-1.1, TY + TT, F), (1.1, TY + TT, F), (1.1, TY + TT, 3.9), (-1.1, TY + TT, 3.9)], 'lamp', (0, -1, 0))
g.box(-TW, TW, TY, TY + 14, F, TH, 'crimson', skip='bf', t='rose')
g.box(-5, 1, TY + 5, TY + 11, TH, TH + 3, 'crimson', skip='b', t='rose')
for x in (-2.75, 2.63):
    s.box(x, x + .12, EY, TY + 14, F, F + .07, 'lamp', skip='b')
facts['windows'] = W

for p in list(Part.all):
    o = p.finish()
    say('MESH', o.name, len(o.data.polygons), 'faces')
json.dump(facts, open(os.path.join(kit.OUT, 'facts.json'), 'w'), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(kit.OUT, 'monument.blend'))
