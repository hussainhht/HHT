"""Height-adjustable carbon-laminate desk with controller, mat, remote and routed cables. Sources: p03, p04, p05, p09, p12, ai3, ai4."""
from kit import *
def build():
    top = M('desk_carbon', '#808080', .34, map='carbon', nrm='carbon_n', ns=.55); edge = M('desk_edge', '#0b0b0d', .5); steel = M('desk_steel', '#111114', .42, .3); plast = M('black_plastic', '#121215', .42); foot = M('rubber', '#0a0a0b', .8); cx, cy = DX + DW / 2, DY + DD / 2
    # tabletop: laminated face, moulded black edge, eased corners (R 55 mm in ai3/ai4)
    O = [plate(DW, DD, DT, .055, (cx, cy, DZ - DT / 2), edge, .005, seg=3, n=10), plate(DW - .012, DD - .012, .0012, .050, (cx, cy, DZ + .0002), top, .0004, seg=1, n=10)]
    O += [box((.0008, DD - .02, .0006), (cx, cy, DZ + .0011), foot, 0), cyl(.03, .003, (DX + DW - .12, DY + DD - .07, DZ + .001), plast, 36), cyl(.03, .003, (DX + .5, DY + DD - .07, DZ + .001), plast, 36)]
    finish('desk.top', O, 'desk', rig='desk', lod=False)
    # frame: crossbeams under the top, motor boxes, two telescoping legs, feet
    z = DZ - DT; O = [box((DW - .34, .045, .032), (cx, cy + s * .09, z - .018), steel, .003) for s in (-1, 1)]; L = []
    for s in (-1, 1):
        x = cx + s * .50; O += [box((.07, .50, .018), (x, cy, z - .010), steel, .003), box((.085, .20, .062), (x - s * .045, cy, z - .048), plast, .006), box((.050, .075, .615), (x, cy, .3775), steel, .004)]
        O += [cyl(.004, .004, (x + dx, cy + dy, z - .021), M('screw', '#77777d', .3, 1.), 12) for dx in (-.022, .022) for dy in (-.22, .22)]
        L += [box((.060, .085, .37), (x, cy, .215), steel, .004), box((.064, .089, .012), (x, cy, .397), plast, .003), box((.075, .60, .028), (x, cy, .036), steel, .006), *[cyl(.022, .022, (x, cy + k * .27, .011), foot, 24) for k in (-1, 1)], *[cyl(.0045, .004, (x + dx, cy + dy, .051), M('screw', '#77777d', .3, 1.), 12) for dx in (-.02, .02) for dy in (-.06, .06)]]
    finish('desk.frame', O, 'desk', rig='desk', wn=True); finish('desk.legs', L, 'desk', wn=True)
    # control panel under the front right edge: display window, S 1 2 3, up/down
    pw, ph = .176, .036; at = Matrix.Translation((DX + DW - .30, DY + .012, z - .024)) @ Matrix.Rotation(math.radians(-14), 4, 'X'); b = [box((pw, .050, ph), (0, .022, 0), plast, .006, 3), decal('panel', pw - .006, (pw - .006) / 5.07, look((0, -1, 0), at=(0, -.0036, 0)), .25)]; finish('desk.controller', place(b, pre=at), 'desk', interact='desk', rig='desk')
    # desk mat 80 x 30 cm with stitched border: starts under the microphone (p04), ends beside the tablet so the remote and headset stand sit on bare carbon (p09)
    mx, my, mw, mh = DX + .752, DY + .215, .80, .30; cloth = M('mat_print', '#808080', .88, map='mat', nrm='fabric_n', ns=.0); rim = M('mat_edge', '#101013', .9, nrm='fabric_n', ns=.6)
    m = plate(mw, mh, .003, .012, (mx, my, DZ + .0026), rim, .001); f = decal('mat', mw - .006, mh - .006, Matrix.Translation((mx, my, DZ + .00425)), mat=cloth, uv=(0, 0, 1, 1)); P = []
    for a, b2 in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): P += [(mx + lerp(a[0], b2[0], k) * (mw / 2 - .001), my + lerp(a[1], b2[1], k) * (mh / 2 - .001), DZ + .0036) for k in np.linspace(.02, .98, 12)]
    finish('desk_mat', [m, f, tube(P + P[:1], .0018, rim, 6, 240)], 'desk', rig='desk')
    # RGB remote (p09): the lighting control
    rw, rl = .040, .098; o = [plate(rw, rl, .0065, .0075, (0, 0, .0033), plast, .0016), decal('remote', rw - .001, rl - .001, Matrix.Translation((0, 0, .0067)), .4)]
    dome = M('remote_dome', '#f2f2f5', .25, glass=True); s = rw / 400
    finish('remote', place(o, (DX + 1.275, DY + .105, DZ + .0014), math.radians(-7)), 'desk', interact='remote', rig='desk')
    # cable tray and tidy drops: every wired device visibly goes somewhere
    c = M('cable_black', '#0d0d10', .5); w = M('cable_white', '#dcdae0', .45); yb = DY + DD; O = [box((.62, .085, .004), (cx, yb - .10, z - .085), steel, .001), box((.62, .004, .05), (cx, yb - .058, z - .062), steel, .001), box((.62, .004, .05), (cx, yb - .142, z - .062), steel, .001), box((.30, .052, .034), (cx - .08, yb - .10, z - .065), M('power_strip', '#e2e0e2', .5), .005)]
    for i, x in enumerate((cx - .19, cx - .13, cx - .07, cx + .01)): O.append(box((.024, .024, .028), (x, yb - .10, z - .040), plast, .003))
    O += [tube([(cx + .05, yb - .10, z - .06), (cx + .24, yb - .08, z - .07), (cx + .42, yb - .05, z - .12), (cx + .455, yb - .035, .40), (cx + .46, yb - .03, .10), (cx + .52, D - .02, .03), (cx + .75, D - .018, .02)], .0035, w, 8)]
    for i in range(3): O.append(tube([(DX + .5 + i * .008, yb - .07, DZ + .004), (DX + .5 + i * .008, yb - .07, DZ - .03), (cx - .19 + i * .06, yb - .09, z - .025)], .0026, c, 8))
    finish('cables.desk', O, 'desk', rig='desk', detail=1)
VIEWS = {'front': ((1.6, 1.75, 1.35), (1.2, 3.2, .62), 48), 'panel': ((1.75, 2.45, .95), (1.62, 2.95, .72), 34), 'under': ((.9, 2.2, .25), (1.2, 3.3, .6), 52)}
